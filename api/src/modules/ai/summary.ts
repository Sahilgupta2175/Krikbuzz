// Innings summary (G2, docs/12 section 7). Code works out the facts and picks the 3 highlights in a fixed order;
// the LLM may only phrase them. Pure: no I/O.
import { z } from 'zod';
import { buildFacts, type FactBall, type FactsInput } from './facts.js';

export type SummaryFacts = {
  batting_team: string;
  bowling_team: string;
  score: string;
  overs: string;
  run_rate: string;
  target?: number;
  result?: string;
  top_scorer?: { name: string; runs: number; balls: number };
  best_bowler?: { name: string; wickets: number; runs: number };
  biggest_over?: { over: number; runs: number };
  fours: number;
  sixes: number;
  extras: number;
  turning_point?: { batter: string; dismissal: string; bowler: string; over: number; score_at: string };
};

export type InningsSummary = { text: string; highlights: [string, string, string]; source: 'llm' | 'template' };

const WINDOW = 18; // three overs of legal balls either side of a wicket
const MIN_AFTER = 6; // a wicket in the last over has no "after" to compare

const runsOf = (b: FactBall) => b.runs_bat + b.extras;

function biggestOver(balls: FactBall[]): SummaryFacts['biggest_over'] {
  const byOver = new Map<number, number>();
  for (const b of balls) byOver.set(b.over_no, (byOver.get(b.over_no) ?? 0) + runsOf(b));
  let best: [number, number] | null = null;
  for (const [over, runs] of [...byOver].sort((a, b) => a[0] - b[0])) if (runs > 0 && (best === null || runs > best[1])) best = [over, runs];
  return best ? { over: best[0] + 1, runs: best[1] } : undefined;
}

/**
 * The wicket after which scoring slowed the most: runs per ball in the 18 legal balls before it, minus runs per
 * ball in the 18 after. With no wicket that left enough balls to compare, the last wicket stands in.
 */
function turningPoint(balls: FactBall[]): SummaryFacts['turning_point'] {
  const cumRuns: number[] = [];
  const cumLegal: number[] = [];
  let r = 0;
  let l = 0;
  for (const b of balls) {
    r += runsOf(b);
    if (b.legal) l += 1;
    cumRuns.push(r);
    cumLegal.push(l);
  }
  const at = (i: number): NonNullable<SummaryFacts['turning_point']> => {
    const b = balls[i] as FactBall;
    const wickets = balls.slice(0, i + 1).filter((x) => x.wicket).length;
    return { batter: b.batter, dismissal: b.dismissal ?? 'out', bowler: b.bowler, over: b.over_no + 1, score_at: `${cumRuns[i]}/${wickets}` };
  };

  let best: { i: number; drop: number } | null = null;
  let last = -1;
  balls.forEach((b, i) => {
    if (!b.wicket) return;
    last = i;
    const L = cumLegal[i] as number;
    const beforeStart = cumLegal.findLastIndex((c) => c <= L - WINDOW); // -1 when the innings was younger than the window
    const beforeBalls = L - (beforeStart >= 0 ? (cumLegal[beforeStart] as number) : 0);
    const beforeRuns = (cumRuns[i] as number) - (beforeStart >= 0 ? (cumRuns[beforeStart] as number) : 0);
    const afterEnd = cumLegal.findLastIndex((c) => c <= L + WINDOW);
    const afterBalls = (cumLegal[afterEnd] as number) - L;
    if (beforeBalls === 0 || afterBalls < MIN_AFTER) return;
    const afterRuns = (cumRuns[afterEnd] as number) - (cumRuns[i] as number);
    const drop = beforeRuns / beforeBalls - afterRuns / afterBalls;
    if (drop > 0 && (best === null || drop > best.drop)) best = { i, drop }; // ties keep the earlier wicket
  });
  const chosen = best ? (best as { i: number }).i : last;
  return chosen >= 0 ? at(chosen) : undefined;
}

export function buildSummaryFacts(input: FactsInput, result: string | null): SummaryFacts {
  const f = buildFacts(input);
  const out: SummaryFacts = {
    batting_team: f.batting_team, bowling_team: f.bowling_team, score: f.score, overs: f.overs, run_rate: f.run_rate,
    fours: f.fours, sixes: f.sixes, extras: f.extras,
  };
  if (input.target !== null) out.target = input.target;
  if (result) out.result = result;
  if (f.top_scorer) out.top_scorer = f.top_scorer;
  if (f.best_bowler) out.best_bowler = f.best_bowler;
  const over = biggestOver(input.balls);
  if (over) out.biggest_over = over;
  const turn = turningPoint(input.balls);
  if (turn) out.turning_point = turn;
  return out;
}

/** The three highlights, always in this order of preference. Boundaries and run rate always exist, so there are always three. */
export function pickHighlights(f: SummaryFacts): [string, string, string] {
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const candidates: (string | null)[] = [
    f.top_scorer ? `${f.top_scorer.name} top scored with ${f.top_scorer.runs} off ${plural(f.top_scorer.balls, 'ball')}` : null,
    f.best_bowler ? `${f.best_bowler.name} took ${f.best_bowler.wickets} for ${f.best_bowler.runs}` : null,
    f.turning_point ? `The turning point: ${f.turning_point.batter} was ${f.turning_point.dismissal} in over ${f.turning_point.over}, making it ${f.turning_point.score_at}` : null,
    f.biggest_over ? `Over ${f.biggest_over.over} was the biggest, going for ${f.biggest_over.runs} runs` : null,
    `${plural(f.fours, 'four')} and ${f.sixes === 1 ? '1 six' : `${f.sixes} sixes`} in the innings`,
    `Scored at ${f.run_rate} an over`,
  ];
  const picked = candidates.filter((c): c is string => c !== null).slice(0, 3);
  return picked as [string, string, string];
}

export function templateSummary(f: SummaryFacts): InningsSummary {
  const chase = f.target !== undefined ? `, chasing ${f.target}` : '';
  const result = f.result ? ` ${f.result}.` : '';
  return { text: `${f.batting_team} made ${f.score} in ${f.overs} overs${chase}.${result}`, highlights: pickHighlights(f), source: 'template' };
}

// ---- the LLM's part ----
export const SUMMARY_SYSTEM = `You write a short recap of one cricket innings.
Return JSON {"text": one sentence summary, "highlights": [three short strings]} using ONLY the FACTS.
Rewrite the three given HIGHLIGHTS in your own words, keeping what each says.
Copy numbers exactly, written as digits. No other information, no predictions.`;

const Reply = z.object({
  text: z.string().trim().min(1).max(240),
  highlights: z.array(z.string().trim().min(1).max(140)).length(3),
});

/** Parses the model's JSON. null if it is not the exact shape asked for. */
export function parseSummaryReply(reply: string): { text: string; highlights: [string, string, string] } | null {
  let raw: unknown;
  try {
    raw = JSON.parse(reply);
  } catch {
    return null;
  }
  const parsed = Reply.safeParse(raw);
  return parsed.success ? { text: parsed.data.text, highlights: parsed.data.highlights as [string, string, string] } : null;
}
