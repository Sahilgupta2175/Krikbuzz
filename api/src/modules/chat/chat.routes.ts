import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import { cleanLine } from '../../lib/text.js';
import { parseInput } from '../../lib/validate.js';
import { requireUser } from '../auth/auth.middleware.js';
import { getMatchRow } from '../matches/matches.repo.js';
import { matchIdParam } from '../matches/params.js';
import { recentMessages } from './chat.repo.js';
import { postMessage } from './chat.service.js';

export const chatRouter = Router();

const ChatBody = z.object({
  text: z.string().transform(cleanLine).pipe(z.string().min(1, 'Write a message first').max(280, 'Use at most 280 characters')),
});

// C9 POST /api/matches/:id/chat { text } -> 201 { message }
chatRouter.post('/:id/chat', requireUser, async (req, res) => {
  const matchId = matchIdParam(req);
  const { text } = parseInput(ChatBody, req.body);
  res.status(201).json({ message: await postMessage(req.user as NonNullable<typeof req.user>, matchId, text) });
});

const Limit = z.coerce.number().int().min(1).max(100);

// GET /api/matches/:id/chat?limit=50 -> { messages }  (oldest first, public)
chatRouter.get('/:id/chat', async (req, res) => {
  const matchId = matchIdParam(req);
  const limit = req.query.limit === undefined ? 50 : parseInput(Limit, req.query.limit);
  if (!(await getMatchRow(pool, matchId))) throw new AppError(404, 'MATCH_NOT_FOUND', 'No such match');
  res.json({ messages: await recentMessages(pool, matchId, limit) });
});
