import { describe, expect, it } from 'vitest';
import { buildFacts, factChips, usedChips } from '../../src/modules/ai/facts.js';
import { fb, INPUT, SCENARIO } from '../helpers/facts-fixture.js';

// Hand-worked from the fixture: runs 1+4+1+0+0+6+2 (over 0) + 5 (no-ball: 4 off the bat + 1) + 0 + 2 (leg-byes) = 21.
// Legal balls: 6 in over 0, 2 in over 1 -> 8 -> overs 1.2. Run rate 21 x 6 / 8 = 15.75.
describe('buildFacts: the scoreboard numbers', () => {
  const f = buildFacts(INPUT);
  it('score, overs and run rate', () => {
    expect(f).toMatchObject({ balls_bowled: 8, runs: 21, wickets: 1, score: '21/1', overs: '1.2', run_rate: '15.75' });
  });
  it('boundaries and extras (a no-ball boundary is a four; the no-ball itself is an extra)', () => {
    expect(f.fours).toBe(2);
    expect(f.sixes).toBe(1);
    expect(f.extras).toBe(4);
    expect(f.extras_detail).toEqual({ wides: 1, no_balls: 1, byes: 0, leg_byes: 2 });
  });
  it('names the sides and the innings of the match', () => {
    expect(f).toMatchObject({ batting_team: 'Mumbai Monsoons', bowling_team: 'Delhi Dynamos', innings_in_match: 1 });
  });
  it('balls left in the innings: 20 overs is 120 balls, 8 are gone', () => {
    expect(f.balls_remaining).toBe(112);
  });
  it('has no chase fields in the first innings', () => {
    expect(f.target).toBeUndefined();
    expect(f.required_run_rate).toBeUndefined();
  });
});

describe('buildFacts: players', () => {
  const f = buildFacts(INPUT);
  const batter = (n: string) => f.batters.find((b) => b.name === n);
  const bowler = (n: string) => f.bowlers.find((b) => b.name === n);

  it('batters: runs, balls faced (a wide is not faced, a no-ball and a leg-bye are), boundaries and how out', () => {
    expect(batter('A. Rao')).toEqual({ name: 'A. Rao', runs: 5, balls: 4, fours: 1, sixes: 0, out: null });
    expect(batter('N. Desai')).toEqual({ name: 'N. Desai', runs: 4, balls: 3, fours: 1, sixes: 0, out: 'bowled' });
    expect(batter('V. Naik')).toEqual({ name: 'V. Naik', runs: 8, balls: 2, fours: 0, sixes: 1, out: null });
  });
  it('the top scorer', () => {
    expect(f.top_scorer).toEqual({ name: 'V. Naik', runs: 8, balls: 2 });
  });
  it('bowlers: wides and no-balls are charged to the bowler, leg-byes are not', () => {
    expect(bowler('K. Mehta')).toEqual({ name: 'K. Mehta', overs: '1.0', runs: 14, wickets: 1, economy: '14.00' });
    expect(bowler('T. Patkar')).toEqual({ name: 'T. Patkar', overs: '0.2', runs: 5, wickets: 0, economy: '15.00' });
  });
  it('the best bowler needs a wicket', () => {
    expect(f.best_bowler).toEqual({ name: 'K. Mehta', wickets: 1, runs: 14 });
    expect(buildFacts({ ...INPUT, balls: SCENARIO.slice(0, 2) }).best_bowler).toBeUndefined();
  });
  it('a run out is not credited to the bowler', () => {
    const balls = [fb({ over_no: 0, ball_in_over: 1, wicket: true, dismissal: 'run out' })];
    expect(buildFacts({ ...INPUT, balls }).bowlers[0]?.wickets).toBe(0);
  });
  it('who is at the crease and bowling now', () => {
    expect(f.current_batters).toEqual(['A. Rao', 'V. Naik']);
    expect(f.current_bowler).toBe('T. Patkar');
  });
  it('after a wicket only the surviving batter is listed as at the crease', () => {
    const balls = SCENARIO.slice(0, 5); // ends on the wicket
    expect(buildFacts({ ...INPUT, balls }).current_batters).toEqual(['A. Rao']);
  });
  it('ties for top scorer go to the faster scorer', () => {
    const balls = [
      fb({ over_no: 0, ball_in_over: 1, batter: 'A', non_striker: 'B', runs_bat: 2 }),
      fb({ over_no: 0, ball_in_over: 2, batter: 'B', non_striker: 'A', runs_bat: 1 }),
      fb({ over_no: 0, ball_in_over: 3, batter: 'B', non_striker: 'A', runs_bat: 1 }),
    ];
    expect(buildFacts({ ...INPUT, balls }).top_scorer).toEqual({ name: 'A', runs: 2, balls: 1 });
  });
});

