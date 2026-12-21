import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../lib/errors.js';
import { parseInput } from '../../lib/validate.js';
import { requireAdmin } from '../auth/auth.middleware.js';
import { matchIdParam } from '../matches/params.js';
import { simulator } from '../simulator/manager.js';

export const simulateRouter = Router();

// An empty body means "step one ball". `balls` only matters for step.
const SimulateBody = z.object({
  action: z.enum(['start', 'stop', 'step']).default('step'),
  balls: z.number().int().min(1).max(12).default(1),
});

const perAdmin = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? 'anonymous',
  handler: (_req, _res, next) => next(new AppError(429, 'RATE_LIMITED', 'Too many simulation commands. Try again in a minute.')),
});

// C11 POST /api/matches/:id/simulate: admin only. 401 without a token, 403 for a fan.
simulateRouter.post('/:id/simulate', requireAdmin, perAdmin, async (req, res) => {
  const id = matchIdParam(req);
  const { action, balls } = parseInput(SimulateBody, req.body ?? {});
  res.json(await simulator.command(id, action, balls));
});
