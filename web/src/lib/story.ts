// One short, factual headline per over. Everything it says can be checked in the delivery cells next to it:
// no invented shots, crowds or chances of winning.
import type { Ball } from '../types/api';
import { inningsOver, type Over } from './innings';
import { capital, inWords, plural } from './words';

const runsOf = (b: Ball) => b.runs_bat + b.extras;
const some = (n: number, one: string, many: string) => (n === 1 ? `a ${one}` : `${inWords(n)} ${many}`);
const fours = (n: number) => some(n, 'four', 'fours');
const sixes = (n: number) => some(n, 'six', 'sixes');
const boundaries = (four: number, six: number) => [six > 0 && sixes(six), four > 0 && fours(four)].filter(Boolean).join(' and ');

export function headline(o: Over): string {
  const { balls, runs, wickets } = o;
  const isFour = (b: Ball) => b.runs_bat === 4;
  const isSix = (b: Ball) => b.runs_bat === 6;
  const four = balls.filter(isFour).length;
  const six = balls.filter(isSix).length;
  const { target } = o.after;

  if (target !== null && o.after.runs >= target) return 'The target is reached.';
  if (o.after.wickets >= 10) return 'The last wicket falls.';
  if (!o.complete) {
    const legal = balls.filter((b) => b.legal).length;
    return `${capital(inWords(runs))} ${runs === 1 ? 'run' : 'runs'} from ${plural(legal, 'ball')} so far.`;
  }

  if (wickets > 0) {
    const w = some(wickets, 'wicket', 'wickets');
    if (runs === 0) return wickets === 1 ? 'A wicket maiden.' : `${capital(w)} and not a run.`;
    if (four + six > 0) {
      const firstOut = balls.findIndex((b) => b.wicket);
      const lastOut = balls.findLastIndex((b) => b.wicket);
      const big = balls.flatMap((b, i) => (isFour(b) || isSix(b) ? [i] : []));
      const hits = boundaries(four, six);
      if (big.every((i) => i < firstOut)) return `${capital(hits)}, then ${w}.`;
      if (big.every((i) => i > lastOut)) return `${capital(w)}, then ${hits}.`;
      return `${capital(hits)}, and ${w}.`;
    }
    return runs <= 3 ? `${capital(w)} and only ${inWords(runs)} ${runs === 1 ? 'run' : 'runs'}.` : `${capital(w)} in the over.`;
  }

  if (runs === 0) return 'Not a run from the over.';
  if (six >= 2) return `${capital(sixes(six))} in the over.`;
  if (six === 1 && four > 0) return `${capital(boundaries(four, six))}.`;
  if (six === 1) {
    if (isSix(balls[0] as Ball)) return 'A six off the first ball.';
    return isSix(balls.at(-1) as Ball) ? 'A six to finish the over.' : 'A six in the over.';
  }
  if (four === 2) return balls.some((b, i) => isFour(b) && balls[i + 1] && isFour(balls[i + 1] as Ball)) ? 'Back-to-back fours.' : 'Two fours in the over.';
  if (four > 2) return `${capital(fours(four))} in the over.`;
  if (balls.every((b) => runsOf(b) > 0)) return `${capital(inWords(runs))} runs without a dot.`;
  if (four === 1) {
    if (isFour(balls[0] as Ball)) return 'A four off the first ball.';
    return isFour(balls.at(-1) as Ball) ? 'A four to finish the over.' : 'A four in the over.';
  }
  return runs <= 3 ? `Only ${inWords(runs)} ${runs === 1 ? 'run' : 'runs'}.` : `${capital(inWords(runs))} runs, no boundary.`;
}

/** What the over did to the match: "From 38 off 18 to 20 off 12." in a chase, the score either side of it otherwise */
export function movement(o: Over, oversPerInnings: number): string {
  const { before, after } = o;
  if (after.target === null) return `From ${before.runs}/${before.wickets} to ${after.runs}/${after.wickets}.`;
  const left = (legal: number) => oversPerInnings * 6 - legal;
  const from = `From ${after.target - before.runs} off ${left(before.legal_balls)}`;
  if (after.runs >= after.target) return `${from} to the target.`;
  const short = after.target - 1 - after.runs;
  if (inningsOver(after, oversPerInnings)) return `${from} to the end, ${short === 0 ? 'scores level' : `${plural(short, 'run')} short`}.`;
  return `${from} to ${after.target - after.runs} off ${left(after.legal_balls)}.`;
}

/** "18 runs", "9 runs, 1 wicket" */
export const overTally = (o: Over) => `${plural(o.runs, 'run')}${o.wickets > 0 ? `, ${plural(o.wickets, 'wicket')}` : ''}`;
