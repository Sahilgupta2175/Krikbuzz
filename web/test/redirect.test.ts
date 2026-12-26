import { describe, expect, it } from 'vitest';
import { loginUrl, safeNext } from '../src/lib/redirect';
import { ballsBefore, nextOpenOver } from '../src/lib/predict';
import { makeBall } from './helpers/socket';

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
  const match = { current_innings: 5, overs_per_innings: 20, is_demo: true };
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
    expect(nextOpenOver(undefined, { current_innings: 0, overs_per_innings: 20, is_demo: true })).toEqual({ innings: 1, over: 0 });
  });
  it('works for short matches', () => {
    expect(nextOpenOver(makeBall(1, { innings: 1, over: 1 }), { current_innings: 1, overs_per_innings: 2, is_demo: true })).toEqual({ innings: 2, over: 0 });
  });
  it('is in the next innings when all are out or the target is reached: this one has no more overs', () => {
    const ball = makeBall(93);
    expect(nextOpenOver({ ...ball, score: { ...ball.score, wickets: 10 } }, match)).toEqual({ innings: 2, over: 0 });
    expect(nextOpenOver({ ...ball, score: { ...ball.score, runs: 151, target: 150 } }, match)).toEqual({ innings: 2, over: 0 });
  });
});

describe('ballsBefore: how many balls are left to predict that over', () => {
  const match = { status: 'live', overs_per_innings: 20 } as const;
  it('counts down and reaches 0 when the next ball starts it', () => {
    expect(ballsBefore(makeBall(2), match)).toBe(4);
    expect(ballsBefore(makeBall(6), match)).toBe(0);
  });
  it('is six after a wide as the first ball of an over', () => {
    expect(ballsBefore(makeBall(7, { over: 1, ball_in_over: 1, legal: false, score: makeBall(6).score }), match)).toBe(6);
  });
  it('counts to the end of the innings in its last over, and is 0 once it has ended, also early', () => {
    expect(ballsBefore(makeBall(117), match)).toBe(3);
    expect(ballsBefore(makeBall(120), match)).toBe(0);
    const ball = makeBall(93);
    expect(ballsBefore({ ...ball, score: { ...ball.score, wickets: 10 } }, match)).toBe(0);
  });
  it('before the first ball: the next one starts it, or nobody knows when', () => {
    expect(ballsBefore(undefined, match)).toBe(0);
    expect(ballsBefore(undefined, { ...match, status: 'scheduled' })).toBeNull();
  });
});

describe('a match that ends has two innings', () => {
  const ends = { current_innings: 2, overs_per_innings: 20, is_demo: false };
  it('offers nothing after its last over, while the endless demo goes on', () => {
    expect(nextOpenOver(makeBall(1, { innings: 1, over: 19 }), ends)).toEqual({ innings: 2, over: 0 });
    expect(nextOpenOver(makeBall(1, { innings: 2, over: 18 }), ends)).toEqual({ innings: 2, over: 19 });
    expect(nextOpenOver(makeBall(1, { innings: 2, over: 19 }), ends)).toBeNull();
    expect(nextOpenOver(makeBall(1, { innings: 2, over: 19 }), { ...ends, is_demo: true })).toEqual({ innings: 3, over: 0 });
  });
});
