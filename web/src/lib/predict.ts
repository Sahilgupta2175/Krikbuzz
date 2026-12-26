import type { Ball, MatchDetail } from '../types/api';
import { inningsOver } from './innings';

// The next over that has not started: what a fan can still predict.
// An over is bowled quickly, so this moves on by itself as balls arrive. When an innings has ended, or is in its
// last over, the next open over is over 0 of the following innings (the innings number never resets).
// null: there is none, because only the demo goes on after its second innings.
export function nextOpenOver(
  last: Ball | undefined,
  match: Pick<MatchDetail, 'current_innings' | 'overs_per_innings' | 'is_demo'>,
): { innings: number; over: number } | null {
  if (!last) return { innings: match.current_innings + 1, over: 0 };
  const over = last.over + 1;
  if (over < match.overs_per_innings && !inningsOver(last.score, match.overs_per_innings)) return { innings: last.innings, over };
  return last.innings >= 2 && !match.is_demo ? null : { innings: last.innings + 1, over: 0 };
}

/** Balls left to predict that over. 0: the next ball starts it. null: the match has not begun. */
export function ballsBefore(last: Ball | undefined, match: Pick<MatchDetail, 'status' | 'overs_per_innings'>): number | null {
  if (!last) return match.status === 'live' ? 0 : null;
  return inningsOver(last.score, match.overs_per_innings) ? 0 : (last.over + 1) * 6 - last.score.legal_balls;
}
