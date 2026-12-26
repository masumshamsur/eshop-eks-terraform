import { createSign, generateKeyPairSync } from 'node:crypto';
import { FetchError } from 'aws-jwt-verify/error';
import { SimpleJwksCache } from 'aws-jwt-verify/jwk';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { loginConfig } from '../../src/config.js';
import { createVerifier, requireLogin, userIdOf, type VerifyToken } from '../../src/middleware/auth.js';
import { errorHandler } from '../../src/middleware/errors.js';

// We play Cognito: our own key pair signs the tokens, and our public key is the "download".
const ours = generateKeyPairSync('rsa', { modulusLength: 2048 });
const stranger = generateKeyPairSync('rsa', { modulusLength: 2048 });
const login = { mode: 'cognito', userPoolId: 'us-east-1_Test12345', clientId: 'shop', domain: 'd' } as const;

const base64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
function token(changes: object = {}, key = ours.privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    sub: 'customer-1',
    iss: 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_Test12345',
    client_id: 'shop',
    token_use: 'access',
    iat: now,
    exp: now + 3600,
    ...changes,
  };
  const content = `${base64({ alg: 'RS256', kid: 'key-1' })}.${base64(claims)}`;
  return `${content}.${createSign('RSA-SHA256').update(content).sign(key, 'base64url')}`;
}

function shop(verify: VerifyToken | null) {
  const app = express();
  app.get('/', requireLogin(verify), (_req, res) => void res.json({ user: userIdOf(res) }));
  app.use(errorHandler);
  return app;
}
const open = (app: express.Express, value: string) => request(app).get('/').set('Authorization', `Bearer ${value}`);

const jwk = { ...ours.publicKey.export({ format: 'jwk' }), kid: 'key-1', alg: 'RS256', use: 'sig' };
const download = async () => new TextEncoder().encode(JSON.stringify({ keys: [jwk] })).buffer;
const cognito = (fetch = download) => createVerifier(login, new SimpleJwksCache({ fetcher: { fetch } }));

describe('login with Cognito', () => {
  it('accepts a valid token and knows the customer', async () => {
    const res = await open(shop(cognito()), token());
    expect(res.status).toBe(200);
    expect(res.body.user).toBe('customer-1');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it.each([
    ['an expired token', () => token({ exp: 1000 })],
    ['a token for another app', () => token({ client_id: 'other' })],
    ['a token from another user pool', () => token({ iss: 'https://evil.example' })],
    ['an ID token instead of an access token', () => token({ token_use: 'id', aud: 'shop' })],
    ['a token signed by a stranger', () => token({}, stranger.privateKey)],
    ['a demo token', () => 'demo-anna'],
  ])('refuses %s', async (_name, make) => {
    expect((await open(shop(cognito()), make())).status).toBe(401);
  });

  it('refuses a request without a token', async () => {
    expect((await request(shop(cognito())).get('/')).status).toBe(401);
  });

  it('answers 500, not 401, when the keys of Cognito cannot be downloaded', async () => {
    const app = shop(cognito(() => Promise.reject(new FetchError('https://cognito', 'no network'))));
    expect((await open(app, token())).status).toBe(500);
    expect((await open(app, token())).status).toBe(500);
  });
});

describe('loginConfig', () => {
  it('has no login when nothing is set, and then refuses everybody', async () => {
    expect(loginConfig({})).toBeNull();
    expect((await open(shop(null), 'demo-anna')).status).toBe(503);
  });

  it('never allows the demo login on Kubernetes', () => {
    expect(loginConfig({ DEMO_LOGIN: 'true' })).toEqual({ mode: 'demo' });
    expect(() => loginConfig({ DEMO_LOGIN: 'true', KUBERNETES_SERVICE_HOST: '10.0.0.1' })).toThrow('not allowed');
  });

  it('refuses a half finished Cognito setup', () => {
    expect(() => loginConfig({ COGNITO_CLIENT_ID: 'shop' })).toThrow('all three');
  });
});
