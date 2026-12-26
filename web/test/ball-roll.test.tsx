import { expect, it } from 'vitest';
import { rollOf } from '../src/features/ball/RestingBall';
import { bowl } from './helpers/innings-data';

it('a six jumps, a four rolls long, everything else rolls on a little', () => {
  const [six, four, one, wicket] = bowl('6 4 1 W') as [never, never, never, never];
  expect(rollOf(six, true)).toEqual({ turns: 2, ms: 1300, jump: true });
  expect(rollOf(four, true)).toEqual({ turns: 1.5, ms: 1100, jump: false });
  for (const b of [one, wicket]) expect(rollOf(b, true).turns).toBeCloseTo(1 / 6);
  expect(rollOf(six, false).jump).toBe(false); // celebrations off, or balls that are caught up
});
