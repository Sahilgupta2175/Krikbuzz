import { pool } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import type { AuthUser } from '../auth/token.js';
import type { Bucket } from './buckets.js';
import { placePrediction, type PublicPrediction } from './predictions.repo.js';

const invalid = (field: string, message: string) => new AppError(400, 'VALIDATION_ERROR', 'Some fields are invalid', [{ field, message }]);

// A prediction must be in before the first ball of its over is stored (docs/05 section 5.4).
// place_prediction() locks the match row FOR SHARE, and storing a ball updates that row, so Postgres itself orders
// the two: either the prediction commits before the ball's transaction starts (valid), or it waits for the ball to
// commit and then sees it and is refused. No application-level lock, so this also holds across several API instances.
export async function createPrediction(
  user: AuthUser,
  matchId: string,
  input: { innings: number; over: number; bucket: Bucket },
): Promise<PublicPrediction> {
  const placed = await placePrediction(pool, { userId: user.id, matchId, ...input }).catch((err: { code?: string }) => {
    if (err.code === '23503') throw new AppError(401, 'UNAUTHENTICATED', 'Your session is no longer valid'); // the account is gone
    throw err;
  });
  switch (placed.outcome) {
    case 'placed': return placed.prediction;
    case 'match_not_found': throw new AppError(404, 'MATCH_NOT_FOUND', 'No such match');
    case 'match_completed': throw new AppError(409, 'MATCH_COMPLETED', 'This match has finished');
    case 'bad_over': throw invalid('over', `Use an over from 0 to ${placed.last_over}`);
    case 'bad_innings': throw invalid('innings', 'That innings is not open for predictions yet');
    case 'locked': throw new AppError(409, 'OVER_LOCKED', `Over ${input.over + 1} has already started. Predict a later over.`);
    case 'exists': throw new AppError(409, 'PREDICTION_EXISTS', `You already predicted over ${input.over + 1}`);
  }
}
