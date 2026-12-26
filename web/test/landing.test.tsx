import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { bowl } from './helpers/innings-data';
import { mockApi, renderAt, summary } from './helpers/render';

const balls = bowl('1 6 0 W 4 1  2 1');
const match = summary({ last_seq: 8, score: { ...balls.at(-1)!.score, batting_team: 'Mumbai Monsoons' } });

it('shows the app working on the match being played now', async () => {
  const fetchMock = mockApi({ '/api/matches': () => ({ matches: [match] }), '/api/matches/demo/balls': () => ({ balls }) });
  renderAt('/');
  const chart = await screen.findByRole('region', { name: 'The whole innings on one screen' });
  expect(chart.textContent).toContain('Over 1, 12 runs, 1 wicket');
  within(chart).getByRole('slider').focus();
  await userEvent.keyboard('{End}');
  expect(chart.textContent).toContain('Over 2, 3 runs');

  const ask = screen.getByRole('region', { name: 'Ask, and see the proof' });
  await userEvent.click(within(ask).getByRole('button', { name: 'Who will win?' }));
  expect(ask.textContent).toContain("I don't have that in this match's data.");
  expect(screen.getAllByRole('link', { name: /runs in the next over/ }).map((a) => a.getAttribute('href'))).toEqual(Array(3).fill('/match/demo?tab=predict'));
  expect(fetchMock.mock.calls.filter(([u]) => String(u).includes('/balls'))).toHaveLength(1);
});

it('keeps to the first screen when the start of the innings is no longer kept', async () => {
  mockApi({ '/api/matches': () => ({ matches: [match] }), '/api/matches/demo/balls': () => ({ balls: balls.slice(3) }) });
  renderAt('/');
  expect(await screen.findByRole('link', { name: 'Follow live' })).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'The whole innings on one screen' })).toBeNull();
});
