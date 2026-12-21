import { pino } from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.LOG_LEVEL,
  // docs/07: tokens and passwords must never reach the logs
  redact: ['req.headers.authorization', '*.password', '*.token', 'DATABASE_URL'],
});
