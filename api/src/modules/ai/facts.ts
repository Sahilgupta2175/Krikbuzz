// The fact sheet (M6, docs/12 section 4.1). Everything the AI may say about a match is computed here, in code,
// from the stored balls. The LLM only phrases these facts; it never reads raw rows and never calculates.
// Pure: no I/O. Numbers are formatted exactly as the scoreboard shows them ("8.76", "16.2").
import { formatOvers, requiredRunRate, runRate } from '../matches/scoreboard.js';

export type FactBall = {
  over_no: number;
  ball_in_over: number;
  legal: boolean;
  runs_bat: number;
  extras: number;
  extra_type: 'wide' | 'noball' | 'bye' | 'legbye' | null;
  wicket: boolean;
  dismissal: string | null;
  batter: string;
  non_striker: string;
  bowler: string;
};

export type FactsInput = {
  oversPerInnings: number;
  inningsInMatch: number;
  battingTeam: string;
  bowlingTeam: string;
  target: number | null;
  /** The innings being played, in order */
  balls: FactBall[];
  /** The first innings, when the second is being played */
  previous?: { team: string; runs: number; wickets: number; overs: string } | null;
};

export type BatterFacts = { name: string; runs: number; balls: number; fours: number; sixes: number; out: string | null };
export type BowlerFacts = { name: string; overs: string; runs: number; wickets: number; economy: string };

export type Facts = {
  balls_bowled: number;
  innings_in_match: number;
  batting_team: string;
  bowling_team: string;
  score: string;
  runs: number;
  wickets: number;
  overs: string;
  run_rate: string;
  target?: number;
  runs_needed?: number;
  /** Balls left in this innings */
  balls_remaining: number;
  required_run_rate?: string;
  fours: number;
  sixes: number;
  extras: number;
  extras_detail: { wides: number; no_balls: number; byes: number; leg_byes: number };
  top_scorer?: { name: string; runs: number; balls: number };
  batters: BatterFacts[];
  bowlers: BowlerFacts[];
  best_bowler?: { name: string; wickets: number; runs: number };
  last_over?: { over: number; runs: number; balls: string };
  last_wicket?: { batter: string; dismissal: string; bowler: string; score_at: string };
  current_batters?: string[];
  current_bowler?: string;
  previous_innings?: { team: string; score: string; overs: string };
};

const two = (n: number) => n.toFixed(2);

export function ballSymbol(b: FactBall): string {
  if (b.wicket) return 'W';
  if (b.extra_type === 'wide') return b.extras > 1 ? `wd${b.extras}` : 'wd';
  if (b.extra_type === 'noball') return b.runs_bat > 0 ? `nb${b.runs_bat}` : 'nb';
  if (b.extra_type === 'bye') return `b${b.extras}`;
  if (b.extra_type === 'legbye') return `lb${b.extras}`;
  return b.runs_bat === 0 ? '•' : String(b.runs_bat);
}

