import { describe, expect, it } from 'vitest';
import { allowedNumbers, passesNumberGuard } from '../../src/modules/ai/number-guard.js';
import { buildSummaryFacts, parseSummaryReply, pickHighlights, templateSummary } from '../../src/modules/ai/summary.js';
import type { FactBall } from '../../src/modules/ai/facts.js';
import { fb, INPUT } from '../helpers/facts-fixture.js';

// A 6-over innings worked out by hand:
//  legal balls 1-18: A. Rao hits 2 off each (36 runs), K. Mehta bowls overs 1 and 3, T. Patkar over 2
//  ball 19 (over 4, Mehta): Rao is caught for 0. Balls 20-36 are dots by V. Naik, except ball 25 (Patkar): Naik run out.
function innings(): FactBall[] {
  const balls: FactBall[] = [];
  for (let i = 1; i <= 36; i++) {
    const over_no = Math.floor((i - 1) / 6);
    const base = { over_no, ball_in_over: ((i - 1) % 6) + 1 };
    const patkar = over_no === 1 || over_no === 4;
    const bowler = patkar ? 'T. Patkar' : 'K. Mehta';
    if (i <= 18) balls.push(fb({ ...base, bowler, batter: 'A. Rao', runs_bat: 2 }));
    else if (i === 19) balls.push(fb({ ...base, bowler, batter: 'A. Rao', wicket: true, dismissal: 'caught' }));
    else if (i === 25) balls.push(fb({ ...base, bowler, batter: 'V. Naik', wicket: true, dismissal: 'run out' }));
    else balls.push(fb({ ...base, bowler, batter: 'V. Naik' }));
  }
  return balls;
}
const input = (balls: FactBall[], target: number | null = null) => ({ ...INPUT, balls, target });

describe('summary facts (hand-worked)', () => {
  const f = buildSummaryFacts(input(innings()), null);

  it('score, overs and run rate: 36 runs, 2 wickets, 36 balls = 6.0 overs at 6.00', () => {
    expect(f).toMatchObject({ score: '36/2', overs: '6.0', run_rate: '6.00', fours: 0, sixes: 0, extras: 0, batting_team: 'Mumbai Monsoons' });
  });
  it('top scorer: Rao, 36 off the 19 balls he faced', () => {
    expect(f.top_scorer).toEqual({ name: 'A. Rao', runs: 36, balls: 19 });
  });
  it('best bowler: Mehta, 24 runs off 24 balls and the caught wicket (a run out is nobody\'s wicket)', () => {
    expect(f.best_bowler).toEqual({ name: 'K. Mehta', wickets: 1, runs: 24 });
  });
  it('biggest over: overs 1, 2 and 3 all went for 12, the earliest wins', () => {
    expect(f.biggest_over).toEqual({ over: 1, runs: 12 });
  });
  it('turning point: the first wicket, after which 34 runs in 18 balls became 0 in 17 (the run out dropped less)', () => {
    expect(f.turning_point).toEqual({ batter: 'A. Rao', dismissal: 'caught', bowler: 'K. Mehta', over: 4, score_at: '36/1' });
  });
  it('carries the target and the result when there are some', () => {
    const chase = buildSummaryFacts(input(innings(), 40), 'Delhi Dynamos won by 3 runs');
    expect(chase).toMatchObject({ target: 40, result: 'Delhi Dynamos won by 3 runs' });
    expect(f.target).toBeUndefined();
    expect(f.result).toBeUndefined();
  });
});

describe('turning point edge cases', () => {
  it('a lone wicket too late to compare (nothing after it) still counts: the last wicket stands in', () => {
    const balls = [
      ...Array.from({ length: 30 }, (_, i) => fb({ over_no: Math.floor(i / 6), ball_in_over: (i % 6) + 1, runs_bat: 2 })),
      fb({ over_no: 5, ball_in_over: 1, wicket: true, dismissal: 'bowled', batter: 'A. Rao', bowler: 'T. Patkar' }),
    ];
    expect(buildSummaryFacts(input(balls), null).turning_point).toEqual({ batter: 'A. Rao', dismissal: 'bowled', bowler: 'T. Patkar', over: 6, score_at: '60/1' });
  });
  it('no wicket, no turning point', () => {
    expect(buildSummaryFacts(input(innings().slice(0, 12)), null).turning_point).toBeUndefined();
  });
  it('a wicket after which scoring sped up is not the turning point; the last wicket stands in', () => {
    const balls = [
      ...Array.from({ length: 12 }, (_, i) => fb({ over_no: Math.floor(i / 6), ball_in_over: (i % 6) + 1, runs_bat: 0 })),
      fb({ over_no: 2, ball_in_over: 1, wicket: true, dismissal: 'lbw', batter: 'A. Rao' }),
      ...Array.from({ length: 11 }, (_, i) => fb({ over_no: 2 + Math.floor((i + 1) / 6), ball_in_over: ((i + 1) % 6) + 1, runs_bat: 4, batter: 'V. Naik' })),
    ];
    expect(buildSummaryFacts(input(balls), null).turning_point).toMatchObject({ batter: 'A. Rao', dismissal: 'lbw' }); // fallback: the last wicket
  });
});

