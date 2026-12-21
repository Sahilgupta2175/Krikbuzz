import type { Pool } from 'pg';
import { logger } from '../../lib/logger.js';

// The demo loops forever, so without pruning storage would grow without bound (docs/05 section 8).
// Keeps the current innings plus the three before it. Deleting an innings cascades to its balls.
// Replay semantics: a `since` older than what is kept replays from the oldest kept ball.
export async function pruneDemoMatches(pool: Pool): Promise<number> {
  const { rowCount } = await pool.query(
    `delete from innings i
      using matches m
      where m.id = i.match_id and m.is_demo and i.number < m.current_innings - 3`,
  );
  return rowCount ?? 0;
}

export function startRetention(pool: Pool, everyMs = 10 * 60_000): () => void {
  const timer = setInterval(() => {
    pruneDemoMatches(pool)
      .then((n) => n > 0 && logger.info({ innings_pruned: n }, 'retention'))
      .catch((err: unknown) => logger.error({ err }, 'retention failed'));
  }, everyMs);
  timer.unref();
  return () => clearInterval(timer);
}
