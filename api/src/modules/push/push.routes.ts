import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import { parseInput } from '../../lib/validate.js';
import { requireUser } from '../auth/auth.middleware.js';
import { getMatchRow } from '../matches/matches.repo.js';
import { MATCH_ID } from '../matches/params.js';
import { saveSubscription } from './push.repo.js';
import { vapidDetails } from './push.service.js';

export const pushRouter = Router();

// This server calls the address itself, so only the push services of real browsers are allowed: Chrome and others, Firefox,
// Safari, Edge. Anything else could point it at our own network.
const PUSH_HOST = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/;

const Endpoint = z.string().max(1000).transform((text, ctx) => {
  const url = URL.parse(text);
  if (url?.protocol === 'https:' && !url.port && !url.username && !url.password && PUSH_HOST.test(url.hostname)) return url.href;
  ctx.addIssue({ code: 'custom', message: 'This browser is not supported' });
  return z.NEVER;
});

const SubscribeBody = z.object({
  match_id: z.string().regex(MATCH_ID),
  subscription: z.object({
    endpoint: Endpoint,
    keys: z.object({ p256dh: z.string().regex(/^[\w-]{87}=?$/), auth: z.string().regex(/^[\w-]{22}(==)?$/) }),
  }),
});

const perFan = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => (req.user as NonNullable<typeof req.user>).id,
  handler: (_req, _res, next) => next(new AppError(429, 'RATE_LIMITED', 'Too many attempts. Try again in a minute.')),
});

// GET /api/push/key -> { key }: the public key a browser needs to subscribe
pushRouter.get('/key', (_req, res) => {
  res.json({ key: vapidDetails.publicKey });
});

// POST /api/push/subscribe { match_id, subscription } -> 201 { match_id, until }
pushRouter.post('/subscribe', requireUser, perFan, async (req, res) => {
  const { match_id, subscription } = parseInput(SubscribeBody, req.body);
  if (!(await getMatchRow(pool, match_id))) throw new AppError(404, 'MATCH_NOT_FOUND', 'No such match');
  const until = await saveSubscription(pool, (req.user as NonNullable<typeof req.user>).id, match_id, subscription);
  res.status(201).json({ match_id, until: until.toISOString() });
});
