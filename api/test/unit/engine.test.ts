import { describe, expect, it } from 'vitest';
import { sumBalls } from '../../src/modules/matches/scoreboard.js';
import {
  inningsInfo,
  newMatchState,
  nextDelivery,
  resultText,
  type Delivery,
  type SimState,
  type Step,
} from '../../src/modules/simulator/engine.js';
import { FRANCHISES } from '../../src/modules/simulator/squads.js';

const make = (o: Partial<Parameters<typeof newMatchState>[0]> = {}) =>
  newMatchState({ seed: 12345, innings: 1, matchNumber: 1, teams: [0, 1], oversPerInnings: 20, isDemo: false, ...o });

function play(state: SimState, n: number): { steps: Step[]; last: SimState } {
  const steps: Step[] = [];
  let s = state;
  for (let i = 0; i < n; i++) {
    const step = nextDelivery(s);
    steps.push(step);
    s = step.after;
  }
  return { steps, last: s };
}

// The same rules the database enforces with CHECK constraints (migrations/002_matches_balls.sql)
function violations(d: Delivery): string[] {
  const v: string[] = [];
  if (d.legal !== (d.extra_type === null || d.extra_type === 'bye' || d.extra_type === 'legbye')) v.push('legal flag');
  if (d.extra_type === null && d.extras !== 0) v.push('extras without type');
  if (d.extra_type !== null && d.extras < 1) v.push('type without extras');
  if (d.extra_type === 'wide' && d.runs_bat !== 0) v.push('wide with bat runs');
  if ((d.extra_type === 'bye' || d.extra_type === 'legbye') && d.runs_bat !== 0) v.push('bye with bat runs');
  if (d.wicket !== (d.dismissal !== null)) v.push('wicket/dismissal');
  if (d.runs_bat < 0 || d.runs_bat > 6) v.push('runs_bat range');
  if (d.extras < 0 || d.extras > 7) v.push('extras range');
  if (d.ball_in_over < 1 || d.ball_in_over > 6) v.push('ball_in_over range');
  if (d.batter === d.non_striker) v.push('same batter at both ends');
  return v;
}

describe('determinism and resume', () => {
  it('the same seed gives the identical delivery sequence', () => {
    const a = play(make(), 400).steps.map((s) => s.delivery);
    const b = play(make(), 400).steps.map((s) => s.delivery);
    expect(a).toEqual(b);
  });

  it('a different seed gives a different sequence', () => {
    const a = play(make({ seed: 1 }), 50).steps.map((s) => s.delivery);
    const b = play(make({ seed: 2 }), 50).steps.map((s) => s.delivery);
    expect(a).not.toEqual(b);
  });

  it('the state survives a JSON round trip, so a restart continues the same match', () => {
    const straight = play(make({ isDemo: true }), 300).steps.map((s) => s.delivery);
    const first = play(make({ isDemo: true }), 137);
    const restored = JSON.parse(JSON.stringify(first.last)) as SimState;
    const rest = play(restored, 163).steps.map((s) => s.delivery);
    expect([...first.steps.map((s) => s.delivery), ...rest]).toEqual(straight);
  });
});

describe('every delivery obeys the cricket rules (fuzz)', () => {
  it('20,000 deliveries across demo matches never break a database rule', () => {
    let s = make({ isDemo: true, seed: 99 });
    const bad: string[] = [];
    for (let i = 0; i < 20_000; i++) {
      const step = nextDelivery(s);
      for (const v of violations(step.delivery)) bad.push(`#${i}: ${v}`);
      s = step.after;
    }
    expect(bad).toEqual([]);
  });

  it('wides and no-balls are never legal, byes and leg-byes always are', () => {
    const { steps } = play(make({ isDemo: true }), 5000);
    for (const { delivery: d } of steps) {
      if (d.extra_type === 'wide' || d.extra_type === 'noball') expect(d.legal).toBe(false);
      if (d.extra_type === 'bye' || d.extra_type === 'legbye') expect(d.legal).toBe(true);
    }
    expect(steps.some((s) => s.delivery.extra_type === 'wide')).toBe(true);
    expect(steps.some((s) => s.delivery.extra_type === 'noball')).toBe(true);
    expect(steps.some((s) => s.delivery.extra_type === 'bye' || s.delivery.extra_type === 'legbye')).toBe(true);
    expect(steps.some((s) => s.delivery.wicket)).toBe(true);
  });

  it('the engine counters always equal the scoreboard folded from the delivered balls', () => {
    let s = make({ isDemo: true, seed: 7 });
    let inningsBalls: Delivery[] = [];
    for (let i = 0; i < 3000; i++) {
      const step = nextDelivery(s);
      inningsBalls.push(step.delivery);
      if (step.inningsEnded) {
        inningsBalls = [];
      } else {
        const t = sumBalls(inningsBalls);
        expect(step.after).toMatchObject({ runs: t.runs, wickets: t.wickets, legalBalls: t.legalBalls });
      }
      s = step.after;
    }
  });
});

