import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../src/stores/auth';
import type { Prediction } from '../src/types/api';
import { FakeSocket, makeBall } from './helpers/socket';
import { goLive, send } from './helpers/live';
import { aUser, apiError, detail, mockApi, renderAt, type Req } from './helpers/render';

const prediction = (over: Partial<Prediction> = {}): Prediction => ({
  id: 1, match_id: 'demo', innings: 1, over: 1, bucket: '6-10', actual_runs: null, points: null, status: 'open', created_at: '2026-12-23T10:00:00.000Z', ...over,
});

let mine: { predictions: Prediction[]; total_points: number };
let onPost: (req: Req) => Response | object;

function api(match = detail()) {
  return mockApi({
    '/api/matches/demo': () => ({ match }),
    '/api/matches/demo/balls': () => ({ balls: [] }),
    '/api/matches/demo/predictions/me': () => mine,
    '/api/matches/demo/predictions': (req) => onPost(req),
    '/api/matches/demo/leaderboard': () => ({ match_id: 'demo', leaderboard: [] }),
    '/api/health': () => ({ status: 'ok' }),
  });
}
const bucket = (label: string) => screen.getByText(label, { selector: 'button > span' }).closest('button') as HTMLButtonElement;
// Five balls into an over there is nothing left to take back, so a press is sent at once. Undo has its own file.
const oneBallLeft = () => goLive(5);

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  mine = { predictions: [], total_points: 0 };
  onPost = () => ({ prediction: prediction() });
});

