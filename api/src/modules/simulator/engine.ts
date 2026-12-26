// The simulator engine: a pure, seeded state machine (docs/13 section 5).
//   nextDelivery(state) -> { delivery, after, inningsEnded, matchEnded, result }
// No I/O and no clock. The same state always produces the same delivery, and the whole state is
// plain JSON, so it is saved with every ball and a restart continues exactly where it stopped.
import { plural } from '../../lib/words.js';
import { nextRandom } from './rng.js';
import { BOWLER_SLOTS, DEMO_PAIRINGS, FRANCHISES } from './squads.js';

export type ExtraType = 'wide' | 'noball' | 'bye' | 'legbye';
export type Dismissal = 'bowled' | 'caught' | 'lbw' | 'run out' | 'stumped';

export type Delivery = {
  innings: number;
  over_no: number;
  ball_in_over: number;
  legal: boolean;
  runs_bat: number;
  extras: number;
  extra_type: ExtraType | null;
  wicket: boolean;
  dismissal: Dismissal | null;
  batter: string;
  non_striker: string;
  bowler: string;
};

export type SimState = {
  rng: number;
  oversPerInnings: number;
  isDemo: boolean;
  matchNumber: number;
  /** Global innings number. It only ever increases, so (innings, over) stays unique forever. */
  innings: number;
  inningsInMatch: 1 | 2;
  /** Franchise index of the side that bats first in this match, and of the other side */
  firstBatting: number;
  secondBatting: number;
  batting: number;
  bowling: number;
  firstInningsRuns: number | null;
  target: number | null;
  runs: number;
  wickets: number;
  legalBalls: number;
  overNo: number;
  legalInOver: number;
  striker: number;
  nonStriker: number;
  nextBatter: number;
  /** Order in which the five bowlers take turns, one over each */
  bowlerOrder: number[];
};

export type Step = {
  delivery: Delivery;
  /** State to continue from. Already rolled into the next innings or match when this one ended. */
  after: SimState;
  inningsEnded: boolean;
  matchEnded: boolean;
  result: string | null;
};

type Draw = () => number;
const makeDraw = (state: { rng: number }): Draw => () => {
  const [v, next] = nextRandom(state.rng);
  state.rng = next;
  return v;
};

function pick<T>(items: readonly (readonly [T, number])[], draw: Draw): T {
  const total = items.reduce((sum, [, w]) => sum + w, 0);
  let r = draw() * total;
  for (const [item, weight] of items) {
    r -= weight;
    if (r < 0) return item;
  }
  return (items[items.length - 1] as readonly [T, number])[0];
}

function shuffle<T>(items: readonly T[], draw: Draw): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(draw() * (i + 1));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

const teamName = (i: number) => (FRANCHISES[i] as (typeof FRANCHISES)[number]).name;
const playerName = (team: number, slot: number) => ((FRANCHISES[team] as (typeof FRANCHISES)[number]).players[slot] as string);

// ---------------------------------------------------------------------------------------------
// Starting matches and innings
// ---------------------------------------------------------------------------------------------

function startInnings(
  s: SimState,
  p: { innings: number; inningsInMatch: 1 | 2; batting: number; bowling: number; target: number | null; firstInningsRuns: number | null },
): SimState {
  const next: SimState = { ...s, ...p, runs: 0, wickets: 0, legalBalls: 0, overNo: 0, legalInOver: 0, striker: 0, nonStriker: 1, nextBatter: 2, bowlerOrder: [] };
  // Five bowlers in a random round-robin order: nobody bowls two overs in a row and each bowls exactly 4 of 20
  next.bowlerOrder = shuffle([0, 1, 2, 3, 4], makeDraw(next));
  return next;
}

