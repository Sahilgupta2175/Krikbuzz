import { act, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeSocket, makeBall } from './helpers/socket';
import userEvent from '@testing-library/user-event';
import { saveMatchSnapshot } from '../src/lib/offline-snapshot';
import { useAuth } from '../src/stores/auth';
import { goLive } from './helpers/live';
import { aUser, detail, mockApi, renderAt, summary } from './helpers/render';

// axe-core finds structural problems: missing names and labels, bad roles, duplicate ids, heading order...
// jsdom cannot compute rendered colours, so contrast is checked separately from the palette ratios.
async function violationsIn(container: HTMLElement) {
  const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  return results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`);
}

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
});

describe('accessibility (M7)', () => {
  it('the matches page has no axe violations', async () => {
    mockApi({ '/api/matches': () => ({ matches: [summary(), summary({ id: 'x', status: 'scheduled', score: null })] }) });
    const { container } = renderAt('/');
    await screen.findAllByRole('link', { name: /Open the match/ });
    expect(await violationsIn(container)).toEqual([]);
  });

  it('the matches page error state has no axe violations', async () => {
    mockApi({ '/api/matches': () => new Response('{}', { status: 500 }) });
    const { container } = renderAt('/');
    await screen.findByRole('alert');
    expect(await violationsIn(container)).toEqual([]);
  });

  it.each([
    ['/', 'Loading matches'],
    ['/match/demo', 'Loading the match'],
    ['/match/demo', 'Loading the ball-by-ball feed'],
    ['/match/demo?tab=chat', 'Loading the chat'],
    ['/match/demo?tab=board', 'Loading the leaderboard'],
  ])('%s while "%s" has no axe violations', async (path, label) => {
    const never = () => new Promise<object>(() => undefined);
    mockApi({
      '/api/matches': never,
      '/api/matches/demo': () => (label === 'Loading the match' ? never() : { match: detail() }),
      '/api/matches/demo/balls': never,
      '/api/matches/demo/chat': never,
      '/api/matches/demo/leaderboard': never,
      '/api/health': () => ({ status: 'ok' }),
    });
    const { container } = renderAt(path);
    await screen.findByLabelText(label);
    expect(await violationsIn(container)).toEqual([]);
  });

  it('the offline scorecard page has no axe violations', async () => {
    const savedAt = new Date(2026, 11, 22, 20, 14).getTime();
    vi.useFakeTimers({ toFake: ['Date'], now: savedAt }); // the page shows the time alone only on the same day
    saveMatchSnapshot(detail(), [makeBall(1), makeBall(2, { runs_bat: 4 }), makeBall(3, { wicket: true, dismissal: 'caught', runs_bat: 0 })], savedAt);
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    mockApi({ '/api/matches/demo': () => Promise.reject(new TypeError('Failed to fetch')) });
    const { container } = renderAt('/match/demo');
    await screen.findByText(/You're offline. Showing the scorecard saved at 20:14/);
    expect(await violationsIn(container)).toEqual([]);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('the live page has no axe violations with an innings summary card (AI-written)', async () => {
    const base = detail().innings[0]!;
    const done = { ...base, number: 1, status: 'completed' as const, summary: { text: 'Mumbai Monsoons made 167/6 in 20.0 overs.', highlights: ['A. Rao top scored with 64 off 41 balls', 'K. Mehta took 3 for 28', 'Over 14 was the biggest, going for 19 runs'] as [string, string, string], source: 'llm' as const } };
    mockApi({
      '/api/matches/demo': () => ({ match: detail({ innings: [done] }) }),
      '/api/matches/demo/balls': () => ({ balls: [] }),
      '/api/health': () => ({ status: 'ok' }),
    });
    const { container } = renderAt('/match/demo');
    await goLive();
    await screen.findByRole('region', { name: 'Innings summary' });
    expect(await violationsIn(container)).toEqual([]);
  });

  it('the live match page has no axe violations, with balls, wicket, extras and a chase', async () => {
    mockApi({
      '/api/matches/demo': () => ({ match: detail() }),
      '/api/matches/demo/balls': () => ({ balls: [] }),
      '/api/health': () => ({ status: 'ok' }),
    });
    const { container } = renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    await act(async () => FakeSocket.last.open());
    const balls = [
      makeBall(1, { runs_bat: 0 }),
      makeBall(2, { runs_bat: 4 }),
      makeBall(3, { runs_bat: 6 }),
      makeBall(4, { wicket: true, dismissal: 'caught', runs_bat: 0 }),
      makeBall(5, { legal: false, extra_type: 'wide', extras: 1, runs_bat: 0 }),
      makeBall(6, { legal: false, extra_type: 'noball', extras: 1, runs_bat: 2 }),
      makeBall(7, { extra_type: 'legbye', extras: 1, runs_bat: 0, score: { innings: 1, runs: 20, wickets: 1, overs: '1.0', legal_balls: 6, run_rate: 20, target: 168, required_run_rate: 7.2 } }),
    ];
    for (const b of balls) await act(async () => { FakeSocket.last.send(b); for (let i = 0; i < 30; i++) await Promise.resolve(); });
    await act(async () => { FakeSocket.last.send({ type: 'replay_complete', match_id: 'demo', last_seq: 7 }); for (let i = 0; i < 30; i++) await Promise.resolve(); });

    await screen.findByRole('log', { name: 'Ball-by-ball feed' });
    expect(await violationsIn(container)).toEqual([]);
  });

  it.each(['predict', 'chat', 'ask', 'board'])('the %s tab has no axe violations, logged in and logged out', async (tab) => {
    const routes = {
      '/api/matches/demo': () => ({ match: detail() }),
      '/api/matches/demo/balls': () => ({ balls: [] }),
      '/api/matches/demo/chat': () => ({ messages: [{ id: 1, match_id: 'demo', user: { id: 'u-1', name: 'Priya' }, text: 'What a shot!', created_at: '2026-12-23T10:00:00.000Z' }] }),
      '/api/matches/demo/ask': () => ({ answer: 'Mumbai are scoring at 8.76 an over.', refused: false, facts_used: [{ key: 'run_rate', label: 'Run rate', value: '8.76' }], as_of_seq: 3 }),
      '/api/matches/demo/leaderboard': () => ({ match_id: 'demo', leaderboard: [{ rank: 1, user_id: 'u-1', name: 'Priya', points: 13, predictions: 2, exact: 1 }], me: { rank: 1, points: 13 } }),
      '/api/matches/demo/predictions/me': () => ({ total_points: 13, predictions: [{ id: 1, match_id: 'demo', innings: 1, over: 0, bucket: '6-10', actual_runs: 9, points: 10, status: 'scored', created_at: '2026-12-23T10:00:00.000Z' }] }),
      '/api/health': () => ({ status: 'ok' }),
    };
    for (const loggedIn of [false, true]) {
      FakeSocket.reset();
      if (loggedIn) useAuth.getState().setSession('tok', aUser);
      mockApi(routes);
      const { container, unmount } = renderAt(`/match/demo?tab=${tab}`);
      await goLive();
      await screen.findByRole('tabpanel');
      await screen.findByRole('heading', { name: /How many runs in over|leads with|You lead|Fan chat|Ask about this match/ });
      expect(await violationsIn(container)).toEqual([]);
      unmount();
    }
  });

  it.each(['/login', '/signup'])('the %s page has no axe violations, including with errors showing', async (path) => {
    mockApi({ '/api/auth/login': () => new Response('{"error":{"code":"INVALID_CREDENTIALS","message":"x"}}', { status: 401 }), '/api/auth/signup': () => new Response('{"error":{"code":"EMAIL_TAKEN","message":"x"}}', { status: 409 }) });
    const { container } = renderAt(path);
    await screen.findByLabelText('Email');
    expect(await violationsIn(container)).toEqual([]);
    for (const [label, value] of [['Email', 'a@b.co'], ['Password', 'a-long-passphrase'], ...(path === '/signup' ? [['Name', 'Priya']] : [])] as const) {
      await userEvent.type(screen.getByLabelText(label, { selector: 'input' }), value);
    }
    await userEvent.click(screen.getByRole('button', { name: path === '/login' ? 'Log in' : 'Create account' }));
    await screen.findByRole('alert');
    expect(await violationsIn(container)).toEqual([]);
  });

  it('every interactive element on the live page has an accessible name', async () => {
    mockApi({ '/api/matches/demo': () => ({ match: detail() }), '/api/matches/demo/balls': () => ({ balls: [] }), '/api/health': () => ({ status: 'ok' }) });
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    for (const el of [...screen.queryAllByRole('link'), ...screen.queryAllByRole('button')]) {
      expect((el.textContent ?? '').trim() || el.getAttribute('aria-label')).toBeTruthy();
    }
  });
});
