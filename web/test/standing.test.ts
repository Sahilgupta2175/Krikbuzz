import { expect, it } from 'vitest';
import { movedPlaces, standing } from '../src/lib/standing';

const row = (user_id: string, rank: number, points: number) => ({ user_id, name: user_id, rank, points, predictions: 5, exact: 1 });
const list = [row('Kavya', 1, 46), row('Kabir', 2, 33), row('me', 3, 23)];
const say = (leaderboard: typeof list, id?: string, me?: { rank: number; points: number }) => Object.values(standing({ match_id: 'demo', leaderboard, me }, id)).filter(Boolean).join(' | ');

it.each([
  ['behind by exactly one answer', say(list, 'me'), '10 points behind Kabir | One right answer puts you level.'],
  ['shared rank: the next one with more points counts', say([row('Kavya', 1, 46), row('Kabir', 2, 40), row('me', 2, 40)], 'me'), '6 points behind Kavya | One right answer puts you ahead.'],
  ['leading', say(list, 'Kavya'), 'You lead by 13 points'],
  ['outside the list', say(list, 'x', { rank: 34, points: 11 }), 'You are number 34 | 13 points off this list.'],
  ['a guest', say(list), 'Kavya leads with 46 points | Log in to play along.'],
  ['nobody yet', say([]), 'No points yet. Be the first.'],
])('%s', (_n, got, want) => expect(got).toBe(want));

it('counts the places won and lost since the list before', () => {
  expect([...movedPlaces(list, [row('me', 1, 50), row('Kavya', 2, 46), row('Kabir', 3, 33), row('new', 4, 3)])]).toEqual([['me', 2], ['Kavya', -1], ['Kabir', -1]]);
});
