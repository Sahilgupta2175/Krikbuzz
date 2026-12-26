import type { Pool } from 'pg';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { commentary } from '../ai/commentary.js';
import { pruneChat } from '../chat/chat.repo.js';
import { chatLimiter } from '../chat/chat.service.js';
import { prunePush } from '../push/push.repo.js';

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
    chatLimiter.sweep(); // forget quiet fans so the limiter's memory stays flat
    pruneDemoMatches(pool)
      .then((n) => n > 0 && logger.info({ innings_pruned: n }, 'retention'))
      .then(() => pruneChat(pool, 48)) // chat is kept for 48 hours (docs/07 privacy)
      .then((n) => n > 0 && logger.info({ chat_pruned: n }, 'retention'))
      .then(() => prunePush(pool)) // a browser's address is kept only while its alerts are on
      .then(() => (env.COMMENTARY === 'on' ? commentary.fill() : undefined))
      .catch((err: unknown) => logger.error({ err }, 'retention failed'));
  }, everyMs);
  timer.unref();
  return () => clearInterval(timer);
}
