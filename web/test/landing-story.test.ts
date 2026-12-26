import { expect, it } from 'vitest';
import { starOf } from '../src/features/landing/star';
import { marksOf, settle } from '../src/features/landing/story-stage';
import { bowl } from './helpers/innings-data';

it('one stitch for each legal ball; runs without one are carried to the next', () => {
  expect(marksOf(bowl('1 wd5 nb4 6 W lb2')).map((m) => [m.runs, m.extra, m.wicket])).toEqual([[1, 0, false], [6, 10, false], [0, 0, true], [0, 2, false]]);
});
it('lights up the latest six, then the latest four, then the latest ball', () => {
  expect(starOf(bowl('6 4 6 1'))?.seq).toBe(3);
  expect(starOf(bowl('4 1 4 1'))?.seq).toBe(3);
  expect(starOf(bowl('1 0 wd'))?.seq).toBe(2);
  expect(starOf([])).toBeUndefined();
});

// Width, height, and how tall the words are there
it.each([[390, 844, 140], [360, 640, 150], [390, 560, 150], [768, 1024, 110], [1024, 768, 176], [1366, 620, 176], [1536, 700, 176], [1892, 690, 176], [1920, 1080, 176]])('at %i x %i the last picture keeps the words off the card, and all of it on the screen', (w, h, words) => {
  const s = settle(w, h, words);
  expect(s.card - (s.top + words)).toBeGreaterThanOrEqual(24);
  expect(s.card - (s.top + words)).toBeLessThanOrEqual(48);
  expect(s.top).toBeGreaterThanOrEqual(20);
  expect(s.card + s.tall).toBeLessThanOrEqual(h - 20);
  expect(s.lineY - 6 * s.unit).toBeGreaterThan(s.card); // the longest stitch stands inside the card
});
