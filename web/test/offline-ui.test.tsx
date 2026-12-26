import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatClock, formatWhen } from '../src/lib/format';
import { loadMatchesSnapshot, loadMatchSnapshot, saveMatchesSnapshot, saveMatchSnapshot } from '../src/lib/offline-snapshot';
import type { InningsSummary } from '../src/types/api';
import { FakeSocket, makeBall } from './helpers/socket';
import { goLive, send } from './helpers/live';
import { apiError, detail, mockApi, renderAt, summary } from './helpers/render';

const SAVED_AT = new Date(2026, 11, 22, 20, 14).getTime();
const AT = formatWhen(SAVED_AT); // the date is added on any other day
const recap: InningsSummary = { text: 'Delhi Dynamos made 150/9 in 20.0 overs.', highlights: ['one', 'two', 'three'], source: 'template' };
const balls = (n: number) => Array.from({ length: n }, (_, i) => makeBall(i + 1, { commentary: i === n - 1 ? 'Saved line.' : null }));

let onLine: ReturnType<typeof vi.spyOn>;
const setOnline = (v: boolean) => onLine.mockReturnValue(v);
const noNetwork = () => Promise.reject(new TypeError('Failed to fetch'));

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  onLine = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

describe('opening a match with no network and a saved scorecard', () => {
  beforeEach(() => {
    saveMatchSnapshot(
      detail({ innings: [{ ...detail().innings[0]!, status: 'completed', summary: recap }] }),
      balls(5),
      SAVED_AT,
    );
    setOnline(false);
    mockApi({ '/api/matches/demo': noNetwork });
  });

  it('shows the banner with the saved time, the saved score, the saved balls and the Offline status', async () => {
    renderAt('/match/demo');
    expect(await screen.findByText(`You're offline. Showing the scorecard saved at ${AT}.`)).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Current score' })).getByText('5 for 0')).toBeTruthy(); // the last saved ball's score, not the match's older one
    expect(within(screen.getByRole('log', { name: 'Ball-by-ball feed' })).getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByText('Saved line.')).toBeTruthy();
    expect(screen.getAllByText('Offline')[0]).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Innings summary' })).toBeTruthy(); // the saved recap comes along
  });

  it('is read only: no tabs to predict, chat or ask, and no live connection is attempted', async () => {
    renderAt('/match/demo');
    await screen.findByText(/You're offline/);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Predict' })).toBeNull();
    expect(FakeSocket.all).toHaveLength(0);
  });

  it('says "Back online. Catching up." while it asks again once the network returns, then goes live by itself', async () => {
    let up = false;
    mockApi({
      '/api/matches/demo': () => (up ? { match: detail() } : noNetwork()),
      '/api/matches/demo/balls': () => ({ balls: [] }),
      '/api/health': () => ({ status: 'ok' }),
    });
    renderAt('/match/demo');
    await screen.findByText(/You're offline/);
    // the page was opened already offline, so it never saw an "offline" event: only "online" will come

    up = true;
    setOnline(true);
    await act(async () => void window.dispatchEvent(new Event('online')));
    // the live page replaces the saved one: tabs appear and the offline banner is gone
    expect(await screen.findByRole('tablist')).toBeTruthy();
    expect(screen.queryByText(/Showing the scorecard/)).toBeNull();
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
  });
});

describe('the network is up but the server does not answer', () => {
  it('says so, with the saved time and a way to try again that works', async () => {
    saveMatchSnapshot(detail(), balls(3), SAVED_AT);
    let calls = 0;
    mockApi({
      '/api/matches/demo': () => (++calls <= 2 ? apiError(503, 'UNAVAILABLE') : { match: detail() }),
      '/api/matches/demo/balls': () => ({ balls: [] }),
      '/api/health': () => ({ status: 'ok' }),
    });
    renderAt('/match/demo');
    expect(await screen.findByText(`We can't reach the server. Showing the scorecard saved at ${AT}.`)).toBeTruthy();
    expect(screen.getAllByText("Can't connect")[0]).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Try now' }));
    expect(await screen.findByRole('tablist')).toBeTruthy();
  });
});

