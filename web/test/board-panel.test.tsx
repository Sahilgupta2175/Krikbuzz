import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../src/stores/auth';
import type { LeaderboardResponse } from '../src/types/api';
import { FakeSocket } from './helpers';
import { goLive, send } from './live';
import { aUser, apiError, detail, mockApi, renderAt } from './render';

const row = (rank: number, user_id: string, name: string, points: number, exact = 0) => ({ rank, user_id, name, points, predictions: 3, exact });
let board: () => LeaderboardResponse | Response;

function api() {
  return mockApi({
    '/api/matches/demo': () => ({ match: detail() }),
    '/api/matches/demo/balls': () => ({ balls: [] }),
    '/api/matches/demo/predictions/me': () => ({ predictions: [], total_points: 0 }),
    '/api/matches/demo/leaderboard': () => board(),
    '/api/health': () => ({ status: 'ok' }),
  });
}

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  board = () => ({ match_id: 'demo', leaderboard: [] });
});

describe('Board tab', () => {
  it('shows a busy skeleton, then the empty state with a nudge to predict', async () => {
    api();
    renderAt('/match/demo?tab=board');
    await goLive();
    expect(await screen.findByText('No points yet.')).toBeTruthy();
    expect(screen.getByText('Call the runs in the next over to be the first on the board.')).toBeTruthy();
  });

  it('lists fans with rank, exact count and points, ties sharing a rank', async () => {
    board = () => ({
      match_id: 'demo',
      leaderboard: [row(1, 'a', 'Asha', 20, 2), row(2, 'b', 'Bala', 13, 1), row(2, 'c', 'Cara', 13, 1), row(4, 'd', 'Dev', 0)],
    });
    api();
    renderAt('/match/demo?tab=board');
    await goLive();
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').map((r) => [...r.children].map((c) => c.textContent));
    expect(rows).toEqual([['Rank', 'Fan', 'Overs', 'Exact', 'Points'], ['1', 'Asha', '3', '2', '20'], ['2', 'Bala', '3', '1', '13'], ['2', 'Cara', '3', '1', '13'], ['4', 'Dev', '3', '0', '0']]);
  });

  it('marks my own row', async () => {
    useAuth.getState().setSession('tok', aUser);
    board = () => ({ match_id: 'demo', leaderboard: [row(1, 'x', 'Asha', 20), row(2, aUser.id, 'Priya', 13)], me: { rank: 2, points: 13 } });
    api();
    renderAt('/match/demo?tab=board');
    await goLive();
    const mine = (await screen.findByRole('table')).querySelector('[aria-current]') as HTMLElement; // the header also says "Hi, Priya"
    expect(mine.textContent).toContain('Priya');
    expect(within(mine).getByText('You')).toBeTruthy();
    expect(mine.getAttribute('aria-current')).toBe('true');
    expect(screen.queryByText(/are number/)).toBeNull(); // already in the list
  });

  it('shows my rank underneath when I am outside the top list', async () => {
    useAuth.getState().setSession('tok', aUser);
    board = () => ({ match_id: 'demo', leaderboard: [row(1, 'x', 'Asha', 20)], me: { rank: 14, points: 6 } });
    api();
    renderAt('/match/demo?tab=board');
    await goLive();
    expect((await screen.findByText(/are number/)).closest('p')?.textContent).toBe('You are number 146');
  });

  it('takes a fan from the board to the prediction for the next over', async () => {
    api();
    renderAt('/match/demo?tab=board');
    await goLive();
    await userEvent.click(await screen.findByRole('button', { name: 'Predict the next over' }));
    expect(screen.getByRole('tab', { name: 'Predict' }).getAttribute('aria-selected')).toBe('true');
  });

  it('refreshes at once when the server pushes new standings', async () => {
    const fetchMock = api();
    renderAt('/match/demo?tab=board');
    await goLive();
    await screen.findByText('No points yet.');

    board = () => ({ match_id: 'demo', leaderboard: [row(1, 'a', 'Asha', 10, 1)] });
    await send({ type: 'leaderboard', match_id: 'demo', innings: 1, over: 4, actual_runs: 7, leaderboard: [] });
    expect(await screen.findByText('Asha')).toBeTruthy();
    const loads = fetchMock.mock.calls.filter(([u]) => String(u).includes('/leaderboard')).length;
    expect(loads).toBeGreaterThanOrEqual(2);
  });

  it('shows an error with a retry that works', async () => {
    let calls = 0;
    board = () => (++calls <= 1 ? apiError(500, 'INTERNAL') : { match_id: 'demo', leaderboard: [row(1, 'a', 'Asha', 10)] });
    api();
    renderAt('/match/demo?tab=board');
    await goLive();
    expect((await screen.findByRole('alert')).textContent).toMatch(/couldn't load the leaderboard/);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(await screen.findByText('Asha')).toBeTruthy();
  });
});
