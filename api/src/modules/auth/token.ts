import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../../config/env.js';

export type Role = 'fan' | 'admin';
export type AuthUser = { id: string; role: Role; name: string };

const Claims = z.object({ sub: z.uuid(), role: z.enum(['fan', 'admin']), name: z.string() });

const ALGORITHM = 'HS256';
export const TOKEN_TTL = '24h';

export function signToken(user: AuthUser): string {
  return jwt.sign({ role: user.role, name: user.name }, env.JWT_SECRET, {
    algorithm: ALGORITHM,
    subject: user.id,
    expiresIn: TOKEN_TTL,
  });
}

/** How many seconds ago this token was issued. Only for a token that verifyToken has accepted. */
export const tokenAge = (token: string) => Date.now() / 1000 - ((jwt.decode(token) as jwt.JwtPayload).iat ?? 0);

// The algorithm is pinned: a token claiming "none" or any other algorithm is rejected.
// Returns null for anything that is not a valid, unexpired token of ours.
export function verifyToken(token: string): AuthUser | null {
  try {
    const claims = Claims.safeParse(jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] }));
    return claims.success ? { id: claims.data.sub, role: claims.data.role, name: claims.data.name } : null;
  } catch {
    return null;
  }
}
