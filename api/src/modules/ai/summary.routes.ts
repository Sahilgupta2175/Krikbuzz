import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import { parseInput } from '../../lib/validate.js';
import { getMatchRow } from '../matches/matches.repo.js';
import { matchIdParam } from '../matches/params.js';

export const summaryRouter = Router();

const InningsQuery = z.coerce.number().int().min(1).max(1_000_000);

// GET /api/matches/:id/summary?innings=<n> -> { innings, summary: { text, highlights, source } }  (public)
// Without ?innings it is the latest innings that has one. 404 while there is none yet.
summaryRouter.get('/:id/summary', async (req, res) => {
  const id = matchIdParam(req);
  const innings = req.query.innings === undefined ? null : parseInput(InningsQuery, req.query.innings);
  if (!(await getMatchRow(pool, id))) throw new AppError(404, 'MATCH_NOT_FOUND', 'No such match');

  const { rows } = await pool.query<{ number: number; summary: unknown }>(
    innings === null
      ? 'select number, summary from innings where match_id = $1 and summary is not null order by number desc limit 1'
      : 'select number, summary from innings where match_id = $1 and number = $2 and summary is not null',
    innings === null ? [id] : [id, innings],
  );
  const row = rows[0];
  if (!row) throw new AppError(404, 'SUMMARY_NOT_READY', 'No summary for this innings yet');
  res.json({ innings: row.number, summary: row.summary });
});
