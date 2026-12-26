import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../src/stores/auth';
import { FakeSocket, makeBall } from './helpers/socket';
import { goLive, send } from './helpers/live';
import { aUser, detail, mockApi, renderAt } from './helpers/render';

let sent: unknown[] = [];
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const press = (range: string) => act(async () => void fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${range.replace('+', '\\+')}`) })));

async function open(ballsBowled: number, path = '/match/demo?tab=predict') {
  const view = renderAt(path);
  await goLive(ballsBowled);
  await wait(0); // the fan's own predictions arrive
  return view;
}

beforeEach(() => {
  sent = [];
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.useFakeTimers({ shouldAdvanceTime: true });
  useAuth.getState().setSession('tok', aUser);
  mockApi({
    '/api/matches/demo': () => ({ match: detail() }),
    '/api/matches/demo/balls': () => ({ balls: [] }),
    '/api/matches/demo/predictions/me': () => ({ predictions: sent.map((b, id) => ({ ...(b as object), id, status: 'open' })), total_points: 0 }),
    '/api/matches/demo/predictions': (req) => (sent.push(req.body), { prediction: {} }),
    '/api/matches/demo/leaderboard': () => ({ match_id: 'demo', leaderboard: [] }),
    '/api/health': () => ({ status: 'ok' }),
  });
});
afterEach(() => vi.useRealTimers());

const PICK = { bucket: '6-10', innings: 1, over: 1 };

describe('three seconds to take a prediction back', () => {
  it('waits, then sends once', async () => {
    await open(2);
    await press('6–10');
    expect(screen.getByText('Locking in 6–10')).toBeTruthy();
    await wait(2900);
    expect(sent).toEqual([]);
    await wait(200);
    expect(sent).toEqual([PICK]);
    expect(await screen.findByText(/^Locked in: 6–10\. You get your points/)).toBeTruthy();
  });

  it('Undo sends nothing', async () => {
    await open(2);
    await press('6–10');
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Undo' })));
    await wait(5000);
    expect(sent).toEqual([]);
    expect(screen.queryByText(/^Locking in/)).toBeNull();
  });

  it('another range moves the choice and starts the time again', async () => {
    await open(2);
    await press('0–5');
    await wait(2000);
    await press('6–10');
    await wait(2000);
    expect(sent).toEqual([]);
    await wait(1100);
    expect(sent).toEqual([PICK]);
  });

  it('with one ball left it is sent at once', async () => {
    await open(5);
    await press('6–10');
    await wait(0);
    expect(sent).toEqual([PICK]);
  });

  // The next innings starts with the next ball, 2 to 2.8 s later. Three seconds of waiting would lose the prediction.
  it.each([
    ['the last over', { over: 19, ball_in_over: 6 }, { legal_balls: 120, overs: '20.0' }],
    ['all out', { over: 15, ball_in_over: 3, wicket: true }, { legal_balls: 93, overs: '15.3', wickets: 10 }],
  ])('after the last ball of an innings (%s) it is sent at once, for the next innings', async (_how, ball, score) => {
    await open(2);
    const last = makeBall(3);
    await send({ ...last, ...ball, score: { ...last.score, ...score } });
    expect(screen.getByText(/^Next innings\. Closes with the next ball\./)).toBeTruthy();
    await press('6–10');
    await wait(0);
    expect(sent).toEqual([{ bucket: '6-10', innings: 2, over: 0 }]);
  });

  it('a choice for the next innings is sent when this one ends', async () => {
    await open(2);
    const last = makeBall(3);
    await send({ ...last, over: 19, ball_in_over: 4, score: { ...last.score, legal_balls: 118, overs: '19.4' } });
    await press('6–10');
    await wait(100);
    expect(sent).toEqual([]);
    await send({ ...makeBall(4), over: 19, ball_in_over: 5, wicket: true, score: { ...last.score, legal_balls: 119, overs: '19.5', wickets: 10 } });
    await wait(10);
    expect(sent).toEqual([{ bucket: '6-10', innings: 2, over: 0 }]);
  });

  it('a wide as the first ball of an over leaves six balls, so there is time to undo', async () => {
    await open(6);
    await send(makeBall(7, { over: 1, ball_in_over: 1, legal: false, extras: 1, extra_type: 'wide', score: makeBall(6).score }));
    expect(screen.getByText(/^Closes in 6 balls\./)).toBeTruthy();
    await press('6–10');
    await wait(1000);
    expect(sent).toEqual([]);
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
  });

  it('the short card on Live offers nothing until the balls are here: only they say which over is next', async () => {
    renderAt('/match/demo');
    await wait(500);
    expect(await screen.findByRole('group', { name: 'Loading the next over' })).toBeTruthy();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    await goLive(2);
    expect(screen.getByRole('heading', { name: 'How many runs in over 2?' })).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });

  it('the last ball of the over ends the wait', async () => {
    await open(4);
    await press('6–10');
    await send(makeBall(5));
    await send(makeBall(6));
    await wait(10);
    expect(sent).toEqual([PICK]);
  });

  it.each([
    ['opening another section', async () => void fireEvent.click(screen.getByRole('tab', { name: 'Chat' }))],
    ['leaving the page', async (view: Awaited<ReturnType<typeof open>>) => view.unmount()],
    [
      'putting the app in the background',
      async () => {
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
        document.dispatchEvent(new Event('visibilitychange'));
        vi.restoreAllMocks();
      },
    ],
  ])('%s means the choice stands', async (_what, leave) => {
    const view = await open(2);
    await press('6–10');
    await act(() => leave(view));
    await wait(0);
    expect(sent).toEqual([PICK]);
    await wait(5000);
    expect(sent).toHaveLength(1);
  });

  it('the arrow keys look, they never choose', async () => {
    await open(2);
    const first = screen.getByRole('radio', { name: /^0–5/ });
    first.focus();
    await act(async () => void fireEvent.keyDown(first, { key: 'ArrowRight' }));
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: /^6–10/ }));
    await wait(5000);
    expect(sent).toEqual([]);
  });
});
