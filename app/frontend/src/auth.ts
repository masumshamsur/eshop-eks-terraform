import { useSyncExternalStore } from 'react';

// What the backend says about the login (GET /api/config).
export type LoginConfig =
  | { mode: 'cognito'; clientId: string; domain: string } // on AWS
  | { mode: 'demo' } // on your laptop
  | null; // not set up yet

// ---------- The token: proof that this browser is logged in ----------
// It lives in sessionStorage: closing the tab logs the customer out.
const TOKEN_KEY = 'eshop-token';
const listeners = new Set<() => void>();

export function getToken(): string | null {
  const [token, expires] = sessionStorage.getItem(TOKEN_KEY)?.split(' ') ?? [];
  return token && Number(expires) > Date.now() ? token : null;
}

export function setToken(token: string | null, seconds = 3600) {
  if (token) sessionStorage.setItem(TOKEN_KEY, `${token} ${Date.now() + seconds * 1000}`);
  else sessionStorage.removeItem(TOKEN_KEY);
  listeners.forEach((tell) => tell());
}

// true or false, and the page updates when it changes.
export function useLoggedIn(): boolean {
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  return useSyncExternalStore(subscribe, () => getToken() !== null);
}

// Only pages of this shop, never an address somewhere else.
export const safePath = (path: string | null) => (path && /^\/(?![/\\])/.test(path) ? path : '/');

// ---------- Login with Cognito (OAuth 2.0 authorization code + PKCE) ----------
const LOGIN_KEY = 'eshop-login';
const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
const callbackUrl = () => `${window.location.origin}/callback`;

// Step 1: go to the login page of Cognito. We keep a secret (verifier) and send only its hash.
export async function loginPageUrl(login: { clientId: string; domain: string }, next: string) {
  const [state, verifier] = [random(), random()];
  sessionStorage.setItem(LOGIN_KEY, JSON.stringify({ state, verifier, next, ...login }));
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const query = new URLSearchParams({
    response_type: 'code',
    client_id: login.clientId,
    redirect_uri: callbackUrl(),
    scope: 'openid email',
    state,
    code_challenge_method: 'S256',
    code_challenge: base64url(new Uint8Array(hash)),
  });
  return `https://${login.domain}/oauth2/authorize?${query}`;
}

// Step 2: Cognito sent the customer back with a code. Change it into a token. A stolen code is
// useless without our secret, and "state" proves that this browser started the login.
// Returns the page the customer wanted to see.
export async function finishLogin(search: string): Promise<string> {
  const answer = new URLSearchParams(search);
  const saved = JSON.parse(sessionStorage.getItem(LOGIN_KEY) ?? 'null');
  sessionStorage.removeItem(LOGIN_KEY); // a code works only once
  const code = answer.get('code');
  if (!saved || !code || answer.get('state') !== saved.state) throw new Error('The login did not work. Please try again.');

  const res = await fetch(`https://${saved.domain}/oauth2/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: saved.clientId,
      redirect_uri: callbackUrl(),
      code,
      code_verifier: saved.verifier,
    }),
  });
  if (!res.ok) throw new Error('The login did not work. Please try again.');
  const { access_token, expires_in } = await res.json();
  setToken(access_token, expires_in);
  return safePath(saved.next);
}

// Cognito also remembers the customer. This address makes it forget, and comes back to the shop.
export const logoutUrl = (login: { clientId: string; domain: string }) =>
  `https://${login.domain}/logout?${new URLSearchParams({
    client_id: login.clientId,
    logout_uri: `${window.location.origin}/`,
  })}`;
