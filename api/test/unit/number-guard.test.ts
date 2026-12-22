import { describe, expect, it } from 'vitest';
import { allowedNumbers, numbersIn, passesNumberGuard } from '../../src/modules/ai/number-guard.js';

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