describe('the server comes back by itself', () => {
  it('a saved scorecard turns live on its own, without a click, within 10 seconds of the server answering again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      saveMatchSnapshot(detail(), balls(3), SAVED_AT);
      let up = false;
      mockApi({
        '/api/matches/demo': () => (up ? { match: detail() } : apiError(503, 'UNAVAILABLE')),
        '/api/matches/demo/balls': () => ({ balls: [] }),
        '/api/health': () => ({ status: 'ok' }),
      });
      renderAt('/match/demo');
      await screen.findByText(/We can't reach the server/);
      await act(async () => void (await vi.advanceTimersByTimeAsync(9_000)));
      expect(screen.queryByRole('tablist')).toBeNull(); // not yet: it asks every 10 seconds, and the server is still down

      up = true;
      await act(async () => void (await vi.advanceTimersByTimeAsync(2_000)));
      expect(await screen.findByRole('tablist')).toBeTruthy();
      expect(screen.queryByText(/Showing the scorecard/)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('opening a match with no network and nothing saved', () => {
  it('explains that, instead of a bare error', async () => {
    setOnline(false);
    mockApi({ '/api/matches/demo': noNetwork });
    renderAt('/match/demo');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe("You're offline, and this match isn't saved on this device yet. Open it once while online and it will be here next time.Try again");
  });

  it('a damaged saved entry counts as nothing saved', async () => {
    localStorage.setItem('krikbuzz:v1:match:demo', '{"saved_at": 1, "match": ');
    setOnline(false);
    mockApi({ '/api/matches/demo': noNetwork });
    renderAt('/match/demo');
    expect((await screen.findByRole('alert')).textContent).toMatch(/isn't saved on this device/);
  });

  it('a saved scorecard for another match is not shown', async () => {
    saveMatchSnapshot(detail({ id: 'final-2026' }), balls(2), SAVED_AT);
    setOnline(false);
    mockApi({ '/api/matches/demo': noNetwork });
    renderAt('/match/demo');
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('a match that does not exist still says so, even with a saved scorecard', async () => {
    saveMatchSnapshot(detail(), balls(2), SAVED_AT);
    mockApi({ '/api/matches/demo': () => apiError(404, 'MATCH_NOT_FOUND') });
    renderAt('/match/demo');
    expect(await screen.findByText('Match not found')).toBeTruthy();
  });
});

describe('saving the scorecard while watching', () => {
  it('keeps the match and its balls on this device', async () => {
    mockApi({ '/api/matches/demo': () => ({ match: detail() }), '/api/matches/demo/balls': () => ({ balls: [] }), '/api/health': () => ({ status: 'ok' }) });
    renderAt('/match/demo');
    await goLive(20);
    await waitFor(() => expect(loadMatchSnapshot('demo')?.balls.map((b) => b.seq)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1)), { timeout: 4000 });
    expect(loadMatchSnapshot('demo')?.match.id).toBe('demo');
  });

  it('a later, empty page load does not wipe a saved scorecard', async () => {
    saveMatchSnapshot(detail(), balls(4), SAVED_AT);
    mockApi({ '/api/matches/demo': () => ({ match: detail() }), '/api/matches/demo/balls': () => ({ balls: [] }), '/api/health': () => ({ status: 'ok' }) });
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 700)); // past the save delay, with no balls yet
    expect(loadMatchSnapshot('demo')?.balls).toHaveLength(4);
    expect(loadMatchSnapshot('demo')?.saved_at).toBe(SAVED_AT);
  });
});

describe('losing the connection while the page is open', () => {
  it('shows the offline banner with the time of the last update, then "Back online. Catching up.", then neither once live', async () => {
    mockApi({ '/api/matches/demo': () => ({ match: detail() }), '/api/matches/demo/balls': () => ({ balls: [] }), '/api/health': () => ({ status: 'ok' }) });
    renderAt('/match/demo');
    await goLive(3);
    expect(screen.queryByText(/Showing the scorecard/)).toBeNull();

    const lastUpdate = formatClock(Date.now());
    setOnline(false);
    await act(async () => void window.dispatchEvent(new Event('offline')));
    expect(await screen.findByText(`You're offline. Showing the scorecard saved at ${lastUpdate}.`)).toBeTruthy();
    expect(screen.getAllByText('Offline')[0]).toBeTruthy();

    // the network comes back and the page connects again, without waiting for the old socket to report a close
    setOnline(true);
    await act(async () => void window.dispatchEvent(new Event('online')));
    expect(await screen.findByText('Back online. Catching up.')).toBeTruthy();
    expect(screen.queryByText(/You're offline/)).toBeNull();

    await waitFor(() => expect(FakeSocket.all).toHaveLength(2));
    await act(async () => FakeSocket.last.open());
    await send({ type: 'replay_complete', match_id: 'demo', last_seq: 3 });
    await waitFor(() => expect(screen.queryByText('Back online. Catching up.')).toBeNull());
    expect(screen.getByText('Live', { selector: 'p[role="status"] span' })).toBeTruthy();
  });

  it('a plain reconnect with no offline moment never claims "Back online"', async () => {
    mockApi({ '/api/matches/demo': () => ({ match: detail() }), '/api/matches/demo/balls': () => ({ balls: [] }), '/api/health': () => ({ status: 'ok' }) });
    renderAt('/match/demo');
    await goLive(3);
    await act(async () => FakeSocket.last.drop());
    expect((await screen.findAllByText('Reconnecting')).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Back online/)).toBeNull();
    expect(screen.queryByText(/You're offline/)).toBeNull();
  });
});

describe('the matches page', () => {
  it('shows the list saved on this device, with its time, when the network is gone', async () => {
    saveMatchesSnapshot([summary(), summary({ id: 'final-2026', status: 'completed', team_a: 'Pune Panthers', team_b: 'Goa Gladiators' })], SAVED_AT);
    setOnline(false);
    mockApi({ '/api/matches': noNetwork });
    renderAt('/');
    expect(await screen.findByText(`You're offline. Showing the scorecard saved at ${AT}.`)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open the match: Mumbai Monsoons v Delhi Dynamos' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Pune v Goa/ })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('saves the list each time it loads', async () => {
    mockApi({ '/api/matches': () => ({ matches: [summary()] }) });
    renderAt('/');
    await screen.findByRole('link', { name: /Open the match/ });
    expect(loadMatchesSnapshot()?.matches).toEqual([summary()]);
  });

  it('with nothing saved, offline says how to get something saved', async () => {
    setOnline(false);
    mockApi({ '/api/matches': noNetwork });
    renderAt('/');
    expect((await screen.findByRole('alert')).textContent).toMatch(/offline. Open the app once while online/);
  });

  it('a server error with a saved list shows the list and the "can\'t reach the server" note', async () => {
    saveMatchesSnapshot([summary()], SAVED_AT);
    mockApi({ '/api/matches': () => apiError(500, 'INTERNAL') });
    renderAt('/');
    expect(await screen.findByText(`We can't reach the server. Showing the scorecard saved at ${AT}.`)).toBeTruthy();
  });
});
