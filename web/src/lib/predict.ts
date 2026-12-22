import type { Ball, MatchDetail } from '../types/api';

// The next over that has not started: what a fan can still predict.
// An over is bowled quickly, so this moves on by itself as balls arrive. After the last over of an
// innings the next open over is over 0 of the following innings (the innings number never resets).
export function nextOpenOver(
  last: Ball | undefined,
  match: Pick<MatchDetail, 'current_innings' | 'overs_per_innings'>,
): { innings: number; over: number } {
  if (!last) return { innings: match.current_innings + 1, over: 0 };
  const over = last.over + 1;
  return over >= match.overs_per_innings ? { innings: last.innings + 1, over: 0 } : { innings: last.innings, over };
}
