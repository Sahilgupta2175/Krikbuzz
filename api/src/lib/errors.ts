import type { ErrorRequestHandler, RequestHandler } from 'express';
import { logger } from './logger.js';

// Every error leaves the API in one envelope (docs/06 section 3):
// { "error": { "code": "UPPER_SNAKE", "message": "..." } }
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
    /** Extra response headers, e.g. Retry-After on a 429 */
    public readonly headers?: Record<string, string>,
  ) {
    super(message);
  }
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`));
};

type HttpishError = { status?: number; type?: string };

// What the caller got wrong, for errors that Express or a body parser marked with a 4xx. Their own message is never
// passed on: it can repeat the input.
const CALLER_ERRORS: Record<number, { code: string; message: string }> = {
  415: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Send JSON in UTF-8' },
};
const BAD_REQUEST = { code: 'BAD_REQUEST', message: 'The request could not be read' };

// The database cannot be reached, went away, or did not answer in time (db/pool.ts). pg gives its own errors no code,
// only a message; the rest carry an SQLSTATE or a network code.
const DB_DOWN_MESSAGE = /^(Query read timeout|timeout exceeded when trying to connect|timeout expired|Connection terminated)/;
const DB_DOWN_CODE = /^(08...|57P0.|53300|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN)$/;
const isDbDown = (err: unknown) => err instanceof Error && (DB_DOWN_MESSAGE.test(err.message) || DB_DOWN_CODE.test((err as { code?: string }).code ?? ''));

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  if (err instanceof AppError) {
    if (err.headers) res.set(err.headers);
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }

  // Errors thrown by express.json() carry a status and a type
  const { status, type } = (err ?? {}) as HttpishError;
  if (type === 'entity.too.large') {
    res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' } });
    return;
  }
  if (type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' } });
    return;
  }

  if (status !== undefined && status >= 400 && status < 500) {
    res.status(status).json({ error: CALLER_ERRORS[status] ?? BAD_REQUEST });
    return;
  }

  const log = req.log ?? logger;
  if (isDbDown(err)) {
    log.error({ err }, 'database unavailable');
    res.status(503).json({ error: { code: 'UNAVAILABLE', message: 'The server is busy. Try again in a moment.' } });
    return;
  }

  // Unknown failure: log the real error with the request id, return nothing sensitive.
  log.error({ err, status }, 'unhandled error');
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
};
