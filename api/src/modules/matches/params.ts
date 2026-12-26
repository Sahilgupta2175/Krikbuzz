import type { Request } from 'express';
import { AppError } from '../../lib/errors.js';

// Match ids are slugs (docs/05). Anything else cannot exist, so it is simply "not found".
export const MATCH_ID = /^[a-z0-9-]{2,40}$/;

export function matchIdParam(req: Request): string {
  const id = req.params.id;
  if (typeof id !== 'string' || !MATCH_ID.test(id)) {
    throw new AppError(404, 'MATCH_NOT_FOUND', 'No such match');
  }
  return id;
}
