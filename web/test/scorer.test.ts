import { describe, expect, it } from 'vitest';
import { formatWhen } from '../src/lib/format';
import { cardOf, oversOf, runsAfter, wholeInnings } from '../src/lib/innings';
import { overParam, readChatOver, readOverParam, withOver } from '../src/lib/over-ref';
import { asText, copyText, situation, type Situation } from '../src/lib/situation';
import { headline, movement, overTally } from '../src/lib/story';
import { inWords, ordinal, shortTeam } from '../src/lib/words';
import { bowl } from './innings-data';

const over = (codes: string, target?: number) => oversOf(bowl(codes, { target }), 1, 20)[0]!;

describe('overs, built from the recorded balls', () => {
  it('keeps wides and no-balls in their over, with the score either side of it', () => {
    const [first, second] = oversOf(bowl('1 wd 4 nb4 0 W 2 1 6'), 1, 20);
    expect(first).toMatchObject({ over: 0, runs: 14, wickets: 1, complete: true, before: { runs: 0, wickets: 0, legal_balls: 0 } });
    expect(first?.balls).toHaveLength(8);
    expect(first?.after.runs).toBe(14);
    expect(second).toMatchObject({ over: 1, runs: 6, complete: false, before: { runs: 14, wickets: 1, legal_balls: 6 } });
  });

  it('an over cut short by the end of the innings is complete: target reached, or all out', () => {
    expect(over('4 4', 8).complete).toBe(true);
    expect(over('4 4', 9).complete).toBe(false);
    expect(over('W W W W W W').complete).toBe(true);
    expect(oversOf(bowl('W W W W W W W W W W'), 1, 20)[1]?.complete).toBe(true);
  });

  it('never adds up an innings whose start is missing', () => {
    const one = bowl('1 1 1 1 1 1 4');
    const two = bowl('wd 6', { innings: 2, firstSeq: 8 });
    expect(wholeInnings([...one, ...two])).toEqual([1, 2]);
    expect(wholeInnings([...one.slice(1), ...two])).toEqual([2]);
  });

  it('gives the total at the same stage, for setting two innings side by side', () => {
    const balls = bowl('1 1 wd 4 1');
    expect([0, 1, 2, 3, 4, 9].map((n) => runsAfter(balls, n))).toEqual([0, 1, 3, 7, 8, 8]);
  });
});

describe('the scorecard', () => {
  it('charges each run and ball to the right name', () => {
    const c = cardOf(bowl('4 6 wd2 nb1 b2 lb1 W 0'));
    // Balls faced count everything but the wide; the no-ball is faced but is not a legal ball
    expect(c.batters).toEqual([
      { name: 'A. Rao', runs: 11, balls: 7, fours: 1, sixes: 1, out: 'caught, b T. Patkar' },
      { name: 'K. Mehta', runs: 0, balls: 0, fours: 0, sixes: 0, out: null },
    ]);
    // Byes and leg byes are not the bowler's
    expect(c.bowlers[0]).toMatchObject({ name: 'T. Patkar', legal: 6, runs: 14, wickets: 1 });
    expect(c.extras).toEqual({ total: 6, wides: 2, noballs: 1, byes: 2, legbyes: 1 });
    expect(c.falls).toEqual([{ wicket: 1, runs: 17, overs: '0.5', batter: 'A. Rao' }]);
    expect(c.stands.map((s) => [s.wicket, s.runs, s.balls, s.unbroken])).toEqual([[1, 17, 5, false], [2, 0, 1, true]]);
  });

  it('a run out is not the bowler\'s wicket, and byes do not spoil a maiden', () => {
    const [run, maiden] = [cardOf(bowl('W1')), cardOf(bowl('0 0 b4 0 0 0'))];
    expect(run.bowlers[0]?.wickets).toBe(0);
    expect(run.batters[0]?.out).toBe('run out');
    expect(maiden.bowlers[0]).toMatchObject({ maidens: 1, runs: 0 });
  });
});

