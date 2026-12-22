import type { PoolClient } from 'pg';
import { tx } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import type { AuthUser } from '../auth/token.js';
import type { Bucket } from './buckets.js';
import {
  insertPrediction, inningsStatus, overHasBalls, overRuns, scoreOver, toPublicPrediction, voidAfter, type PublicPrediction,
} from './predictions.repo.js';

const locked = (over: number) =>
  new AppError(409, 'OVER_LOCKED', `Over ${over + 1} has already started. Predict a later over.`);

// A prediction must be in before the first ball of its over is stored (docs/05 section 5.4).
// The match row is locked FOR SHARE first. Storing a ball updates that row, so the two are ordered by
// Postgres itself: either the prediction commits before the ball's transaction starts (valid), or it waits
// for the ball to commit and then sees it and is refused. No application-level lock, so this also holds
// across several API instances.
export async function createPrediction(
  user: AuthUser,
  matchId: string,
  input: { innings: number; over: number; bucket: Bucket },
): Promise<PublicPrediction> {
  return tx(async (c) => {
    const { rows } = await c.query<{ status: string; current_innings: number; overs_per_innings: number }>(
      'select status, current_innings, overs_per_innings from matches where id = $1 for share',
      [matchId],
    );
    const match = rows[0];
    if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'No such match');
    if (match.status === 'completed') throw new AppError(409, 'MATCH_COMPLETED', 'This match has finished');

    const invalid = (field: string, message: string) => new AppError(400, 'VALIDATION_ERROR', 'Some fields are invalid', [{ field, message }]);
    if (input.over >= match.overs_per_innings) throw invalid('over', `Use an over from 0 to ${match.overs_per_innings - 1}`);
    // Only the innings being played and the next one are open
    if (input.innings > match.current_innings + 1) throw invalid('innings', 'That innings is not open for predictions yet');
    if (input.innings < match.current_innings) throw locked(input.over);
    if (input.innings === match.current_innings && (await inningsStatus(c, matchId, input.innings)) === 'completed') throw locked(input.over);
    if (await overHasBalls(c, matchId, input.innings, input.over)) throw locked(input.over);

    try {
      const row = await insertPrediction(c, { userId: user.id, matchId, innings: input.innings, over: input.over, bucket: input.bucket });
      if (!row) throw new AppError(409, 'PREDICTION_EXISTS', `You already predicted over ${input.over + 1}`);
      return toPublicPrediction(row);
    } catch (err) {
      if ((err as { code?: string }).code === '23503') throw new AppError(401, 'UNAUTHENTICATED', 'Your session is no longer valid');
      throw err;
    }
  });
}

// Called inside the same transaction that stores the over's last ball (or the ball that ends the innings),
// so the ball and its scoring commit together or not at all.
export async function settleOver(
  c: PoolClient,
  matchId: string,
  innings: number,
  over: number,
  inningsEnded: boolean,
): Promise<{ actualRuns: number; scored: number }> {
  const actualRuns = await overRuns(c, matchId, innings, over);
  const scored = await scoreOver(c, matchId, innings, over, actualRuns);
  if (inningsEnded) await voidAfter(c, matchId, innings, over);
  return { actualRuns, scored };
}
