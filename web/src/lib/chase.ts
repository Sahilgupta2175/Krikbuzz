// What the score panel says under the score. Rates, target and result are the server's; only the marker
// "where the other side was at this stage" is read from the stored balls.
import type { Ball } from '../types/api';
import { cardOf, inningsOver, runsAfter } from './innings';
import type { Situation } from './situation';
import { overTally } from './story';
import { plural, shortTeam } from './words';

export type First = { batting_team: string; runs: number; wickets: number };

/** The situation in a few words. The team is not named: its name stands right above. */
export function equation(s: Situation): string {
  if (s.result) return s.result;
  if (!s.score || s.score.legal_balls + s.score.runs === 0) return 'Waiting for the first ball';
  const { runs, target, legal_balls } = s.score;
  if (inningsOver(s.score, s.oversPerInnings)) {
    if (target === null) return `${shortTeam(s.bowling)} need ${runs + 1} to win`;
    return runs >= target ? 'Target reached' : `${plural(target - 1 - runs, 'run')} short`;
  }
  if (target !== null) return `Need ${target - runs} from ${plural(s.oversPerInnings * 6 - legal_balls, 'ball')}`;
  if (s.lastOver) return `Last over: ${overTally(s.lastOver)}`;
  return legal_balls < 6 ? `${plural(legal_balls, 'ball')} bowled` : `${shortTeam(s.bowling)} bat next`;
}

/** Who was just out, until the next ball. `innings`: that innings from its first ball. */
export function outWords(innings: Ball[], oversPerInnings: number): string | null {
  const last = innings.at(-1);
  if (!last?.wicket || inningsOver(last.score, oversPerInnings)) return null;
  const b = cardOf(innings).batters.find((x) => x.name === last.batter);
  return b ? `Out: ${b.name}, ${b.runs} from ${plural(b.balls, 'ball')}` : null;
}

/** The bar: how much is done, and where the other side was. Shares run from 0 to 1. */
export function progress(s: Situation, theirs: number | null): { share: number; marker: number | null; label: string } {
  const all = s.oversPerInnings * 6;
  if (!s.score) return { share: 0, marker: null, label: 'Not started' };
  const { runs, target, legal_balls, overs } = s.score;
  if (target === null) return { share: legal_balls / all, marker: null, label: `${overs} of ${s.oversPerInnings} overs bowled` };
  return { share: Math.min(1, runs / target), marker: theirs === null ? null : Math.min(1, theirs / target), label: `${runs} of the ${target} needed` };
}

/** The runs the first innings had at this stage. null: it is not here from its first ball, so nothing is claimed. */
export const atThisStage = (first: Ball[] | null, legal: number) => (first === null || first.length === 0 ? null : runsAfter(first, legal));

export function verdict(mine: number, theirs: number, other: string): string {
  const d = mine - theirs;
  return d === 0 ? `Level with ${other}` : `${plural(Math.abs(d), 'run')} ${d > 0 ? 'ahead of' : 'behind'} ${other}`;
}

/** One or two short lines under the bar */
export function paceLines(s: Situation, first: First | undefined, theirs: number | null): string[] {
  if (!s.score) return [];
  const { score } = s;
  const made = first && `${shortTeam(first.batting_team)} made ${first.runs}/${first.wickets}.`;
  if (inningsOver(score, s.oversPerInnings) || score.legal_balls === 0) return made ? [made] : [];
  const rate = `Scoring at ${score.run_rate.toFixed(2)} an over`;
  if (!first) return [`${rate}. ${shortTeam(s.bowling)} bat next.`];
  const lead = theirs === null ? made : `${verdict(score.runs, theirs, shortTeam(first.batting_team))} at this stage`;
  return [lead as string, score.required_run_rate === null ? rate : `${rate}, need ${score.required_run_rate.toFixed(2)}`];
}
