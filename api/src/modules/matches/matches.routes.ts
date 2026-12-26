import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import { shared } from '../../lib/single-flight.js';
import { parseInput } from '../../lib/validate.js';
import { ballsSince } from './balls.repo.js';
import { getMatchItem, getMatchRow, listInnings, listMatches } from './matches.repo.js';
import { matchIdParam } from './params.js';

export const matchesRouter = Router();

const notFound = () => new AppError(404, 'MATCH_NOT_FOUND', 'No such match');

// GET /api/matches -> { matches: [...] }
matchesRouter.get('/', async (_req, res) => {
  res.json({ matches: await shared('matches', () => listMatches(pool)) });
});

// GET /api/matches/:id -> { match: {..., innings: [...]} }
matchesRouter.get('/:id', async (req, res) => {
  const id = matchIdParam(req);
  const match = await shared(`match ${id}`, async () => {
    const item = await getMatchItem(pool, id);
    return item && { ...item, innings: await listInnings(pool, id, item.overs_per_innings) };
  });
  if (!match) throw notFound();
  res.json({ match });
});

const Limit = z.coerce.number().int().min(1).max(2000);

// GET /api/matches/:id/balls?since=<seq> -> { balls: [...] }  (every stored ball with seq > since, ascending)
matchesRouter.get('/:id/balls', async (req, res) => {
  const id = matchIdParam(req);

  const rawSince = req.query.since;
  if (rawSince !== undefined && (typeof rawSince !== 'string' || !/^\d{1,15}$/.test(rawSince))) {
    throw new AppError(400, 'BAD_SINCE', '"since" must be a non-negative whole number');
  }
  const since = rawSince === undefined ? 0 : Number(rawSince);
  const limit = req.query.limit === undefined ? 2000 : parseInput(Limit, req.query.limit);

  const balls = await shared(`balls ${id} ${since} ${limit}`, () => ballsSince(pool, id, since, limit));
  if (balls.length === 0 && !(await getMatchRow(pool, id))) throw notFound();
  res.json({ balls });
});
