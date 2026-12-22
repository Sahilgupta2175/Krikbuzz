// The scorer's arithmetic: overs, batting and bowling figures, built only from the recorded balls.
// The current score, target and rates always come from the server; this explains how they came about.
// Rules match api/src/modules/ai/facts.ts, so the scorecard and "Ask the match" can never disagree.
import type { Ball, Score } from '../types/api';

export type Over = {
  innings: number;
  /** 0-based, like the ball labels */
  over: number;
  /** In the order they were bowled. More than six when there are wides or no-balls. */
  balls: Ball[];
  runs: number;
  wickets: number;
  /** Six legal balls, or the innings ended in this over */
  complete: boolean;
  before: { runs: number; wickets: number; legal_balls: number };
  after: Score;
};

const runsOf = (b: Ball) => b.runs_bat + b.extras;

export const inningsOver = (s: Score, oversPerInnings: number) =>
  s.wickets >= 10 || s.legal_balls >= oversPerInnings * 6 || (s.target !== null && s.runs >= s.target);

/** Innings that are here from their very first ball. One that is cut off at the start cannot be added up, so it is left out. */
export function wholeInnings(balls: Ball[]): number[] {
  const out: number[] = [];
  balls.forEach((b, i) => {
    if (balls[i - 1]?.innings === b.innings) return;
    const fresh = b.score.runs === runsOf(b) && b.score.wickets === Number(b.wicket) && b.score.legal_balls === Number(b.legal);
    if (fresh) out.push(b.innings);
  });
  return out;
}

export function oversOf(balls: Ball[], innings: number, oversPerInnings: number): Over[] {
  const overs: Over[] = [];
  for (const b of balls) {
    if (b.innings !== innings) continue;
    let o = overs.at(-1);
    if (o?.over !== b.over) {
      const before = { runs: b.score.runs - runsOf(b), wickets: b.score.wickets - Number(b.wicket), legal_balls: b.score.legal_balls - Number(b.legal) };
      o = { innings, over: b.over, balls: [], runs: 0, wickets: 0, complete: false, before, after: b.score };
      overs.push(o);
    }
    o.balls.push(b);
    o.runs += runsOf(b);
    o.wickets += Number(b.wicket);
    o.after = b.score;
    o.complete = o.balls.filter((x) => x.legal).length === 6 || inningsOver(b.score, oversPerInnings);
  }
  return overs;
}

export type Batter = { name: string; runs: number; balls: number; fours: number; sixes: number; out: string | null };
export type Bowler = { name: string; legal: number; maidens: number; runs: number; wickets: number };
export type Fall = { wicket: number; runs: number; overs: string; batter: string };
export type Stand = { wicket: number; runs: number; balls: number; names: string[]; unbroken: boolean };
export type Card = {
  batters: Batter[];
  bowlers: Bowler[];
  falls: Fall[];
  stands: Stand[];
  extras: { total: number; wides: number; noballs: number; byes: number; legbyes: number };
};

function howOut(b: Ball): string {
  switch (b.dismissal) {
    case 'run out':
      return 'run out';
    case 'caught':
      return `caught, b ${b.bowler}`;
    case 'stumped':
      return `stumped, b ${b.bowler}`;
    case 'lbw':
      return `lbw b ${b.bowler}`;
    default:
      return `b ${b.bowler}`;
  }
}

export function cardOf(balls: Ball[]): Card {
  const batters = new Map<string, Batter>();
  const bowlers = new Map<string, Bowler>();
  const falls: Fall[] = [];
  const stands: Stand[] = [];
  const extras = { total: 0, wides: 0, noballs: 0, byes: 0, legbyes: 0 };
  const batter = (name: string) => {
    let s = batters.get(name);
    if (!s) batters.set(name, (s = { name, runs: 0, balls: 0, fours: 0, sixes: 0, out: null }));
    return s;
  };
  let maiden = { over: -1, legal: 0, runs: 0 };

  for (const b of balls) {
    const s = batter(b.batter);
    batter(b.non_striker); // at the crease, even if yet to face
    if (b.extra_type !== 'wide') s.balls += 1;
    s.runs += b.runs_bat;
    if (b.runs_bat === 4) s.fours += 1;
    if (b.runs_bat === 6) s.sixes += 1;

    // Byes and leg byes are not charged to the bowler, and a run out is not his wicket
    let w = bowlers.get(b.bowler);
    if (!w) bowlers.set(b.bowler, (w = { name: b.bowler, legal: 0, maidens: 0, runs: 0, wickets: 0 }));
    const charged = b.extra_type === 'bye' || b.extra_type === 'legbye' ? 0 : runsOf(b);
    w.legal += Number(b.legal);
    w.runs += charged;
    if (maiden.over !== b.over) maiden = { over: b.over, legal: 0, runs: 0 };
    maiden.legal += Number(b.legal);
    maiden.runs += charged;
    if (maiden.legal === 6 && maiden.runs === 0) w.maidens += 1;

    extras.total += b.extras;
    if (b.extra_type === 'wide') extras.wides += b.extras;
    if (b.extra_type === 'noball') extras.noballs += b.extras;
    if (b.extra_type === 'bye') extras.byes += b.extras;
    if (b.extra_type === 'legbye') extras.legbyes += b.extras;

    let stand = stands.at(-1);
    if (!stand?.unbroken) stands.push((stand = { wicket: stands.length + 1, runs: 0, balls: 0, names: [b.batter, b.non_striker], unbroken: true }));
    stand.runs += runsOf(b);
    stand.balls += Number(b.legal);
    if (b.wicket) {
      s.out = howOut(b);
      if (b.dismissal !== 'run out') w.wickets += 1;
      stand.unbroken = false;
      falls.push({ wicket: b.score.wickets, runs: b.score.runs, overs: b.score.overs, batter: b.batter });
    }
  }
  return { batters: [...batters.values()], bowlers: [...bowlers.values()], falls, stands, extras };
}

export const oversText = (legal: number) => `${Math.floor(legal / 6)}.${legal % 6}`;
export const perOver = (runs: number, legal: number) => (legal === 0 ? '-' : ((runs * 6) / legal).toFixed(2));
export const perHundred = (runs: number, balls: number) => (balls === 0 ? '-' : ((runs * 100) / balls).toFixed(1));

/** The total an innings had reached after this many legal balls, to set two innings side by side */
export function runsAfter(balls: Ball[], legal: number): number {
  let runs = 0;
  for (const b of balls) {
    if (b.score.legal_balls > legal) break;
    runs = b.score.runs;
  }
  return runs;
}
