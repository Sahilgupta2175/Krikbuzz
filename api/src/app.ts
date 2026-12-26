import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express, { type Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { AppError, errorHandler, notFoundHandler } from './lib/errors.js';
import { logger } from './lib/logger.js';
import { simulateRouter } from './modules/admin/simulate.routes.js';
import { askRouter } from './modules/ai/ask.routes.js';
import { summaryRouter } from './modules/ai/summary.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { chatRouter } from './modules/chat/chat.routes.js';
import { matchesRouter } from './modules/matches/matches.routes.js';
import { predictionsRouter } from './modules/predictions/predictions.routes.js';
import { pushRouter } from './modules/push/push.routes.js';
import { statusRouter } from './modules/status/status.routes.js';

const allowedOrigins = env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);

// Requests come through a proxy, but TRUST_PROXY does not say so: every visitor then has the address of that proxy
let warned = false;
function behindUnknownProxy(req: Request): boolean {
  const unknown = env.TRUST_PROXY === 0 && req.headers['x-forwarded-for'] !== undefined;
  if (unknown && !warned) logger.warn('TRUST_PROXY is 0 behind a proxy: all visitors share the limits per address (docs/15 section 5, step 7)');
  warned ||= unknown;
  return unknown;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const id = req.headers['x-request-id']?.toString() ?? randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      // keep the log quiet for the uptime pinger
      autoLogging: { ignore: (req) => req.url === '/api/health' },
    }),
  );
  app.use(helmet());
  // Bearer tokens in a header, no cookies, so no credentials mode needed
  // A browser hides these two from the page unless they are named: the countdown after a 429, and what to quote in a report
  app.use(cors({ origin: allowedOrigins, exposedHeaders: ['Retry-After', 'X-Request-Id'] }));
  // The safety net under the limits of each feature. An open landing page asks 24 times a minute and a mobile network puts
  // many phones behind one address, so this is room for 125 of them; a script in a loop asks four times as often.
  // Shared by all visitors it would only do harm, so not behind an unknown proxy.
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 3000,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      keyGenerator: (req) => ipKeyGenerator(req.ip ?? 'unknown'),
      skip: (req) => req.path === '/api/health' || behindUnknownProxy(req),
      handler: (_req, _res, next) => next(new AppError(429, 'RATE_LIMITED', 'Too many requests. Try again in a minute.')),
    }),
  );
  app.use(express.json({ limit: '10kb' }));

  // Contract C1: must return exactly { "status": "ok" }. Liveness only, no DB call.
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', statusRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/push', pushRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/matches', simulateRouter);
  app.use('/api/matches', predictionsRouter);
  app.use('/api/matches', chatRouter);
  app.use('/api/matches', askRouter);
  app.use('/api/matches', summaryRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
