// Where to go after logging in. Only a path inside this site is accepted, so a crafted link such as
// /login?next=//evil.example cannot send a fan to another site (an open redirect).
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/';
  return next;
}

export const loginUrl = (back: string) => `/login?next=${encodeURIComponent(back)}`;
export const signupUrl = (back: string) => `/signup?next=${encodeURIComponent(back)}`;