describe('buildFacts: top scorer needs a ball faced', () => {
  it('a non-striker who has not faced yet is never the top scorer of a scoreless start', () => {
    const balls = [fb({ over_no: 0, ball_in_over: 1, batter: 'A. Rao', non_striker: 'N. Desai' })];
    expect(buildFacts({ ...INPUT, balls }).top_scorer).toEqual({ name: 'A. Rao', runs: 0, balls: 1 });
  });
});

describe('buildFacts: overs and wickets', () => {
  const f = buildFacts(INPUT);
  it('the last completed over, with every delivery written out', () => {
    expect(f.last_over).toEqual({ over: 1, runs: 14, balls: '1 4 wd • W 6 2' });
  });
  it('an over still in progress is not "the last over"', () => {
    expect(buildFacts({ ...INPUT, balls: SCENARIO.slice(0, 4) }).last_over).toBeUndefined();
  });
  it('the last wicket, with the score at that moment', () => {
    expect(f.last_wicket).toEqual({ batter: 'N. Desai', dismissal: 'bowled', bowler: 'K. Mehta', score_at: '6/1' });
  });
  it('no wicket yet means no last_wicket', () => {
    expect(buildFacts({ ...INPUT, balls: SCENARIO.slice(0, 2) }).last_wicket).toBeUndefined();
  });
});

describe('buildFacts: a chase', () => {
  // 45 twos and 60 singles = 150 runs off 105 balls
  const balls = Array.from({ length: 105 }, (_, i) => fb({ over_no: Math.floor(i / 6), ball_in_over: (i % 6) + 1, runs_bat: i < 45 ? 2 : 1 }));
  const f = buildFacts({ ...INPUT, inningsInMatch: 2, target: 168, balls, previous: { team: 'Delhi Dynamos', runs: 167, wickets: 6, overs: '20.0' } });
  it('what is left to get', () => {
    expect(f).toMatchObject({ runs: 150, overs: '17.3', target: 168, runs_needed: 18, balls_remaining: 15, required_run_rate: '7.20' });
  });
  it('the first innings', () => {
    expect(f.previous_innings).toEqual({ team: 'Delhi Dynamos', score: '167/6', overs: '20.0' });
  });
  it('nothing is needed once the target is passed', () => {
    const won = buildFacts({ ...INPUT, target: 100, balls });
    expect(won.runs_needed).toBe(0);
    expect(won.required_run_rate).toBe('0.00');
  });
});

describe('buildFacts: before the first ball', () => {
  const f = buildFacts({ ...INPUT, balls: [] });
  it('says so with zeros, never with a made-up number', () => {
    expect(f).toMatchObject({ balls_bowled: 0, score: '0/0', overs: '0.0', run_rate: '0.00', fours: 0, sixes: 0, extras: 0, batters: [], bowlers: [] });
    expect(f.top_scorer).toBeUndefined();
    expect(f.last_over).toBeUndefined();
    expect(f.current_batters).toBeUndefined();
  });
});

describe('fact chips (the visible grounding under an answer)', () => {
  const f = buildFacts(INPUT);
  it('lists the facts with labels', () => {
    const chips = factChips(f);
    expect(chips.find((c) => c.key === 'score')).toEqual({ key: 'score', label: 'Score', value: '21/1' });
    expect(chips.find((c) => c.key === 'top_scorer')?.value).toBe('V. Naik 8');
    expect(chips.find((c) => c.key === 'target')).toBeUndefined();
  });
  it('picks only the chips an answer really used', () => {
    const used = usedChips('Mumbai Monsoons are 21/1 after 1.2 overs.', f).map((c) => c.key);
    expect(used).toEqual(expect.arrayContaining(['score', 'overs']));
    expect(used).not.toContain('top_scorer');
    expect(used).not.toContain('sixes');
  });
  it('a number only counts as a whole number, not as part of another', () => {
    const used = usedChips('The run rate is 15.75.', f).map((c) => c.key);
    expect(used).toContain('run_rate');
    expect(used).not.toContain('score'); // "21/1" is not in the answer
  });
  it('a bare-number chip needs its topic mentioned too', () => {
    expect(usedChips('Mumbai Monsoons are 21/1.', f).map((c) => c.key)).not.toContain('wickets'); // "1" is only inside the score
    expect(usedChips('One wicket has fallen: 1 down.', f).map((c) => c.key)).toContain('wickets');
    expect(usedChips('There has been 1 six.', f).map((c) => c.key)).toContain('sixes');
    expect(usedChips('There has been 2 fours.', f).map((c) => c.key)).toContain('fours');
  });
  it('a player chip needs the name and the figure', () => {
    expect(usedChips('V. Naik top scored with 8.', f).map((c) => c.key)).toContain('top_scorer');
    expect(usedChips('V. Naik top scored.', f).map((c) => c.key)).not.toContain('top_scorer');
  });
});