describe('Predict tab', () => {
  it('shows a skeleton until the live feed is loaded', async () => {
    api();
    renderAt('/match/demo?tab=predict');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    expect(screen.queryByRole('heading', { name: /How many runs in over/ })).toBeNull();
    await goLive();
    expect(await screen.findByRole('heading', { name: 'How many runs in over 2?' })).toBeTruthy(); // 3 balls bowled: over 1 is next
  });

  it('asks a visitor to log in, and a tap on a bucket sends them to log in and back', async () => {
    api();
    renderAt('/match/demo?tab=predict');
    await goLive();
    expect(screen.getByText(/^Log in to predict/)).toBeTruthy();
    await userEvent.click(bucket('6–10'));
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Create an account' }).getAttribute('href')).toBe('/signup?next=%2Fmatch%2Fdemo%3Ftab%3Dpredict');
  });

  it('saves the pick for the next over and shows it locked in', async () => {
    useAuth.getState().setSession('tok', aUser);
    const requests: unknown[] = [];
    onPost = (req) => {
      requests.push(req.body);
      mine = { predictions: [prediction()], total_points: 0 };
      return { prediction: prediction() };
    };
    api();
    renderAt('/match/demo?tab=predict');
    await oneBallLeft();
    await userEvent.click(bucket('6–10'));

    expect(requests).toEqual([{ bucket: '6-10', innings: 1, over: 1 }]); // the API value, over 0-based
    expect(await screen.findByText(/Locked in: 6–10/)).toBeTruthy();
    expect(bucket('6–10').getAttribute('aria-checked')).toBe('true');
    for (const b of ['0–5', '6–10', '11+']) expect(bucket(b).getAttribute('aria-disabled')).toBe('true'); // can't change it
    expect(document.activeElement).toBe(bucket('6–10')); // `disabled` would throw a keyboard user back to the top of the page
  });

  it('shows what is already predicted for the next over when the page opens', async () => {
    useAuth.getState().setSession('tok', aUser);
    mine = { predictions: [prediction({ over: 1, bucket: '11+' })], total_points: 0 };
    api();
    renderAt('/match/demo?tab=predict');
    await goLive();
    expect(await screen.findByText(/Locked in: 11\+/)).toBeTruthy();
    expect(bucket('11+').getAttribute('aria-checked')).toBe('true');
  });

  it('moves to the following over by itself once the next over has started', async () => {
    useAuth.getState().setSession('tok', aUser);
    mine = { predictions: [prediction({ over: 1, bucket: '11+' })], total_points: 0 };
    api();
    renderAt('/match/demo?tab=predict');
    await goLive();
    await screen.findByText(/Locked in/);

    for (const s of [4, 5, 6]) await send(makeBall(s)); // finishes over 0
    expect(screen.getByRole('heading', { name: 'How many runs in over 2?' })).toBeTruthy();
    await send(makeBall(7)); // first ball of over 1: it is now locked, so the card moves on
    expect(await screen.findByRole('heading', { name: 'How many runs in over 3?' })).toBeTruthy();
    expect(screen.queryByText(/Locked in/)).toBeNull();
    expect(bucket('0–5').getAttribute('aria-disabled')).toBeNull();
  });

  it.each([
    ['OVER_LOCKED', 409, /Over 2 has already started/],
    ['PREDICTION_EXISTS', 409, /already predicted over 2/],
    ['MATCH_COMPLETED', 409, /match has finished/],
    ['RATE_LIMITED', 429, /Slow down/],
  ])('explains %s in plain words', async (code, status, text) => {
    useAuth.getState().setSession('tok', aUser);
    onPost = () => apiError(status, code);
    api();
    renderAt('/match/demo?tab=predict');
    await oneBallLeft();
    await userEvent.click(bucket('0–5'));
    expect((await screen.findByText(text)).closest('[role]')).toBeTruthy();
    expect(bucket('0–5').getAttribute('aria-disabled')).toBeNull(); // can try again
  });

  it('a network failure is an error, not silence', async () => {
    useAuth.getState().setSession('tok', aUser);
    onPost = () => { throw new TypeError('offline'); };
    api();
    renderAt('/match/demo?tab=predict');
    await oneBallLeft();
    await userEvent.click(bucket('0–5'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Check your connection/);
  });

  it('lists my predictions with their results and the points total', async () => {
    useAuth.getState().setSession('tok', aUser);
    mine = {
      total_points: 13,
      predictions: [
        prediction({ id: 3, over: 1 }),
        prediction({ id: 2, over: 0, bucket: '6-10', status: 'scored', actual_runs: 9, points: 10 }),
        prediction({ id: 1, over: 4, bucket: '0-5', status: 'scored', actual_runs: 7, points: 3 }),
        prediction({ id: 9, over: 5, bucket: '11+', status: 'void' }),
      ],
    };
    api();
    renderAt('/match/demo?tab=predict');
    await goLive();
    const list = await screen.findByRole('region', { name: 'Your last overs' });
    const rows = within(list).getAllByRole('listitem').map((r) => r.textContent);
    expect(rows).toEqual(['Over 2 you said 6–10Waiting', 'Over 1 you said 6–10, it went for 9+10', 'Over 5 you said 0–5, it went for 7+3', 'Over 6 you said 11+Not bowled, does not count']);
  });

  it('announces points when an over is scored, only for new results', async () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0); // no waiting before the result is asked for
    useAuth.getState().setSession('tok', aUser);
    const before = prediction({ id: 1, over: 0, status: 'scored', actual_runs: 4, points: 10 });
    mine = { predictions: [prediction({ id: 2, over: 1 }), before], total_points: 10 };
    api();
    renderAt('/match/demo');
    await goLive();
    await screen.findByRole('tab', { name: 'Live' });
    await waitFor(() => expect(screen.queryByText(/You scored/)).toBeNull()); // the old result is not announced again

    mine = {
      total_points: 13,
      predictions: [prediction({ id: 2, over: 1, status: 'scored', actual_runs: 8, points: 3 }), before],
    };
    await send({ type: 'leaderboard', match_id: 'demo', innings: 1, over: 1, actual_runs: 8, leaderboard: [] }); // the server pushes standings
    expect(await screen.findByText('Over 2: 8 runs. You scored +3')).toBeTruthy();
    random.mockRestore();
  });

  // 50 fans asking every 5 seconds filled the server's few database connections
  describe('asks for my predictions only when there is something to learn', () => {
    let asked: () => number;
    const open = async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      useAuth.getState().setSession('tok', aUser);
      const fetchMock = api();
      asked = () => fetchMock.mock.calls.filter(([u]) => String(u).includes('/predictions/me')).length;
      renderAt('/match/demo');
      await goLive();
      await waitFor(() => expect(asked()).toBe(1));
    };
    const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    const overScored = (over: number) => send({ type: 'leaderboard', match_id: 'demo', innings: 1, over, actual_runs: 8, leaderboard: [] });
    afterEach(() => void vi.useRealTimers());

    it('not at all while none is waiting, even when an over is scored', async () => {
      mine = { predictions: [prediction({ over: 0, status: 'scored', actual_runs: 4, points: 10 })], total_points: 10 };
      await open();
      await overScored(1);
      await pass(120_000);
      expect(asked()).toBe(1);
    });

    it('within two seconds after the over I predicted is scored', async () => {
      mine = { predictions: [prediction({ over: 1 })], total_points: 0 };
      await open();
      await overScored(0); // another over
      await pass(2_100);
      expect(asked()).toBe(1);
      await overScored(1);
      await pass(2_100);
      expect(asked()).toBe(2);
    });

    it('now and then while one is waiting, in case the message got lost', async () => {
      mine = { predictions: [prediction({ over: 1 })], total_points: 0 };
      await open();
      await pass(31_000);
      expect(asked()).toBe(2);
    });
  });

  it('tells a fan the match has finished instead of offering buckets', async () => {
    useAuth.getState().setSession('tok', aUser);
    api(detail({ status: 'completed' }));
    renderAt('/match/demo?tab=predict');
    await goLive();
    expect(await screen.findByText('This match has finished.')).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('a 401 from the API logs the fan out', async () => {
    useAuth.getState().setSession('tok', aUser);
    onPost = () => apiError(401, 'UNAUTHENTICATED');
    api();
    renderAt('/match/demo?tab=predict');
    await oneBallLeft();
    await userEvent.click(bucket('0–5'));
    await waitFor(() => expect(useAuth.getState().token).toBeNull());
    expect(await screen.findByText(/Log in again/)).toBeTruthy();
    await act(async () => undefined);
  });
});
