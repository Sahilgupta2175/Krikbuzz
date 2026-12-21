import type { RequestHandler } from 'express';
import { AppError } from '../../lib/errors.js';
import { verifyToken } from './token.js';

function bearerToken(header: string | undefined): string | null {
  return /^Bearer (.+)$/i.exec(header ?? '')?.[1] ?? null;
}

// For routes that work for anyone but know who you are if you send a token (e.g. Ask the match).
export const optionalAuth: RequestHandler = (req, _res, next) => {
  const token = bearerToken(req.headers.authorization);
  const user = token ? verifyToken(token) : null;
  if (user) req.user = user;
  next();
};

// 401: no valid token.
export const requireUser: RequestHandler = (req, _res, next) => {
  const token = bearerToken(req.headers.authorization);
  const user = token ? verifyToken(token) : null;
  if (!user) return next(new AppError(401, 'UNAUTHENTICATED', 'Log in to continue'));
  req.user = user;
  next();
};

// 401 without a valid token, 403 for a valid token that is not an admin. Enforced here on the
// server; hiding the admin UI for fans is only cosmetic (docs/07 section 2.2).
export const requireAdmin: RequestHandler = (req, res, next) => {
  requireUser(req, res, (err?: unknown) => {
    if (err) return next(err);
    if (req.user?.role !== 'admin') return next(new AppError(403, 'FORBIDDEN', 'Admins only'));
    next();
  });
};
