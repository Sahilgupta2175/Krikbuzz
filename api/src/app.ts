import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './lib/errors.js';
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
  app.use(cors({ origin: allowedOrigins }));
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
