import { Router } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import { parseInput } from '../../lib/validate.js';
import { optionalAuth } from '../auth/auth.middleware.js';
import { matchIdParam } from '../matches/params.js';
import { asker } from './ask.service.js';

export const askRouter = Router();

// One clean line: control characters and invisible joiners are removed, whitespace collapsed
const clean = (s: string) => s.replace(/[\u200B\u200C\u2060\uFEFF\u00AD]/g, '').replace(/\p{Cc}/gu, ' ').replace(/\s+/g, ' ').trim();

const AskBody = z.object({
  question: z.string().transform(clean).pipe(z.string().min(1, 'Ask a question first').max(300, 'Use at most 300 characters')),
  // Optional: limit the question to one over, numbered like the balls (innings from 1, over from 0)
  over: z.object({ innings: z.number().int().min(1).max(2_000_000_000), over: z.number().int().min(0).max(999) }).optional(),
});

// 10 per minute for a logged-in fan, 5 per minute for an anonymous visitor (per IP). Each call can cost an LLM call.
const perAsker = rateLimit({
  windowMs: 60_000,
  limit: (req) => (req.user ? 10 : 5),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => (req.user ? `u:${req.user.id}` : `ip:${ipKeyGenerator(req.ip ?? 'unknown')}`),
  handler: (_req, _res, next) => next(new AppError(429, 'RATE_LIMITED', 'You are asking too fast. Try again in a minute.')),
});

// C10 POST /api/matches/:id/ask { question, over? } -> 200 { answer, refused, facts_used, as_of_seq }
askRouter.post('/:id/ask', optionalAuth, perAsker, async (req, res) => {
  const matchId = matchIdParam(req);
  const { question, over } = parseInput(AskBody, req.body);
  const result = over ? await asker.askOver(matchId, over, question, pool) : await asker.ask(matchId, question, pool);
  if (!result) throw over ? new AppError(404, 'OVER_NOT_FOUND', 'That over has not been bowled, or is no longer kept') : new AppError(404, 'MATCH_NOT_FOUND', 'No such match');
  res.json(result);
});