describe('the three highlights', () => {
  it('top scorer, best bowler, turning point, in that order', () => {
    expect(pickHighlights(buildSummaryFacts(input(innings()), null))).toEqual([
      'A. Rao top scored with 36 off 19 balls',
      'K. Mehta took 1 for 24',
      'The turning point: A. Rao was caught in over 4, making it 36/1',
    ]);
  });
  it('always three, even for a one-ball innings with no wicket and no bowler credit', () => {
    const h = pickHighlights(buildSummaryFacts(input([fb({ over_no: 0, ball_in_over: 1 })]), null));
    expect(h).toHaveLength(3);
    expect(h[0]).toBe('A. Rao top scored with 0 off 1 ball');
    expect(h[1]).toBe('0 fours and 0 sixes in the innings');
    expect(h[2]).toBe('Scored at 0.00 an over');
  });
  it('is the same every time for the same innings', () => {
    const f = buildSummaryFacts(input(innings()), null);
    expect(pickHighlights(f)).toEqual(pickHighlights(f));
  });
  it('falls to the biggest over and boundaries when there is no wicket', () => {
    const balls = Array.from({ length: 12 }, (_, i) => fb({ over_no: Math.floor(i / 6), ball_in_over: (i % 6) + 1, runs_bat: i === 8 ? 6 : 1 }));
    const h = pickHighlights(buildSummaryFacts(input(balls), null));
    expect(h[0]).toContain('top scored with 17 off 12 balls');
    expect(h[1]).toBe('Over 2 was the biggest, going for 11 runs');
    expect(h[2]).toBe('0 fours and 1 six in the innings');
  });
});

describe('template summary', () => {
  it('first innings', () => {
    const t = templateSummary(buildSummaryFacts(input(innings()), null));
    expect(t.text).toBe('Mumbai Monsoons made 36/2 in 6.0 overs.');
    expect(t.source).toBe('template');
    expect(t.highlights).toHaveLength(3);
  });
  it('a chase says what it was chasing and how it ended', () => {
    const t = templateSummary(buildSummaryFacts(input(innings(), 40), 'Delhi Dynamos won by 3 runs'));
    expect(t.text).toBe('Mumbai Monsoons made 36/2 in 6.0 overs, chasing 40. Delhi Dynamos won by 3 runs.');
  });
  it('every number in the template is in the facts (it passes its own guard)', () => {
    for (const [balls, target, result] of [[innings(), null, null], [innings(), 40, 'Delhi Dynamos won by 3 runs'], [innings().slice(0, 12), null, null]] as const) {
      const facts = buildSummaryFacts(input([...balls], target), result);
      const t = templateSummary(facts);
      const allowed = allowedNumbers(JSON.stringify(facts));
      for (const s of [t.text, ...t.highlights]) expect(passesNumberGuard(s, allowed), s).toBe(true);
    }
  });
});

describe('parsing the LLM reply', () => {
  const good = { text: 'Mumbai made 36/2.', highlights: ['a', 'b', 'c'] };
  it('accepts exactly the shape asked for', () => {
    expect(parseSummaryReply(JSON.stringify(good))).toEqual(good);
  });
  it('trims, and ignores extra keys', () => {
    expect(parseSummaryReply(JSON.stringify({ text: ' hi ', highlights: [' a', 'b ', 'c'], extra: 1 }))).toEqual({ text: 'hi', highlights: ['a', 'b', 'c'] });
  });
  it.each([
    ['not JSON', 'Here is the summary: ...'],
    ['markdown fenced JSON', '```json\n{"text":"x","highlights":["a","b","c"]}\n```'],
    ['two highlights', JSON.stringify({ text: 'x', highlights: ['a', 'b'] })],
    ['four highlights', JSON.stringify({ text: 'x', highlights: ['a', 'b', 'c', 'd'] })],
    ['empty text', JSON.stringify({ text: '  ', highlights: ['a', 'b', 'c'] })],
    ['an empty highlight', JSON.stringify({ text: 'x', highlights: ['a', '', 'c'] })],
    ['text too long', JSON.stringify({ text: 'x'.repeat(241), highlights: ['a', 'b', 'c'] })],
    ['a highlight too long', JSON.stringify({ text: 'x', highlights: ['a', 'b'.repeat(141), 'c'] })],
    ['numbers instead of strings', JSON.stringify({ text: 'x', highlights: [1, 2, 3] })],
    ['an array', '[]'],
    ['null', 'null'],
  ])('rejects %s', (_n, reply) => expect(parseSummaryReply(reply)).toBeNull());
});