export function newMatchState(o: {
  seed: number;
  innings: number;
  matchNumber: number;
  teams: readonly [number, number];
  oversPerInnings: number;
  isDemo: boolean;
}): SimState {
  const base = { rng: o.seed | 0 } as SimState;
  const draw = makeDraw(base);
  const [x, y] = o.teams;
  const [first, second] = draw() < 0.5 ? [x, y] : [y, x]; // the toss
  const s: SimState = {
    ...base,
    oversPerInnings: o.oversPerInnings,
    isDemo: o.isDemo,
    matchNumber: o.matchNumber,
    innings: o.innings,
    inningsInMatch: 1,
    firstBatting: first,
    secondBatting: second,
    batting: first,
    bowling: second,
    firstInningsRuns: null,
    target: null,
    runs: 0, wickets: 0, legalBalls: 0, overNo: 0, legalInOver: 0, striker: 0, nonStriker: 1, nextBatter: 2, bowlerOrder: [],
  };
  return startInnings(s, { innings: o.innings, inningsInMatch: 1, batting: first, bowling: second, target: null, firstInningsRuns: null });
}

export function inningsInfo(s: SimState) {
  return { number: s.innings, batting_team: teamName(s.batting), bowling_team: teamName(s.bowling), target: s.target };
}

export const matchTeams = (s: SimState) => ({ team_a: teamName(s.firstBatting), team_b: teamName(s.secondBatting) });

// ---------------------------------------------------------------------------------------------
// One delivery
// ---------------------------------------------------------------------------------------------

type LegalOutcome = 'dot' | '1' | '2' | '3' | '4' | '6' | 'wicket' | 'bye' | 'legbye';

// Base weights in percent (docs/13 section 5.3), scaled by phase of the innings and chase pressure
function outcomeWeights(s: SimState): [LegalOutcome, number][] {
  const powerplay = s.overNo < 6;
  const death = s.overNo >= s.oversPerInnings - 4;
  const ballsLeft = s.oversPerInnings * 6 - s.legalBalls;
  const pressure = s.target !== null && ballsLeft > 0 && ((s.target - s.runs) * 6) / ballsLeft > 10;
  const phase = (deathMul: number, ppMul: number, pressureMul = 1) =>
    (death ? deathMul : 1) * (powerplay ? ppMul : 1) * (pressure ? pressureMul : 1);
  return [
    ['dot', 34 * phase(0.8, 0.95)],
    ['1', 33],
    ['2', 8],
    ['3', 1],
    ['4', 12 * phase(1.35, 1.2, 1.2)],
    ['6', 5 * phase(1.6, 1.1, 1.2)],
    ['wicket', 4.5 * phase(1.25, 1, 1.2)],
    ['bye', 1],
    ['legbye', 1.5],
  ];
}

const RUN_ONLY: readonly (readonly [number, number])[] = [[0, 34], [1, 33], [2, 8], [3, 1], [4, 12], [6, 5]];
const DISMISSALS: readonly (readonly [Dismissal, number])[] = [['caught', 55], ['bowled', 20], ['lbw', 15], ['run out', 6], ['stumped', 4]];
const BYE_RUNS: readonly (readonly [number, number])[] = [[1, 60], [2, 25], [4, 15]];
const RUN_OUT_RUNS: readonly (readonly [number, number])[] = [[0, 60], [1, 30], [2, 10]];

export function resultText(o: { chasingTeam: string; firstTeam: string; target: number; runs: number; wickets: number }): string {
  if (o.runs >= o.target) return `${o.chasingTeam} won by ${plural(10 - o.wickets, 'wicket')}`;
  if (o.runs === o.target - 1) return 'Match tied';
  return `${o.firstTeam} won by ${plural(o.target - 1 - o.runs, 'run')}`;
}

