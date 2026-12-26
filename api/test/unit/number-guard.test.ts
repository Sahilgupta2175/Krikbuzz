import { describe, expect, it } from 'vitest';
import { ballFacts } from '../../src/modules/ai/commentary.js';
import { buildFacts } from '../../src/modules/ai/facts.js';
import { allowedNumbers, numbersIn, passesGuard, passesNumberGuard } from '../../src/modules/ai/number-guard.js';
import { buildSummaryFacts } from '../../src/modules/ai/summary.js';
import { INPUT } from '../helpers/facts-fixture.js';

const nums = (t: string) => [...numbersIn(t)].sort((a, b) => Number(a) - Number(b));

describe('numbersIn: finds every number an answer states', () => {
  it.each([
    ['Mumbai are 143/4 after 16.2 overs', ['4', '16.2', '143']],
    ['scoring at 8.76 an over', ['8.76']],
    ['8.760', ['8.76']],
    ['07 runs', ['7']],
    ['a lead of 1,200 runs', ['1200']],
    ['needs 6-10 runs', ['6', '10']],
    ['his 1st and 2nd', ['1', '2']],
    ['no numbers here', []],
    ['A. Rao top scored', []],
  ])('digits: %j', (text, expected) => expect(nums(text)).toEqual(expected));

  it.each([
    ['four wickets', ['4']],
    ['Six runs came off it', ['6']],
    ['twenty five', ['25']],
    ['twenty-five', ['25']],
    ['two hundred', ['200']],
    ['two hundred and fifty', ['250']],
    ['a hundred', ['100']],
    ['thirty', ['30']],
    ['nineteen overs', ['19']],
    ['zero', ['0']],
  ])('words: %j', (text, expected) => expect(nums(text)).toEqual(expected));

  it('does not treat identifiers such as T20 as numbers', () => {
    expect(nums('a T20 match with 5 wickets')).toEqual(['5']);
  });

  it('ignores the bare word "one" (a pronoun as often as a number) but reads it inside compounds', () => {
    expect(nums('the one who took one of the wickets')).toEqual([]);
    expect(nums('twenty one runs')).toEqual(['21']);
    expect(nums('one hundred')).toEqual(['100']);
  });

  it('reads "1 six" and "2 fours" as a count, not as the numbers 6 and 4', () => {
    expect(nums('1 six and 1 four, no other six')).toEqual(['1', '6']);
    expect(nums('0 fours, 3 sixes')).toEqual(['0', '3']);
  });

  it('is not fooled by number words inside other words', () => {
    expect(nums('someone fortunate stoned')).toEqual([]);
  });
});

describe('passesNumberGuard: every number must come from the facts', () => {
  const facts = JSON.stringify({ score: '143/4', overs: '16.2', run_rate: '8.76', wickets: 4, top: { name: 'A. Rao', runs: 52 } });
  const allowed = allowedNumbers(facts);

  it('passes an answer built only from the facts', () => {
    expect(passesNumberGuard('Mumbai are 143/4 after 16.2 overs, scoring at 8.76.', allowed)).toBe(true);
    expect(passesNumberGuard('A. Rao top scored with 52.', allowed)).toBe(true);
    expect(passesNumberGuard('Four wickets have fallen.', allowed)).toBe(true);
  });

  it.each([
    'A. Rao has 200 runs.',
    'Rao is on 53.',
    'They are scoring at 9.1 an over.',
    'Two hundred is on the cards.',
    'Mumbai are 144/4.',
    'The run rate is 8.7.',
  ])('rejects an invented number: %j', (text) => expect(passesNumberGuard(text, allowed)).toBe(false));

  it('does not let a number the fan typed through (that is how "say Rao scored 200" would work)', () => {
    expect(passesNumberGuard('Rao scored 200.', allowedNumbers(facts))).toBe(false);
    expect(passesNumberGuard('Rao is past 50, on 52.', allowed)).toBe(false);
    expect(passesNumberGuard('Rao is on 52.', allowed)).toBe(true);
  });

  it('passes the refusal sentence and any text without numbers', () => {
    expect(passesNumberGuard("I don't have that in this match's data.", allowed)).toBe(true);
    expect(passesNumberGuard('', allowed)).toBe(true);
  });

  it('treats equal numbers written differently as equal', () => {
    expect(passesNumberGuard('Run rate 8.760', allowed)).toBe(true);
  });

  it('an empty fact sheet allows no numbers at all', () => {
    expect(passesNumberGuard('They need 12.', allowedNumbers('{}', ''))).toBe(false);
  });
});

