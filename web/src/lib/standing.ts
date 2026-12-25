import type { LeaderboardResponse } from '../types/api';
import { plural } from './words';

/** The leaderboard's headline is about the fan. Only the server's points are used, by subtraction. */
export function standing({ leaderboard, me }: LeaderboardResponse, myId?: string): { title: string; hint: string | null } {
  const top = leaderboard[0];
  if (!top) return { title: 'No points yet. Be the first.', hint: null };
  const i = leaderboard.findIndex((r) => r.user_id === myId);
  if (i < 0) {
    const last = leaderboard.at(-1) as typeof top;
    if (me && myId) return { title: `You are number ${me.rank}`, hint: `${plural(Math.max(1, last.points - me.points + 1), 'point')} off this list.` };
    return { title: `${top.name} leads with ${plural(top.points, 'point')}`, hint: myId ? 'Predict an over to join in.' : 'Log in to play along.' };
  }
  const mine = leaderboard[i] as typeof top;
  const ahead = leaderboard.slice(0, i).findLast((r) => r.points > mine.points);
  if (ahead) {
    const gap = ahead.points - mine.points;
    return { title: `${plural(gap, 'point')} behind ${ahead.name}`, hint: gap < 10 ? 'One right answer puts you ahead.' : gap === 10 ? 'One right answer puts you level.' : gap < 20 ? 'Two right answers put you ahead.' : null };
  }
  const next = leaderboard.find((r) => r !== mine);
  if (!next) return { title: 'You lead', hint: 'Nobody else has scored yet.' };
  return next.points === mine.points ? { title: `Level with ${next.name} at the top`, hint: 'One right answer puts you ahead.' } : { title: `You lead by ${plural(mine.points - next.points, 'point')}`, hint: null };
}

/** Places won (+) or lost (-) since the list before. Fans who were not on it are left out. */
export function movedPlaces(before: LeaderboardResponse['leaderboard'], now: LeaderboardResponse['leaderboard']): Map<string, number> {
  const was = new Map(before.map((r) => [r.user_id, r.rank]));
  return new Map(now.flatMap((r) => (was.has(r.user_id) && was.get(r.user_id) !== r.rank ? [[r.user_id, (was.get(r.user_id) as number) - r.rank] as const] : [])));
}
