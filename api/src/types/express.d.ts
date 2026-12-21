import type { AuthUser } from '../modules/auth/token.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by requireUser / optionalAuth */
      user?: AuthUser;
    }
  }
}

export {};
