import type { Ball } from '../types/api';
import { plural } from './words';

export type ChipKind = 'dot' | 'runs' | 'four' | 'six' | 'wicket' | 'extra';

// A delivery as a scorer writes it: "4", "W", "wd5", "lb2". The text always says what happened, so colour is never
// the only signal, and the symbols of an over always add up to its total.
export function chipOf(b: Ball): { text: string; kind: ChipKind } {
  if (b.wicket) return { text: b.runs_bat > 0 ? `W${b.runs_bat}` : 'W', kind: 'wicket' };
  if (b.extra_type === 'wide') return { text: b.extras > 1 ? `wd${b.extras}` : 'wd', kind: 'extra' };
  if (b.extra_type === 'noball') return { text: b.runs_bat > 0 ? `nb${b.runs_bat}` : 'nb', kind: 'extra' };
  if (b.extra_type === 'bye') return { text: `b${b.extras}`, kind: 'extra' };
  if (b.extra_type === 'legbye') return { text: `lb${b.extras}`, kind: 'extra' };
  if (b.runs_bat === 0) return { text: '·', kind: 'dot' };
  if (b.runs_bat === 4) return { text: '4', kind: 'four' };
  if (b.runs_bat === 6) return { text: '6', kind: 'six' };
  return { text: String(b.runs_bat), kind: 'runs' };
}

// Plain words for a delivery, used as the feed line and as the chip's accessible name.
// This is built from the ball's own fields only: it is a description, not commentary.
export function describeBall(b: Ball): string {
  if (b.wicket) {
    const how = b.dismissal ?? 'out'; // bowled, caught, lbw, run out, stumped all read naturally after "is"
    const runs = b.runs_bat > 0 ? `, ${plural(b.runs_bat, 'run')} taken` : '';
    return `Wicket! ${b.batter} is ${how}${runs}`;
  }
  switch (b.extra_type) {
    case 'wide':
      return `Wide, ${plural(b.extras, 'run')}`;
    case 'noball':
      return b.runs_bat > 0 ? `No-ball, ${plural(b.runs_bat, 'run')} off the bat` : 'No-ball, 1 run';
    case 'bye':
      return plural(b.extras, 'bye');
    case 'legbye':
      return plural(b.extras, 'leg bye');
    default:
  }
  if (b.runs_bat === 4) return 'FOUR';
  if (b.runs_bat === 6) return 'SIX';
  if (b.runs_bat === 0) return 'Dot ball';
  return plural(b.runs_bat, 'run');
}

/** "16.2" style label. The over is 0-based, matching the O.B overs notation. */
export const ballLabel = (b: Ball) => `${b.over}.${b.ball_in_over}`;
