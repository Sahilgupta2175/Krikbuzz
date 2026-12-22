import { pool } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import type { AuthUser } from '../auth/token.js';
import { getMatchRow } from '../matches/matches.repo.js';
import { hub } from '../realtime/hub.js';
import { insertMessage, type ChatMessage } from './chat.repo.js';
import { moderator } from './moderation.js';
import { SlidingWindowLimiter } from './rate-limiter.js';

// 5 messages per rolling 10 seconds per user (M5). In memory: one API instance. With several instances
// (G1) it moves to Redis so the limit holds across them.
export const chatLimiter = new SlidingWindowLimiter(5, 10_000);

// Order is part of the contract (docs/06): match exists -> rate limit (429) -> moderation (422) -> store -> broadcast.
// Rejected text is never stored or logged.
export async function postMessage(user: AuthUser, matchId: string, text: string): Promise<ChatMessage> {
  if (!(await getMatchRow(pool, matchId))) throw new AppError(404, 'MATCH_NOT_FOUND', 'No such match');

  const rate = chatLimiter.hit(user.id);
  if (!rate.allowed) {
    const seconds = Math.max(1, Math.ceil(rate.retryAfterMs / 1000));
    throw new AppError(429, 'RATE_LIMITED', `You are sending messages too fast. Try again in ${seconds}s.`, undefined, { 'Retry-After': String(seconds) });
  }

  const verdict = await moderator.moderate(text);
  if (verdict.blocked) {
    logger.info({ match_id: matchId, user_id: user.id, source: verdict.source }, 'chat.blocked'); // never the text
    throw new AppError(422, 'MESSAGE_BLOCKED', 'Your message was blocked by moderation.');
  }

  let message: ChatMessage;
  try {
    message = await insertMessage(pool, { matchId, userId: user.id, text, moderation: verdict.source });
  } catch (err) {
    if ((err as { code?: string }).code === '23503') throw new AppError(401, 'UNAUTHENTICATED', 'Your session is no longer valid');
    throw err;
  }
  hub.publish(matchId, { type: 'chat', match_id: matchId, message }); // every fan of this match, over the WebSocket
  return message;
}
