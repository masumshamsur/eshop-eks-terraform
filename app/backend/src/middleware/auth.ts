import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { FetchError, WaitPeriodNotYetEndedJwkError } from 'aws-jwt-verify/error';
import { SimpleJwksCache } from 'aws-jwt-verify/jwk';
import type { RequestHandler, Response } from 'express';
import type { LoginConfig } from '../config.js';
import { HttpError } from './errors.js';

// Finds out who sends a token. Returns the customer's ID, or throws if the token is not valid.
export type VerifyToken = (token: string) => Promise<string>;

export function createVerifier(login: LoginConfig, jwksCache = new SimpleJwksCache()): VerifyToken {
  if (login.mode === 'demo') {
    return async (token) => {
      if (!/^demo-[a-z]+$/.test(token)) throw new Error('not a demo token');
      return token;
    };
  }
  // Cognito signs every token. This library (from AWS) downloads Cognito's PUBLIC keys once and
  // checks the signature, the expiry time, and that the token was made for this shop.
  const verifier = CognitoJwtVerifier.create(
    { userPoolId: login.userPoolId, clientId: login.clientId, tokenUse: 'access' },
    { jwksCache },
  );
  return async (token) => (await verifier.verify(token)).sub;
}

// Only lets a request through when the customer is logged in.
export function requireLogin(verify: VerifyToken | null): RequestHandler {
  return async (req, res, next) => {
    if (!verify) throw new HttpError(503, 'Ordering is not possible yet: the login is not set up');

    const [type, token] = (req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) throw new HttpError(401, 'Please log in');
    try {
      res.locals.userId = await verify(token);
    } catch (err) {
      // Cognito's keys could not be downloaded: our problem, not the customer's.
      if (err instanceof FetchError || err instanceof WaitPeriodNotYetEndedJwkError) throw err;
      throw new HttpError(401, 'Please log in again');
    }
    res.set('Cache-Control', 'no-store'); // personal data: nobody may keep a copy
    next();
  };
}

export const userIdOf = (res: Response) => res.locals.userId as string;