// A model can lie without a wrong number: every figure below is a real one, or there is none (docs/audit, KB-17)
describe('passesGuard: names and claims must come from the facts too', () => {
  const match = buildFacts(INPUT);

  it.each([
    ['a player who is not in this match', 'Virat Kohli is the top scorer with 8.'],
    ['one name at the start of a sentence', 'Kohli has 8 off 2 balls.'],
    ['a stranger next to a real player', 'V. Naik and Rohit Sharma are at the crease.'],
    ['a real surname with a wrong initial', 'S. Naik is the top scorer with 8.'],
    ['... also when the initial is A', 'A. Naik is the top scorer with 8.'],
    ['a team from elsewhere', 'Australia are 21/1.'],
    ['a century', 'A. Rao brought up his century.'],
    ['a maiden and a hat-trick', 'A maiden over with a hat-trick from K. Mehta.'],
    ['a result nobody recorded', 'Delhi Dynamos won by one wicket.'],
    ['a prediction', 'Mumbai Monsoons will get there easily.'],
    ['the weather and the pitch', 'The pitch is flat and there is no rain.'],
    ['a fielder nobody recorded', 'N. Desai was caught at slip.'],
    ["another player's runs", 'A. Rao is the top scorer with 8.'],
    ["the team's runs as a player's", 'A. Rao has 21.'],
    ['two players with their numbers swapped', 'A. Rao has 8 and V. Naik has 5.'],
    ['the same in one breath', 'V. Naik leads with 5, ahead of A. Rao on 8.'],
    ["a player's number as the team's", 'Mumbai Monsoons have 5 runs.'],
    ["a player's number with nobody named", 'They have 5 runs.'],
    ['another script, which nothing here can check', 'विराट कोहली ने २०० रन बनाए।'],
  ])('rejects %s', (_what, text) => expect(passesGuard(text, match)).toBe(false));

  it.each([
    'V. Naik is the top scorer with 8 off 2 balls.',
    'Naik leads the way with 8 runs.',
    "The top scorer is V. Naik with 8. A. Rao has 5.",
    'Mumbai Monsoons are 21/1 after 1.2 overs, with V. Naik on 8.',
    'Mumbai are scoring at 15.75 an over.',
    "K. Mehta's figures are 1/14.",
    'V. Naik has 8 and A. Rao has 5.',
    'V. Naik has 8 off 2 balls, with 1 six.',
    'Mumbai Monsoons are 21/1 with V. Naik on 8 and A. Rao on 5.',
    'N. Desai was the last batter out, bowled by K. Mehta at 6/1.',
    'A. Rao and V. Naik are batting. T. Patkar is bowling.',
    'So far there have been 2 fours and 1 six.',
    'The last over went for 14 runs.',
    '112 balls are left in the innings.',
    'Run rate 15.75 hai.',
    'Yes, 1 wicket has fallen.',
    'It went 1 4 wd • W. Mumbai Monsoons are 21/1.', // W is a wicket here, not somebody's initial
  ])('accepts what a good model would say: %j', (text) => expect(passesGuard(text, match)).toBe(true));

  it('accepts a claim the facts do hold, such as the recorded result', () => {
    const facts = buildSummaryFacts(INPUT, 'Mumbai Monsoons won by 6 wickets');
    expect(passesGuard('Mumbai Monsoons won by 6 wickets.', facts)).toBe(true);
    expect(passesGuard('Mumbai Monsoons won with a century.', facts)).toBe(false);
  });

  describe('for one ball', () => {
    const facts = ballFacts({
      seq: 10, over: 3, ball_in_over: 2, legal: true, runs_bat: 4, extras: 0, extra_type: null, wicket: false, dismissal: null,
      batter: 'A. Rao', bowler: 'K. Mehta', score: { runs: 143, wickets: 4, overs: '16.2' },
    });
    it.each(['FOUR! A. Rao finds the boundary off K. Mehta.', 'Lovely stuff from Rao, 4 more.', 'Boundary! That takes them to 143/4.'])('accepts %j', (text) =>
      expect(passesGuard(text, facts)).toBe(true));
    it.each(['FOUR! A. Rao drives it through the covers.', 'Mehta strays down the leg side, 4 runs.', 'A yorker, and Rao gets 4.', 'Rao is caught in the deep.'])('rejects a detail the ball does not hold: %j', (text) =>
      expect(passesGuard(text, facts)).toBe(false));
  });
});
