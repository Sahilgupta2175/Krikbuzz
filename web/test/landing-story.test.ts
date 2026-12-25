import { expect, it } from 'vitest';
import { starOf } from '../src/features/landing/star';
import { marksOf } from '../src/features/landing/story-stage';
import { bowl } from './innings-data';

it('one stitch for each legal ball; runs without one are carried to the next', () => {
  expect(marksOf(bowl('1 wd5 nb4 6 W lb2')).map((m) => [m.runs, m.extra, m.wicket])).toEqual([[1, 0, false], [6, 10, false], [0, 0, true], [0, 2, false]]);
});
it('lights up the latest six, then the latest four, then the latest ball', () => {
  expect(starOf(bowl('6 4 6 1'))?.seq).toBe(3);
  expect(starOf(bowl('4 1 4 1'))?.seq).toBe(3);
  expect(starOf(bowl('1 0 wd'))?.seq).toBe(2);
  expect(starOf([])).toBeUndefined();
});
