import { API_URL } from './api';

// Sign in with MyAuth, the page's half (the server's: api/src/modules/auth/myauth.routes.ts). The browser leaves for MyAuth
// and comes back to /auth/myauth with a code in the address. The code is worth nothing without the `verifier`, which never
// leaves this tab before that: only its hash goes along at the start.
const KEY = 'krikbuzz.myauth';
export type Started = { verifier: string; next: string };

/** The address that starts a sign-in. `next`: the page to come back to */
export async function myAuthUrl(next: string): Promise<string> {
  const verifier = crypto.randomUUID();
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
  sessionStorage.setItem(KEY, JSON.stringify({ verifier, next } satisfies Started));
  return `${API_URL}/api/auth/myauth/start?challenge=${challenge}`;
}

/** What this tab kept when it left, or null: it was another tab, or another browser */
export function startedMyAuth(): Started | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Started | null;
  } catch {
    return null;
  }
}
export const forgetMyAuth = () => sessionStorage.removeItem(KEY);
