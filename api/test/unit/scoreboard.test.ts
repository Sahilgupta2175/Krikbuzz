import { describe, expect, it } from 'vitest';
import {
  formatOvers,
  requiredRunRate,
  runRate,
  scoreSnapshot,
  sumBalls,
  type BallFacts,
} from '../../src/modules/matches/scoreboard.js';

const legal = (runs_bat = 0, extra: Partial<BallFacts> = {}): BallFacts => ({ runs_bat, extras: 0, legal: true, wicket: false, ...extra });
const wide = (extras = 1): BallFacts => ({ runs_bat: 0, extras, legal: false, wicket: false });
const noBall = (runs_bat = 0): BallFacts => ({ runs_bat, extras: 1, legal: false, wicket: false });
const wicket = (): BallFacts => ({ runs_bat: 0, extras: 0, legal: true, wicket: true });
const repeat = <T>(n: number, make: () => T) => Array.from({ length: n }, make);

const snap = (balls: BallFacts[], target: number | null = null) =>
  scoreSnapshot(sumBalls(balls), { innings: 1, target, oversPerInnings: 20 });

describe('scoreboard (M2): the cases the brief names', () => {
  it('empty innings: no divide by zero', () => {
    const s = snap([]);
    expect(s).toMatchObject({ runs: 0, wickets: 0, overs: '0.0', legal_balls: 0, run_rate: 0 });
  });

  it('a wide adds a run but not a ball', () => {
    const s = snap([...repeat(3, () => legal(0)), wide()]);
    expect(s.runs).toBe(1);
    expect(s.legal_balls).toBe(3);
    expect(s.overs).toBe('0.3');
  });

  it('a wide that also runs 4 byes adds 5 and still not a ball', () => {
    const s = snap([wide(5)]);
    expect(s.runs).toBe(5);
    expect(s.overs).toBe('0.0');
  });

  it('a no-ball with 4 off the bat adds 5 (4 + 1 extra) and not a ball', () => {
    const balls = [noBall(4)];
    const s = snap(balls);
    expect(s.runs).toBe(5);
    expect(s.legal_balls).toBe(0);
    expect(sumBalls(balls).runs).toBe(5);
  });

  it('the 6th legal ball completes the over: shows 1.0 and not 0.6', () => {
    const five = repeat(5, () => legal(1));
    expect(snap(five).overs).toBe('0.5');
    expect(snap([...five, legal(1)]).overs).toBe('1.0');
    expect(snap([...five, legal(1)]).run_rate).toBe(6);
  });

  it('5 legal balls, a wide, then 1 legal ball: the over only completes on the 6th legal ball', () => {
    const balls = [...repeat(5, () => legal(0)), wide(), legal(0)];
    expect(snap(balls).overs).toBe('1.0');
    expect(snap(balls).runs).toBe(1);
  });

  it('wide and no-ball in the same over do not move the over count', () => {
    const balls = [legal(0), wide(), noBall(0), legal(0)];
    expect(snap(balls).overs).toBe('0.2');
    expect(snap(balls).runs).toBe(2);
  });
});

describe('scoreboard: other deliveries', () => {
  it('byes and leg-byes are legal balls whose runs count to the team', () => {
    const s = snap([{ runs_bat: 0, extras: 2, legal: true, wicket: false }, { runs_bat: 0, extras: 1, legal: true, wicket: false }]);
    expect(s.runs).toBe(3);
    expect(s.legal_balls).toBe(2);
  });

  it('a wicket counts and adds no runs', () => {
    const s = snap([legal(4), wicket(), wicket()]);
    expect(s.wickets).toBe(2);
    expect(s.runs).toBe(4);
    expect(s.legal_balls).toBe(3);
  });

  it('run out can carry runs on a wicket ball', () => {
    expect(snap([{ runs_bat: 1, extras: 0, legal: true, wicket: true }])).toMatchObject({ runs: 1, wickets: 1 });
  });
});

describe('run rates', () => {
  it('rounds to 2 decimals: 143 runs off 98 legal balls is 8.76', () => {
    expect(runRate(143, 98)).toBe(8.76);
  });
  it('is runs per completed over equivalent: 30 off 12 balls is 15', () => {
    expect(runRate(30, 12)).toBe(15);
  });
  it('is 0 before the first legal ball even if wides were bowled', () => {
    expect(snap([wide(), wide()]).run_rate).toBe(0);
  });
  it('formatOvers handles the boundaries', () => {
    expect([0, 1, 5, 6, 7, 119, 120].map(formatOvers)).toEqual(['0.0', '0.1', '0.5', '1.0', '1.1', '19.5', '20.0']);
  });
});

describe('required run rate (second innings)', () => {
  it('target 168, 150 runs, 15 balls left: needs 18 off 15 balls = 7.20', () => {
    expect(requiredRunRate(168, 150, 105, 20)).toBe(7.2);
  });
  it('is null in the first innings', () => {
    expect(requiredRunRate(null, 50, 30, 20)).toBeNull();
  });
  it('is 0 once the target is reached', () => {
    expect(requiredRunRate(168, 168, 100, 20)).toBe(0);
    expect(requiredRunRate(168, 172, 100, 20)).toBe(0);
  });
  it('is null when no balls are left and the target is not reached', () => {
    expect(requiredRunRate(168, 160, 120, 20)).toBeNull();
  });
  it('flows through the snapshot', () => {
    const balls = [...repeat(105, () => legal(0)), ...repeat(0, () => legal(0))];
    expect(snap(balls, 168).required_run_rate).toBe(requiredRunRate(168, 0, 105, 20));
    expect(snap(balls, 168).target).toBe(168);
  });
});
