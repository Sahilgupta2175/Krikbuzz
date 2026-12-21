import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { env } from '../../src/config/env.js';
import { signToken, verifyToken } from '../../src/modules/auth/token.js';

const user = { id: randomUUID(), role: 'fan' as const, name: 'Priya' };

describe('JWT', () => {
  it('round-trips id, role and name', () => {
    expect(verifyToken(signToken(user))).toEqual(user);
  });

  it('expires after 24 hours', () => {
    const { exp, iat } = jwt.decode(signToken(user)) as { exp: number; iat: number };
    expect(exp - iat).toBe(24 * 60 * 60);
  });

  it('rejects a token signed with another secret', () => {
    const forged = jwt.sign({ role: 'admin', name: 'x' }, 'another-secret-another-secret-123456', { subject: user.id });
    expect(verifyToken(forged)).toBeNull();
  });

  it('rejects alg "none" even when the claims claim to be admin', () => {
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(JSON.stringify({ sub: user.id, role: 'admin', name: 'x' })).toString('base64url');
    expect(verifyToken(`${header}.${body}.`)).toBeNull();
  });

  it('rejects a token signed with a different HMAC algorithm', () => {
    const hs512 = jwt.sign({ role: 'admin', name: 'x' }, env.JWT_SECRET, { algorithm: 'HS512', subject: user.id });
    expect(verifyToken(hs512)).toBeNull();
  });

  it('rejects an expired token', () => {
    const expired = jwt.sign({ role: 'fan', name: 'x' }, env.JWT_SECRET, { subject: user.id, expiresIn: -10 });
    expect(verifyToken(expired)).toBeNull();
  });

  it('rejects a validly signed token with unexpected claims', () => {
    const badRole = jwt.sign({ role: 'superuser', name: 'x' }, env.JWT_SECRET, { subject: user.id });
    const badSub = jwt.sign({ role: 'fan', name: 'x' }, env.JWT_SECRET, { subject: 'not-a-uuid' });
    expect(verifyToken(badRole)).toBeNull();
    expect(verifyToken(badSub)).toBeNull();
  });

  it.each(['', 'abc', 'a.b.c', 'Bearer x'])('rejects garbage %j', (t) => {
    expect(verifyToken(t)).toBeNull();
  });
});