describe('overs, strike and bowlers', () => {
  it('every completed over has exactly 6 legal balls and the labels count 1..6', () => {
    const { steps } = play(make({ isDemo: true }), 3000);
    const overs = new Map<string, Delivery[]>();
    for (const { delivery: d } of steps) {
      const key = `${d.innings}:${d.over_no}`;
      overs.set(key, [...(overs.get(key) ?? []), d]);
    }
    const lastKey = [...overs.keys()].at(-1);
    for (const [key, balls] of overs) {
      let legalSoFar = 0;
      for (const b of balls) {
        expect(b.ball_in_over).toBe(legalSoFar + 1);
        if (b.legal) legalSoFar++;
      }
      const inningsOfOver = Number(key.split(':')[0]);
      const endedHere = steps.some((x) => x.inningsEnded && x.delivery.innings === inningsOfOver && x.delivery.over_no === Number(key.split(':')[1]));
      if (key !== lastKey && !endedHere) expect(legalSoFar).toBe(6);
      expect(legalSoFar).toBeLessThanOrEqual(6);
    }
  });

  it('one bowler per over, never two overs in a row, never more than 4 overs each', () => {
    let s = make({ isDemo: true, seed: 3 });
    const byInnings = new Map<number, Map<number, Set<string>>>();
    for (let i = 0; i < 4000; i++) {
      const step = nextDelivery(s);
      const d = step.delivery;
      const overs = byInnings.get(d.innings) ?? new Map<number, Set<string>>();
      overs.set(d.over_no, (overs.get(d.over_no) ?? new Set()).add(d.bowler));
      byInnings.set(d.innings, overs);
      s = step.after;
    }
    for (const overs of byInnings.values()) {
      const perBowler = new Map<string, number>();
      let previous: string | undefined;
      for (const [, bowlers] of [...overs.entries()].sort((a, b) => a[0] - b[0])) {
        expect(bowlers.size).toBe(1);
        const [bowler] = [...bowlers] as [string];
        expect(bowler).not.toBe(previous);
        previous = bowler;
        perBowler.set(bowler, (perBowler.get(bowler) ?? 0) + 1);
      }
      for (const n of perBowler.values()) expect(n).toBeLessThanOrEqual(4);
    }
  });

  it('odd runs swap the batters and even runs do not (same over, no wicket)', () => {
    const { steps } = play(make({ isDemo: true }), 6000);
    let checked = 0;
    for (let i = 0; i + 1 < steps.length; i++) {
      const a = (steps[i] as Step).delivery;
      const b = (steps[i + 1] as Step).delivery;
      const sameOver = a.innings === b.innings && a.over_no === b.over_no;
      if (!sameOver || a.wicket || a.extra_type === 'bye' || a.extra_type === 'legbye') continue;
      const ran = a.extra_type === 'wide' ? a.extras - 1 : a.runs_bat;
      const swapped = b.batter === a.non_striker && b.non_striker === a.batter;
      expect(swapped).toBe(ran % 2 === 1);
      checked++;
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it('the batters change ends at the end of an over', () => {
    const { steps } = play(make({ isDemo: true }), 6000);
    let checked = 0;
    for (let i = 0; i + 1 < steps.length; i++) {
      const a = (steps[i] as Step).delivery;
      const b = (steps[i + 1] as Step).delivery;
      const overEnded = a.legal && a.ball_in_over === 6 && a.innings === b.innings;
      if (!overEnded || a.wicket || a.extras !== 0 || a.runs_bat % 2 === 1) continue;
      expect([b.batter, b.non_striker]).toEqual([a.non_striker, a.batter]);
      checked++;
    }
    expect(checked).toBeGreaterThan(50);
  });
});

describe('innings and matches', () => {
  it('the first innings ends at 20 overs or 10 wickets and sets the target to runs + 1', () => {
    const start = make();
    let s = start;
    let runs = 0;
    for (;;) {
      const step = nextDelivery(s);
      runs += step.delivery.runs_bat + step.delivery.extras;
      s = step.after;
      if (step.inningsEnded) {
        expect(step.matchEnded).toBe(false);
        expect(s.target).toBe(runs + 1);
        expect(s.innings).toBe(start.innings + 1);
        expect(s.inningsInMatch).toBe(2);
        expect(s.batting).toBe(start.bowling);
        break;
      }
    }
  });

  it('the chase stops the moment the target is reached or the innings runs out', () => {
    for (let seed = 1; seed <= 60; seed++) {
      let s = make({ seed });
      for (;;) {
        const step = nextDelivery(s);
        if (step.matchEnded) {
          const { runs, wickets, legalBalls, target } = step.after;
          expect(step.result).toBeTruthy();
          expect(runs >= (target as number) || wickets >= 10 || legalBalls >= 120).toBe(true);
          break;
        }
        s = step.after;
      }
    }
  });

  it('a non-demo match freezes at the end with a result', () => {
    let s = make({ seed: 5 });
    let ended: Step | undefined;
    for (let i = 0; i < 1000 && !ended; i++) {
      const step = nextDelivery(s);
      if (step.matchEnded) ended = step;
      s = step.after;
    }
    expect(ended?.matchEnded).toBe(true);
    expect(ended?.result).toMatch(/won by|tied/);
    expect(ended?.after.innings).toBe(2);
  });

  it('short matches (2 overs) complete too', () => {
    let s = make({ oversPerInnings: 2, seed: 8 });
    let steps = 0;
    for (; steps < 200; steps++) {
      const step = nextDelivery(s);
      if (step.matchEnded) break;
      s = step.after;
    }
    expect(steps).toBeLessThan(200);
  });

  it('the demo never stops: innings keep counting up and fixtures rotate', () => {
    let s = make({ isDemo: true, seed: 11 });
    const inningsSeen: number[] = [];
    const fixtures = new Set<string>();
    let matchesEnded = 0;
    for (let i = 0; i < 12_000; i++) {
      const step = nextDelivery(s);
      if (inningsSeen.at(-1) !== step.delivery.innings) inningsSeen.push(step.delivery.innings);
      if (step.matchEnded) matchesEnded++;
      s = step.after;
      fixtures.add([s.firstBatting, s.secondBatting].sort().join('-'));
    }
    expect(matchesEnded).toBeGreaterThan(30);
    expect(inningsSeen).toEqual(inningsSeen.map((_, i) => i + 1)); // 1, 2, 3 ... with no gaps or repeats
    expect(fixtures.size).toBe(6);
  });

  it('describes innings with real fictional team names', () => {
    const info = inningsInfo(make({ teams: [0, 1] }));
    expect(info.number).toBe(1);
    expect(info.target).toBeNull();
    expect([FRANCHISES[0]?.name, FRANCHISES[1]?.name]).toContain(info.batting_team);
    expect(info.batting_team).not.toBe(info.bowling_team);
  });
});

describe('match results', () => {
  const o = { chasingTeam: 'B', firstTeam: 'A', target: 160 };
  it('chasing side wins by the wickets left', () => expect(resultText({ ...o, runs: 161, wickets: 4 })).toBe('B won by 6 wickets'));
  it('first side wins by the shortfall', () => expect(resultText({ ...o, runs: 150, wickets: 10 })).toBe('A won by 9 runs'));
  it('one is one: 1 wicket, 1 run', () => {
    expect(resultText({ ...o, runs: 160, wickets: 9 })).toBe('B won by 1 wicket');
    expect(resultText({ ...o, runs: 158, wickets: 10 })).toBe('A won by 1 run');
  });
  it('level scores tie', () => expect(resultText({ ...o, runs: 159, wickets: 7 })).toBe('Match tied'));
});

describe('realistic T20 numbers', () => {
  it('first innings average about 150-190 runs with 4-8 wickets', () => {
    let totalRuns = 0;
    let totalWickets = 0;
    let innings = 0;
    for (let seed = 1; seed <= 300; seed++) {
      let s = make({ seed });
      let runs = 0;
      let wickets = 0;
      for (;;) {
        const step = nextDelivery(s);
        runs += step.delivery.runs_bat + step.delivery.extras;
        wickets += step.delivery.wicket ? 1 : 0;
        s = step.after;
        if (step.inningsEnded) break;
      }
      totalRuns += runs;
      totalWickets += wickets;
      innings++;
    }
    const avgRuns = totalRuns / innings;
    const avgWickets = totalWickets / innings;
    expect(avgRuns).toBeGreaterThan(130);
    expect(avgRuns).toBeLessThan(200);
    expect(avgWickets).toBeGreaterThan(3);
    expect(avgWickets).toBeLessThan(8.5);
  });
});

describe('a run out on the winning run', () => {
  it('does not cost a wicket: the match was over when the run was completed', () => {
    const before: SimState = { ...make({ innings: 2 }), inningsInMatch: 2, target: 100, runs: 99, wickets: 9, nextBatter: 11, legalBalls: 60, overNo: 10 };
    let wins = 0;
    for (let rng = 1; rng < 5000; rng++) {
      const step = nextDelivery({ ...before, rng });
      if (!step.matchEnded || step.after.runs < 100) continue;
      wins++;
      expect([step.delivery.wicket, step.delivery.dismissal, step.result]).toEqual([false, null, expect.stringMatching(/ won by 1 wicket$/)]);
    }
    expect(wins).toBeGreaterThan(1000);
  });
});
