import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { useAuth } from '../src/stores/auth';
import { FakeSocket, makeBall } from './helpers/socket';
import { aUser, detail, mockApi, renderAt } from './helpers/render';

const broken = vi.hoisted(() => ({ chat: false, since: false }));
const Bomb = (): never => {
  throw new Error('boom');
};
vi.mock('../src/features/chat/ChatPanel', () => ({ ChatPanel: () => (broken.chat ? <Bomb /> : <p>Chat is back</p>) }));
vi.mock('../src/features/live/SinceYouLeft', () => ({ SinceYouLeft: () => (broken.since ? <Bomb /> : null) }));

const send = (msg: unknown) =>
  act(async () => {
    FakeSocket.last.send(msg);
    for (let i = 0; i < 30; i++) await Promise.resolve();
  });

async function openLive(more: Parameters<typeof mockApi>[0] = {}) {
  mockApi({ '/api/matches/demo': () => ({ match: detail() }), '/api/matches/demo/balls': () => ({ balls: [] }), '/api/health': () => ({ status: 'ok' }), ...more });
  renderAt('/match/demo');
  await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
  await act(async () => FakeSocket.last.open());
  await send(makeBall(1));
  await send({ type: 'replay_complete', match_id: 'demo', last_seq: 1 });
}
const strip = () => screen.getByRole('region', { name: 'Current score' });

beforeEach(() => {
  Object.assign(broken, { chat: false, since: false });
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.spyOn(console, 'error').mockImplementation(() => {}); // React reports every caught crash
});
afterEach(() => vi.mocked(console.error).mockRestore());

it('a crash in one section leaves the score live and the other sections working', async () => {
  broken.chat = true;
  await openLive();
  await userEvent.click(screen.getByRole('tab', { name: 'Chat' }));
  const panel = screen.getByRole('tabpanel', { name: 'Chat' });
  expect(within(panel).getByRole('alert').textContent).toContain('This section stopped working.');
  expect(within(panel).getByRole('button', { name: 'Load again' })).toBeTruthy();

  await send(makeBall(2, { score: { ...makeBall(2).score, runs: 77, wickets: 3 } }));
  expect(strip().textContent).toContain('77/3');
  expect(FakeSocket.all).toHaveLength(1); // the same connection all along

  await userEvent.click(screen.getByRole('tab', { name: 'Live' }));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('log', { name: 'Ball-by-ball feed' })).toBeTruthy();

  broken.chat = false;
  await userEvent.click(screen.getByRole('tab', { name: 'Chat' }));
  expect(screen.getByText('Chat is back')).toBeTruthy(); // coming back tries again
});

it('a crash in the "since you left" card takes nothing else with it', async () => {
  broken.since = true;
  await openLive();
  expect(screen.getByRole('region', { name: 'Current score' })).toBeTruthy();
  expect(screen.getByRole('log', { name: 'Ball-by-ball feed' })).toBeTruthy(); // nobody misses that line: nothing else goes with it
});

// Found in a real browser: the watcher behind "You scored +10" reads the predictions on every section
it('a predictions list the page cannot read does not take the score down', async () => {
  useAuth.getState().setSession('tok', aUser);
  const mine = vi.fn(() => ({ predictions: [null], total_points: 0 }));
  await openLive({ '/api/matches/demo/predictions/me': mine });
  await waitFor(() => expect(mine).toHaveBeenCalled());
  await send(makeBall(2, { score: { ...makeBall(2).score, runs: 77, wickets: 3 } }));
  expect(screen.getByRole('region', { name: 'Current score' }).textContent).toContain('77');
  expect(screen.queryByRole('alert')).toBeNull(); // nothing on this section is missing
});

it('a chat message without its sender does not take the score down', async () => {
  await openLive();
  await send({ type: 'chat', match_id: 'demo', message: { id: 1, match_id: 'demo', text: 'x' } });
  expect(screen.getByRole('region', { name: 'Current score' })).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('a crash outside a section still shows the whole-page message', () => {
  render(
    <MemoryRouter>
      <ErrorBoundary resetKey="/x">
        <Bomb />
      </ErrorBoundary>
    </MemoryRouter>,
  );
  expect(screen.getByRole('alert').textContent).toContain('This page stopped working.');
});