describe('the headline says only what the cells next to it show', () => {
  it.each([
    ['0 0 0 0 0 0', 'Not a run from the over.'],
    ['1 0 1 0 1 0', 'Only three runs.'],
    ['1 0 0 0 0 0', 'Only one run.'],
    ['2 1 2 0 2 1', 'Eight runs, no boundary.'],
    ['1 1 2 1 1 1', 'Seven runs without a dot.'],
    ['2 1 4 4 2 1', 'Back-to-back fours.'],
    ['4 1 0 4 2 1', 'Two fours in the over.'],
    ['4 4 4 4 1 1', 'Four fours in the over.'],
    ['4 0 0 0 1 1', 'A four off the first ball.'],
    ['0 0 0 0 1 4', 'A four to finish the over.'],
    ['6 0 0 0 1 1', 'A six off the first ball.'],
    ['1 6 0 6 0 0', 'Two sixes in the over.'],
    ['1 6 0 4 0 0', 'A six and a four.'],
    ['0 0 W 0 0 0', 'A wicket maiden.'],
    ['0 1 W 0 1 0', 'A wicket and only two runs.'],
    ['2 1 W 2 1 0', 'A wicket in the over.'],
    ['4 4 6 0 0 W', 'A six and two fours, then a wicket.'],
    ['W 0 0 0 0 6', 'A wicket, then a six.'],
    ['4 0 W 0 0 6', 'A six and a four, and a wicket.'],
    ['1 4', 'Five runs from 2 balls so far.'],
  ])('%s', (codes, text) => {
    expect(headline(over(codes))).toBe(text);
  });

  it('puts the end of the innings first', () => {
    expect(headline(over('4 4', 8))).toBe('The target is reached.');
  });

  it('says how the over moved the match', () => {
    expect(movement(over('1 1 1 1 1 1'), 20)).toBe('From 0/0 to 6/0.');
    expect(movement(over('4 4 4 4 1 1', 150), 20)).toBe('From 150 off 120 to 132 off 114.');
    expect(movement(over('4 4', 8), 20)).toBe('From 8 off 120 to the target.');
    expect(movement(over('1 1 1 1 1 1', 27), 1)).toBe('From 27 off 6 to the end, 20 runs short.');
    expect(movement(over('1 1 1 1 1 1', 7), 1)).toBe('From 7 off 6 to the end, scores level.');
    expect([overTally(over('1')), overTally(over('4 W W'))]).toEqual(['1 run', '4 runs, 2 wickets']);
  });
});

describe('the sentence that says where the match stands', () => {
  const at = (codes: string, target?: number, more: Partial<Situation> = {}): Situation => ({
    score: bowl(codes, { target }).at(-1)!.score, batting: 'Mumbai Monsoons', bowling: 'Delhi Dynamos', oversPerInnings: 20, ...more,
  });
  const say = (s: Situation) => asText(situation(s));

  it.each<[string, Situation]>([
    ['Waiting for the first ball.', { ...at('1'), score: null }],
    ['Mumbai are 1/0 after 1 ball.', at('1')],
    ['Mumbai added 9 and lost 1 wicket in the last over.', at('1', undefined, { lastOver: over('4 4 1 0 0 W') })],
    ['Mumbai need 20 from 119 balls.', at('4', 24)],
    ['Mumbai have reached the target of 8.', at('4 4', 8)],
    ['Mumbai Monsoons won by 7 wickets.', at('4 4', 8, { result: 'Mumbai Monsoons won by 7 wickets' })],
    ['Delhi need 5 to win.', at('4 W W W W W W W W W W')],
    ['Mumbai finish on 4/10, chasing 30.', at('4 W W W W W W W W W W', 30)],
  ])('%s', (text, s) => {
    expect(say(s)).toBe(text);
  });

  it('copies as one line anyone can read without opening the link', () => {
    expect(copyText(at('4 1 1 1 1 1', 24), { batting_team: 'Delhi Dynamos', runs: 23, wickets: 6 }, 'https://k.test/match/demo')).toBe(
      'Mumbai Monsoons 9/0 (1 over) vs Delhi Dynamos 23/6. Mumbai need 15 from 114 balls. https://k.test/match/demo',
    );
  });
});

describe('naming an over', () => {
  it('survives the address bar and a chat message', () => {
    const ref = { innings: 36, over: 18 };
    expect(overParam(ref)).toBe('36.19');
    expect(readOverParam('36.19')).toEqual(ref);
    expect(readChatOver(withOver(ref, 'What a finish'))).toEqual({ ref, text: 'What a finish' });
    expect(readChatOver(withOver(ref, ''))).toEqual({ ref, text: '' });
  });

  it.each([null, '', '36', '36.0', '0.1', '-1.2', '1.2.3', 'abc', '99999999.1', '1.9999'])('ignores %s', (value) => {
    expect(readOverParam(value)).toBeNull();
  });

  it('leaves ordinary messages alone, even ones that look a little like a reference', () => {
    for (const text of ['Over 3 was great', '[Over x, innings 1] hi', 'so [Over 3, innings 1] hi']) expect(readChatOver(text)).toEqual({ ref: null, text });
  });
});

describe('small words', () => {
  it('spells, orders and shortens', () => {
    expect([0, 1, 20, 21].map(inWords)).toEqual(['no', 'one', 'twenty', '21']);
    expect([1, 2, 3, 4, 11, 12, 13, 21, 111].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '111th']);
    expect(['Mumbai Monsoons', 'India', 'Royal Challengers Bengaluru'].map(shortTeam)).toEqual(['Mumbai', 'India', 'Royal Challengers Bengaluru']);
  });

  it('adds the date to a time from another day', () => {
    const at = new Date(2026, 11, 21, 7, 41).getTime();
    expect(formatWhen(at, new Date(2026, 11, 21, 23, 0).getTime())).toBe('07:41');
    expect(formatWhen(at, new Date(2026, 11, 22, 0, 5).getTime())).toBe('21 Dec, 07:41');
  });
});
