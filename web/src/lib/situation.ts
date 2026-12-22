// The sentence that tells a fan where the match stands, used by the green strip, the matches page, the browser tab
// and "Copy score", so all of them always say the same thing.
import type { Score } from '../types/api';
import type { Over } from './innings';
import { inningsOver } from './innings';
import { plural, shortTeam } from './words';

export type Part = { text: string; strong?: true };
const strong = (text: string | number): Part => ({ text: String(text), strong: true });
const plain = (text: string): Part => ({ text });

export type Situation = {
  score: Score | null;
  batting: string;
  bowling: string;
  oversPerInnings: number;
  /** The official result, once there is one */
  result?: string | null;
  /** The last completed over of this innings */
  lastOver?: Over;
};

export function situation(s: Situation): Part[] {
  const team = shortTeam(s.batting);
  if (s.result) return [strong(s.result), plain('.')];
  if (!s.score) return [plain('Waiting for the first ball.')];

  const { runs, wickets, target, legal_balls, overs } = s.score;
  if (target !== null) {
    const need = target - runs;
    if (need <= 0) return [plain(`${team} have reached the target of `), strong(target), plain('.')];
    if (inningsOver(s.score, s.oversPerInnings)) return [plain(`${team} finish on `), strong(`${runs}/${wickets}`), plain(`, chasing ${target}.`)];
    const left = s.oversPerInnings * 6 - legal_balls;
    return [plain(`${team} need `), strong(need), plain(' from '), strong(plural(left, 'ball')), plain('.')];
  }
  if (inningsOver(s.score, s.oversPerInnings)) return [plain(`${shortTeam(s.bowling)} need `), strong(runs + 1), plain(' to win.')];
  if (s.lastOver) {
    const { runs: added, wickets: lost } = s.lastOver;
    const out: Part[] = [plain(`${team} added `), strong(added)];
    if (lost > 0) out.push(plain(' and lost '), strong(plural(lost, 'wicket')));
    return [...out, plain(' in the last over.')];
  }
  return [plain(`${team} are `), strong(`${runs}/${wickets}`), plain(' after '), strong(legal_balls < 6 ? plural(legal_balls, 'ball') : plural(Number(overs), 'over')), plain('.')];
}

export const asText = (parts: Part[]) => parts.map((p) => p.text).join('');

/** One sentence anyone can paste into a group chat */
export function copyText(s: Situation, first: { batting_team: string; runs: number; wickets: number } | undefined, link: string): string {
  const against = first ? `${first.batting_team} ${first.runs}/${first.wickets}` : s.bowling;
  const now = s.score ? `${s.batting} ${s.score.runs}/${s.score.wickets} (${plural(Number(s.score.overs), 'over')}) vs ${against}` : `${s.batting} vs ${s.bowling}`;
  return `${now}. ${asText(situation(s))} ${link}`;
}
