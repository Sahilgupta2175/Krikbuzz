import { describe, expect, it } from 'vitest';
import { LoginBody, SignupBody } from '../../src/modules/auth/auth.schemas.js';

const ok = { email: 'priya@example.com', password: 'a-good-pass-1', name: 'Priya' };

describe('SignupBody', () => {
  it('trims and lower-cases the email and trims the name', () => {
    const r = SignupBody.parse({ ...ok, email: '  Priya@Example.COM ', name: '  Priya  ' });
    expect(r.email).toBe('priya@example.com');
    expect(r.name).toBe('Priya');
  });

  it('drops unknown keys, so a client-sent role never reaches the service', () => {
    const r = SignupBody.parse({ ...ok, role: 'admin', is_admin: true });
    expect(r).not.toHaveProperty('role');
    expect(r).not.toHaveProperty('is_admin');
  });

  it.each([
    ['not-an-email', { email: 'not-an-email' }],
    ['empty email', { email: '' }],
    ['password too short', { password: 'short1' }],
    ['password over 72 bytes', { password: 'a'.repeat(73) }],
    ['multi-byte password over 72 bytes', { password: 'é'.repeat(37) }],
    ['common password', { password: 'Password123' }],
    ['empty name', { name: '   ' }],
    ['name over 40 chars', { name: 'x'.repeat(41) }],
    ['name with a control character', { name: 'Pri\u0000ya' }],
    ['name that cannot be seen', { name: '\u200b\u2060' }],
    ['name without a letter or a digit', { name: '...' }],
    ['name that sounds like the staff', { name: ' ADMIN ' }],
    ['the same with an invisible character', { name: 'Ad\u200bmin' }],
  ])('rejects %s', (_label, patch) => {
    expect(SignupBody.safeParse({ ...ok, ...patch }).success).toBe(false);
  });

  it('accepts a 72-byte password and unicode names', () => {
    expect(SignupBody.safeParse({ ...ok, password: 'a1'.repeat(36) }).success).toBe(true);
    expect(SignupBody.safeParse({ ...ok, name: 'प्रिया 🏏' }).success).toBe(true);
  });
});

describe('names are cleaned like chat messages', () => {
  it.each([
    ['\u202eayirP', 'ayirP'], // would turn the text beside it around
    ['Pri\u200bya   Rao', 'Priya Rao'],
    ['Administrator Rao', 'Administrator Rao'],
  ])('%j becomes %j', (name, clean) => expect(SignupBody.parse({ ...ok, name }).name).toBe(clean));
});

describe('LoginBody', () => {
  it('normalises the email', () => {
    expect(LoginBody.parse({ email: ' A@B.co ', password: 'x' }).email).toBe('a@b.co');
  });

  it('does not apply the password policy at login (old accounts must still get in)', () => {
    expect(LoginBody.safeParse({ email: 'a@b.co', password: 'password' }).success).toBe(true);
  });

  it('rejects an empty password', () => {
    expect(LoginBody.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });
});
