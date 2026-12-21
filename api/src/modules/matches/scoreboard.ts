// Pure scoreboard maths (M2, docs/13 section 2). No I/O: everything is derived from ball rows.
//   runs        = sum(runs_bat + extras)
//   wickets     = count(wicket)
//   overs       = legal balls / 6 shown as O.B ("16.2"), wides and no-balls do NOT count
//   run rate    = runs / (legal balls / 6)

export type BallFacts = { runs_bat: number; extras: number; legal: boolean; wicket: boolean };
export type Totals = { runs: number; wickets: number; legalBalls: number };

export type ScoreSnapshot = {
  innings: number;
  runs: number;
  wickets: number;
  overs: string;
  legal_balls: number;
  run_rate: number;
  target: number | null;
  required_run_rate: number | null;
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function sumBalls(balls: readonly BallFacts[]): Totals {
  const totals: Totals = { runs: 0, wickets: 0, legalBalls: 0 };
  for (const b of balls) {
    totals.runs += b.runs_bat + b.extras;
    if (b.wicket) totals.wickets += 1;
    if (b.legal) totals.legalBalls += 1;
  }
  return totals;
}

// The 6th legal ball completes the over: 6 legal balls show as "1.0", never "0.6"
export function formatOvers(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function runRate(runs: number, legalBalls: number): number {
  return legalBalls === 0 ? 0 : round2((runs * 6) / legalBalls);
}

// Second innings only. null once no balls are left, 0 once the target is reached.
export function requiredRunRate(
  target: number | null,
  runs: number,
  legalBalls: number,
  oversPerInnings: number,
): number | null {
  if (target === null) return null;
  const needed = target - runs;
  if (needed <= 0) return 0;
  const ballsLeft = oversPerInnings * 6 - legalBalls;
  return ballsLeft <= 0 ? null : round2((needed * 6) / ballsLeft);
}

export function scoreSnapshot(
  totals: Totals,
  ctx: { innings: number; target: number | null; oversPerInnings: number },
): ScoreSnapshot {
  return {
    innings: ctx.innings,
    runs: totals.runs,
    wickets: totals.wickets,
    overs: formatOvers(totals.legalBalls),
    legal_balls: totals.legalBalls,
    run_rate: runRate(totals.runs, totals.legalBalls),
    target: ctx.target,
    required_run_rate: requiredRunRate(ctx.target, totals.runs, totals.legalBalls, ctx.oversPerInnings),
  };
}
