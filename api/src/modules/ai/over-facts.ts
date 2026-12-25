// "Ask about this over": the same rule as the match fact sheet (facts.ts). Every figure is computed here from the
// stored balls, the LLM only phrases it, and a template answers when there is no LLM. Pure: no I/O.
import { isOutOfScope } from './answer-from-facts.js';
import { ballSymbol, chipsIn, type FactBall, type FactChip } from './facts.js';
import { mentions, normalise, onlyKnownWords } from './question-words.js';

export type OverFactsInput = {
  /** 0-based, like the ball labels */
  over: number;
  inningsInMatch: number;
  battingTeam: string;
  target: number | null;
  /** The innings from its first ball up to and including this over */
  balls: FactBall[];
};

export type OverFacts = {
  about: string;
  over: number;
  batting_team: string;
  bowler: string;
  balls: string;
  runs: number;
  wickets: number;
  fours: number;
  sixes: number;
  dot_balls: number;
  extras: number;
  batters: { name: string; runs: number; balls: number }[];
  dismissals: { batter: string; how: string }[];
  score_before: string;
  score_after: string;
  target?: number;
  needed_before?: number;
  needed_after?: number;
};

const runsOf = (b: FactBall) => b.runs_bat + b.extras;
const total = (balls: FactBall[]) => ({ runs: balls.reduce((n, b) => n + runsOf(b), 0), wickets: balls.filter((b) => b.wicket).length });

/** null if the over has not been bowled (or is no longer kept) */
export function buildOverFacts(input: OverFactsInput): OverFacts | null {
  const inOver = input.balls.filter((b) => b.over_no === input.over);
  const first = inOver[0];
  if (!first) return null;
  const before = total(input.balls.filter((b) => b.over_no < input.over));
  const { runs, wickets } = total(inOver);

  const batters = new Map<string, { name: string; runs: number; balls: number }>();
  for (const b of inOver) {
    const s = batters.get(b.batter) ?? { name: b.batter, runs: 0, balls: 0 };
    s.runs += b.runs_bat;
    if (b.extra_type !== 'wide') s.balls += 1;
    batters.set(b.batter, s);
  }

  const facts: OverFacts = {
    about: `over ${input.over + 1} of innings ${input.inningsInMatch}, and nothing else`,
    over: input.over + 1,
    batting_team: input.battingTeam,
    bowler: first.bowler,
    balls: inOver.map(ballSymbol).join(' '),
    runs,
    wickets,
    fours: inOver.filter((b) => b.runs_bat === 4).length,
    sixes: inOver.filter((b) => b.runs_bat === 6).length,
    dot_balls: inOver.filter((b) => runsOf(b) === 0).length,
    extras: inOver.reduce((n, b) => n + b.extras, 0),
    batters: [...batters.values()],
    dismissals: inOver.filter((b) => b.wicket).map((b) => ({ batter: b.batter, how: b.dismissal ?? 'out' })),
    score_before: `${before.runs}/${before.wickets}`,
    score_after: `${before.runs + runs}/${before.wickets + wickets}`,
  };
  if (input.target !== null) {
    facts.target = input.target;
    facts.needed_before = Math.max(0, input.target - before.runs);
    facts.needed_after = Math.max(0, input.target - before.runs - runs);
  }
  return facts;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (parts: string[]) => (parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : (parts[0] ?? ''));

// Understood here but not for the whole match, where "this over" is not on the fact sheet
const PHRASES = /\b(overs?|ball|dots?|went|changed?|describe|summari[sz]e|equation)\b/g;

/** The answer with no LLM. null means "this over's balls cannot answer that". */
export function answerAboutOver(question: string, f: OverFacts): string | null {
  if (isOutOfScope(question)) return null;
  const q = normalise(question);
  const another = /\bover (\d+)\b/.exec(q);
  if ((another && Number(another[1]) !== f.over) || /\d\s*overs\b/.test(q)) return null;
  if (!onlyKnownWords(q, { players: [...f.batters.map((b) => b.name), f.bowler], teams: [f.batting_team] }, PHRASES)) return null;
  const batters = (these: OverFacts['batters']) => `In over ${f.over}, ${list(these.map((b) => `${b.name} made ${b.runs} off ${plural(b.balls, 'ball')}`))}.`;
  if (/wicket|\bout\b|dismiss|fell|fall/.test(q)) {
    return f.wickets === 0 ? `No wicket fell in over ${f.over}.` : `${list(f.dismissals.map((d) => `${d.batter} was out (${d.how})`))} in over ${f.over}.`;
  }
  const named = f.batters.filter((b) => mentions(q, b.name));
  if (named.length > 0 && !/bowl/.test(q)) return /four|six|boundar|extra|\bdots?\b/.test(q) ? null : batters(named);
  if (/\b(four|fours|six|sixes|boundar\w*)\b/.test(q)) return `Over ${f.over} had ${plural(f.fours, 'four')} and ${plural(f.sixes, 'six', 'sixes')}.`;
  if (/extra|\bwides?\b|no.?ball|\bbyes?\b/.test(q)) return `Over ${f.over} had ${plural(f.extras, 'extra')}.`;
  if (/\bdots?\b/.test(q)) return `Over ${f.over} had ${plural(f.dot_balls, 'dot ball')}.`;
  if (/bowler|who.*bowl|bowled (it|this|that)/.test(q)) return `${f.bowler} bowled over ${f.over}.`;
  if (/who.*(scor|hit|bat|faced)|batters?\b|batsm/.test(q)) return batters(f.batters);
  if (/need|target|chase|equation/.test(q)) {
    return f.target === undefined ? 'There was no target: this was the first innings.' : `${f.batting_team} needed ${f.needed_before} before over ${f.over} and ${f.needed_after} after it, chasing ${f.target}.`;
  }
  if (/happen|\bruns?\b|score|went for|describe|tell me|summar|(this|that|the) over|how (was|did)/.test(q)) {
    return `Over ${f.over} went for ${plural(f.runs, 'run')}: ${f.balls}. ${f.batting_team} moved from ${f.score_before} to ${f.score_after}.`;
  }
  return null;
}

export const usedOverChips = (answer: string, f: OverFacts): FactChip[] =>
  chipsIn(answer, [
    { key: 'over', label: 'Over', value: String(f.over) },
    { key: 'balls', label: 'Balls', value: f.balls },
    { key: 'bowler', label: 'Bowler', value: f.bowler },
    { key: 'score_before', label: 'Before', value: f.score_before },
    { key: 'score_after', label: 'After', value: f.score_after },
    { key: 'wickets', label: 'Wickets', value: String(f.wickets) },
    { key: 'fours', label: 'Fours', value: String(f.fours) },
    { key: 'sixes', label: 'Sixes', value: String(f.sixes) },
    { key: 'extras', label: 'Extras', value: String(f.extras) },
  ]);
