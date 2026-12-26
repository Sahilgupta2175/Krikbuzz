// What a screen reader is told without asking. Every ball every 2.5 seconds would drown a fan, so only what matters.
import type { Ball } from '../types/api';
import { describeBall } from './ball';
import { plural } from './words';

const need = ({ score: s }: Ball) => (s.target !== null && s.runs < s.target ? `. Need ${s.target - s.runs}` : '');
export const scoreWords = (b: Ball) => `${b.score.runs} for ${b.score.wickets}, ${b.score.overs} overs${need(b)}`;

/** `level`: the fan's setting. null: nothing new to say. */
export function spoken(prev: Ball | undefined, b: Ball, level: 'key' | 'overs' | 'off'): string | null {
  if (level === 'off') return null;
  if (b.score.target !== null && b.score.runs >= b.score.target) return `${describeBall(b)}. Target reached. ${scoreWords(b)}`;
  if (level === 'key') {
    if (b.wicket) return `${describeBall(b)}. ${scoreWords(b)}`;
    if (prev && prev.innings !== b.innings) return `New innings. ${b.score.target === null ? '' : `${plural(b.score.target, 'run')} to win. `}${scoreWords(b)}`;
  }
  if (b.legal && b.ball_in_over === 6) return `End of over ${b.over + 1}. ${scoreWords(b)}`;
  return null;
}
