import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import { parseInput } from '../../lib/validate.js';
import { optionalAuth, requireUser } from '../auth/auth.middleware.js';
import { getMatchRow } from '../matches/matches.repo.js';
import { matchIdParam } from '../matches/params.js';
import { BUCKETS } from './buckets.js';
import { leaderboard, listMine, rankOf } from './predictions.repo.js';
import { createPrediction } from './predictions.service.js';

export const predictionsRouter = Router();

const PredictionBody = z.object({
  innings: z.number().int().min(1).max(2_000_000_000), // both are `integer` in the database
  over: z.number().int().min(0).max(999),
  bucket: z.enum(BUCKETS),
});

const perUser = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? 'anonymous',
  handler: (_req, _res, next) => next(new AppError(429, 'RATE_LIMITED', 'Too many predictions. Try again in a minute.')),
});

const noSuchMatch = () => new AppError(404, 'MATCH_NOT_FOUND', 'No such match');

// C7 POST /api/matches/:id/predictions  { innings, over, bucket } -> 201 { prediction }
predictionsRouter.post('/:id/predictions', requireUser, perUser, async (req, res) => {
  const matchId = matchIdParam(req);
  const body = parseInput(PredictionBody, req.body);
  res.status(201).json({ prediction: await createPrediction(req.user as NonNullable<typeof req.user>, matchId, body) });
});

// GET /api/matches/:id/predictions/me -> { predictions, total_points }
predictionsRouter.get('/:id/predictions/me', requireUser, async (req, res) => {
  const mine = await listMine(pool, matchIdParam(req), (req.user as NonNullable<typeof req.user>).id);
  if (!mine) throw noSuchMatch();
  res.json(mine);
});

const Limit = z.coerce.number().int().min(1).max(50);

// C8 GET /api/matches/:id/leaderboard -> { match_id, leaderboard, me? }
predictionsRouter.get('/:id/leaderboard', optionalAuth, async (req, res) => {
  const matchId = matchIdParam(req);
  const limit = req.query.limit === undefined ? 20 : parseInput(Limit, req.query.limit);
  if (!(await getMatchRow(pool, matchId))) throw noSuchMatch();
  const [board, me] = await Promise.all([leaderboard(pool, matchId, limit), req.user ? rankOf(pool, matchId, req.user.id) : null]);
  res.json({ match_id: matchId, leaderboard: board, ...(me ? { me } : {}) });
});
