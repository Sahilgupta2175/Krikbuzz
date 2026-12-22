import { describe, expect, it } from 'vitest';
import { loginUrl, safeNext } from '../src/lib/redirect';
import { nextOpenOver } from '../src/lib/predict';
import { makeBall } from './helpers';

describe('safeNext: only paths inside this site are accepted after login', () => {
  it.each([
    ['/match/demo?tab=predict', '/match/demo?tab=predict'],
    ['/', '/'],
    [null, '/'],
    ['', '/'],
    ['//evil.example', '/'],
    ['https://evil.example', '/'],
    ['javascript:alert(1)', '/'],
    ['/\\evil.example', '/'],
    ['evil', '/'],
  ])('%j becomes %j', (input, expected) => expect(safeNext(input)).toBe(expected));

  it('loginUrl keeps where the fan was, encoded', () => {
    expect(loginUrl('/match/demo?tab=predict')).toBe('/login?next=%2Fmatch%2Fdemo%3Ftab%3Dpredict');
  });
});

describe('nextOpenOver: the over a fan can still predict', () => {
  const match = { current_innings: 5, overs_per_innings: 20 };
  it('is the over after the one being bowled', () => {
    expect(nextOpenOver(makeBall(1, { innings: 5, over: 7 }), match)).toEqual({ innings: 5, over: 8 });
  });
  it('is also the next over when the last ball completed an over', () => {
    expect(nextOpenOver(makeBall(1, { innings: 5, over: 7, ball_in_over: 6 }), match)).toEqual({ innings: 5, over: 8 });
  });
  it('rolls to over 0 of the next innings after the last over', () => {
    expect(nextOpenOver(makeBall(1, { innings: 5, over: 19 }), match)).toEqual({ innings: 6, over: 0 });
  });
  it('is over 0 of the first innings before any ball', () => {
    expect(nextOpenOver(undefined, { current_innings: 0, overs_per_innings: 20 })).toEqual({ innings: 1, over: 0 });
  });
  it('works for short matches', () => {
    expect(nextOpenOver(makeBall(1, { innings: 1, over: 1 }), { current_innings: 1, overs_per_innings: 2 })).toEqual({ innings: 2, over: 0 });
  });
});