export function nextDelivery(prev: SimState): Step {
  const s: SimState = { ...prev, bowlerOrder: [...prev.bowlerOrder] };
  const draw = makeDraw(s);

  const bowlerSlot = BOWLER_SLOTS[s.bowlerOrder[s.overNo % 5] as number] as number;
  const base = {
    innings: s.innings,
    over_no: s.overNo,
    ball_in_over: s.legalInOver + 1,
    batter: playerName(s.batting, s.striker),
    non_striker: playerName(s.batting, s.nonStriker),
    bowler: playerName(s.bowling, bowlerSlot),
  };

  let d: Delivery;
  let runsRun: number; // runs the batters physically ran, which decides the strike change

  const kind = draw();
  if (kind < 0.035) {
    const extras = draw() < 0.1 ? 5 : 1; // 1 wide, or a wide that also ran 4
    d = { ...base, legal: false, runs_bat: 0, extras, extra_type: 'wide', wicket: false, dismissal: null };
    runsRun = extras - 1;
  } else if (kind < 0.045) {
    const runs = pick(RUN_ONLY, draw);
    d = { ...base, legal: false, runs_bat: runs, extras: 1, extra_type: 'noball', wicket: false, dismissal: null };
    runsRun = runs;
  } else {
    const outcome = pick(outcomeWeights(s), draw);
    const none = { extra_type: null, extras: 0, wicket: false, dismissal: null } as const;
    if (outcome === 'wicket') {
      const dismissal = pick(DISMISSALS, draw);
      const runs = dismissal === 'run out' ? pick(RUN_OUT_RUNS, draw) : 0;
      // Once the winning run is completed the match is over, so nobody can be run out after it
      const won = s.target !== null && s.runs + runs >= s.target;
      d = { ...base, ...none, legal: true, runs_bat: runs, wicket: !won, dismissal: won ? null : dismissal };
      runsRun = runs;
    } else if (outcome === 'bye' || outcome === 'legbye') {
      const extras = pick(BYE_RUNS, draw);
      d = { ...base, legal: true, runs_bat: 0, extras, extra_type: outcome, wicket: false, dismissal: null };
      runsRun = extras;
    } else {
      const runs = outcome === 'dot' ? 0 : Number(outcome);
      d = { ...base, legal: true, runs_bat: runs, ...none };
      runsRun = runs;
    }
  }

  // ---- apply the delivery to the state ----
  s.runs += d.runs_bat + d.extras;
  if (d.wicket) {
    s.wickets += 1;
    if (s.wickets < 10) s.striker = s.nextBatter++; // the new batter takes the dismissed striker's end
  }
  if (d.legal) {
    s.legalBalls += 1;
    s.legalInOver += 1;
  }
  if (runsRun % 2 === 1) [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
  if (d.legal && s.legalInOver === 6) {
    s.overNo += 1;
    s.legalInOver = 0;
    [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
  }

  // ---- did the innings or the match end? ----
  const chaseWon = s.target !== null && s.runs >= s.target;
  const inningsEnded = s.wickets >= 10 || s.legalBalls >= s.oversPerInnings * 6 || chaseWon;
  if (!inningsEnded) return { delivery: d, after: s, inningsEnded: false, matchEnded: false, result: null };

  if (s.inningsInMatch === 1) {
    const after = startInnings(s, {
      innings: s.innings + 1, inningsInMatch: 2, batting: s.bowling, bowling: s.batting, target: s.runs + 1, firstInningsRuns: s.runs,
    });
    return { delivery: d, after, inningsEnded: true, matchEnded: false, result: null };
  }

  const result = resultText({
    chasingTeam: teamName(s.batting), firstTeam: teamName(s.firstBatting), target: s.target as number, runs: s.runs, wickets: s.wickets,
  });
  if (!s.isDemo) return { delivery: d, after: s, inningsEnded: true, matchEnded: true, result };

  // The demo never stops: the next fixture starts at once, with the innings number still counting up
  const [x, y] = DEMO_PAIRINGS[s.matchNumber % DEMO_PAIRINGS.length] as readonly [number, number];
  const after = newMatchState({
    seed: s.rng, innings: s.innings + 1, matchNumber: s.matchNumber + 1, teams: [x, y], oversPerInnings: s.oversPerInnings, isDemo: true,
  });
  return { delivery: d, after, inningsEnded: true, matchEnded: true, result };
}