export function buildFacts(input: FactsInput): Facts {
  const { balls } = input;
  const legalBalls = balls.filter((b) => b.legal).length;
  const runs = balls.reduce((n, b) => n + b.runs_bat + b.extras, 0);
  const wickets = balls.filter((b) => b.wicket).length;

  const facts: Facts = {
    balls_bowled: legalBalls,
    innings_in_match: input.inningsInMatch,
    batting_team: input.battingTeam,
    bowling_team: input.bowlingTeam,
    score: `${runs}/${wickets}`,
    runs,
    wickets,
    overs: formatOvers(legalBalls),
    run_rate: two(runRate(runs, legalBalls)),
    balls_remaining: Math.max(0, input.oversPerInnings * 6 - legalBalls),
    fours: balls.filter((b) => b.runs_bat === 4).length,
    sixes: balls.filter((b) => b.runs_bat === 6).length,
    extras: balls.reduce((n, b) => n + b.extras, 0),
    extras_detail: {
      wides: balls.filter((b) => b.extra_type === 'wide').reduce((n, b) => n + b.extras, 0),
      no_balls: balls.filter((b) => b.extra_type === 'noball').length,
      byes: balls.filter((b) => b.extra_type === 'bye').reduce((n, b) => n + b.extras, 0),
      leg_byes: balls.filter((b) => b.extra_type === 'legbye').reduce((n, b) => n + b.extras, 0),
    },
    batters: [],
    bowlers: [],
  };

  // ---- chase ----
  if (input.target !== null) {
    facts.target = input.target;
    facts.runs_needed = Math.max(0, input.target - runs);
    const rrr = requiredRunRate(input.target, runs, legalBalls, input.oversPerInnings);
    if (rrr !== null) facts.required_run_rate = two(rrr);
  }
  if (input.previous) {
    facts.previous_innings = { team: input.previous.team, score: `${input.previous.runs}/${input.previous.wickets}`, overs: input.previous.overs };
  }

  // ---- batters (a batter faces every delivery except wides) ----
  const batters = new Map<string, BatterFacts>();
  const batter = (name: string) => {
    let s = batters.get(name);
    if (!s) batters.set(name, (s = { name, runs: 0, balls: 0, fours: 0, sixes: 0, out: null }));
    return s;
  };
  for (const b of balls) {
    const s = batter(b.batter);
    if (b.extra_type !== 'wide') s.balls += 1;
    s.runs += b.runs_bat;
    if (b.runs_bat === 4) s.fours += 1;
    if (b.runs_bat === 6) s.sixes += 1;
    if (b.wicket) s.out = b.dismissal;
  }
  const last = balls.at(-1);
  if (last) batter(last.non_striker); // at the crease, even if yet to score
  facts.batters = [...batters.values()];
  // only batters who have faced a ball: a non-striker yet to bat must not top a 0-0 tie
  const top = facts.batters.filter((b) => b.balls > 0).sort((a, b) => b.runs - a.runs || a.balls - b.balls || a.name.localeCompare(b.name))[0];
  if (top && balls.length > 0) facts.top_scorer = { name: top.name, runs: top.runs, balls: top.balls };

  // ---- bowlers (byes and leg-byes are not charged to the bowler; a run out is not his wicket) ----
  const bowlers = new Map<string, { legal: number; runs: number; wickets: number }>();
  for (const b of balls) {
    const s = bowlers.get(b.bowler) ?? { legal: 0, runs: 0, wickets: 0 };
    if (b.legal) s.legal += 1;
    if (b.extra_type !== 'bye' && b.extra_type !== 'legbye') s.runs += b.runs_bat + b.extras;
    if (b.wicket && b.dismissal !== 'run out') s.wickets += 1;
    bowlers.set(b.bowler, s);
  }
  facts.bowlers = [...bowlers].map(([name, s]) => ({ name, overs: formatOvers(s.legal), runs: s.runs, wickets: s.wickets, economy: two(runRate(s.runs, s.legal)) }));
  const best = [...facts.bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs || a.name.localeCompare(b.name))[0];
  if (best && best.wickets > 0) facts.best_bowler = { name: best.name, wickets: best.wickets, runs: best.runs };

  // ---- the last completed over ----
  const byOver = new Map<number, FactBall[]>();
  for (const b of balls) byOver.set(b.over_no, [...(byOver.get(b.over_no) ?? []), b]);
  const completed = [...byOver].filter(([, bs]) => bs.filter((x) => x.legal).length === 6).map(([o]) => o);
  if (completed.length > 0) {
    const o = Math.max(...completed);
    const bs = byOver.get(o) as FactBall[];
    facts.last_over = { over: o + 1, runs: bs.reduce((n, b) => n + b.runs_bat + b.extras, 0), balls: bs.map(ballSymbol).join(' ') };
  }

  // ---- the last wicket, and who is in ----
  let runningRuns = 0;
  let runningWickets = 0;
  for (const b of balls) {
    runningRuns += b.runs_bat + b.extras;
    if (b.wicket) {
      runningWickets += 1;
      facts.last_wicket = { batter: b.batter, dismissal: b.dismissal ?? 'out', bowler: b.bowler, score_at: `${runningRuns}/${runningWickets}` };
    }
  }
  if (last) {
    facts.current_batters = last.wicket ? [last.non_striker] : [last.batter, last.non_striker];
    facts.current_bowler = last.bowler;
  }
  return facts;
}

// ---- chips shown under an answer so a fan can see what it was built from ----
export type FactChip = { key: string; label: string; value: string };

export function factChips(f: Facts): FactChip[] {
  const chips: (FactChip | null)[] = [
    { key: 'score', label: 'Score', value: f.score },
    { key: 'overs', label: 'Overs', value: f.overs },
    { key: 'run_rate', label: 'Run rate', value: f.run_rate },
    { key: 'wickets', label: 'Wickets', value: String(f.wickets) },
    f.target !== undefined ? { key: 'target', label: 'Target', value: String(f.target) } : null,
    f.runs_needed !== undefined ? { key: 'runs_needed', label: 'Needed', value: String(f.runs_needed) } : null,
    f.required_run_rate !== undefined ? { key: 'required_run_rate', label: 'Required rate', value: f.required_run_rate } : null,
    f.top_scorer ? { key: 'top_scorer', label: 'Top scorer', value: `${f.top_scorer.name} ${f.top_scorer.runs}` } : null,
    f.best_bowler ? { key: 'best_bowler', label: 'Best bowler', value: `${f.best_bowler.name} ${f.best_bowler.wickets}/${f.best_bowler.runs}` } : null,
    f.last_over ? { key: 'last_over', label: 'Last over', value: `${f.last_over.runs} runs` } : null,
    f.last_wicket ? { key: 'last_wicket', label: 'Last wicket', value: f.last_wicket.batter } : null,
    { key: 'fours', label: 'Fours', value: String(f.fours) },
    { key: 'sixes', label: 'Sixes', value: String(f.sixes) },
    { key: 'extras', label: 'Extras', value: String(f.extras) },
  ];
  return chips.filter((c): c is FactChip => c !== null);
}

const appears = (token: string, text: string) =>
  /^\d+(\.\d+)?$/.test(token) ? new RegExp(`(?<![\\d.])${token.replace('.', '\\.')}(?!\\d|\\.\\d)`).test(text) : text.toLowerCase().includes(token.toLowerCase());

// A small number ("1", "4") appears inside many other numbers and sentences, so a chip that is only a bare
// number must also have its topic mentioned before it counts as used.
const CUE: Record<string, RegExp> = {
  wickets: /wicket|down|lost/i,
  fours: /four|boundar/i,
  sixes: /six/i,
  extras: /extra|wide|no.?ball|bye/i,
  runs_needed: /need|require|target|to win/i,
};

/** The facts an answer actually used: a chip counts when everything in its value appears in the answer */
export function chipsIn(answer: string, chips: FactChip[]): FactChip[] {
  return chips.filter((c) => {
    if (!c.value.split(/\s+/).every((tok) => appears(tok, answer))) return false;
    const cue = CUE[c.key];
    return !cue || cue.test(answer);
  });
}

export const usedChips = (answer: string, f: Facts): FactChip[] => chipsIn(answer, factChips(f));
