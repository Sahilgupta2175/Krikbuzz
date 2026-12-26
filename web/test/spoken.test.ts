import { expect, it } from 'vitest';
import { spoken } from '../src/lib/spoken';
import { bowl } from './helpers/innings-data';

const last = (codes: string, target?: number) => {
  const balls = bowl(codes, { innings: target ? 2 : 1, target });
  return [balls.at(-2), balls.at(-1)!] as const;
};
it('says wickets, ends of overs and new innings, and nothing between them', () => {
  expect(spoken(...last('1 W'), 'key')).toBe('Wicket! A. Rao is caught. 1 for 1, 0.2 overs');
  expect(spoken(...last('1 1 1 1 1 1', 40), 'key')).toBe('End of over 1. 6 for 0, 1.0 overs. Need 34');
  expect(spoken(bowl('1')[0], last('4', 40)[1], 'key')).toBe('New innings. 40 runs to win. 4 for 0, 0.1 overs. Need 36');
  expect(spoken(...last('1 6'), 'key')).toBeNull();
});
it('follows the setting', () => {
  expect(spoken(...last('1 W'), 'overs')).toBeNull();
  expect(spoken(...last('1 1 1 1 1 1'), 'overs')).toContain('End of over 1');
  expect(spoken(...last('1 1 1 1 1 1'), 'off')).toBeNull();
});
it('says that the target is reached, also in the middle of an over', () => {
  expect(spoken(...last('1 6', 7), 'key')).toBe('SIX. Target reached. 7 for 0, 0.2 overs');
  expect(spoken(...last('1 6', 7), 'overs')).toBe('SIX. Target reached. 7 for 0, 0.2 overs');
  expect(spoken(...last('1 6', 7), 'off')).toBeNull();
});
