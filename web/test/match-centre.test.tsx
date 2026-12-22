import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Ball } from '../src/types/api';
import { FakeSocket, makeBall } from './helpers';
import { apiError, detail, mockApi, renderAt } from './render';

const send = async (msg: unknown) => {
  await act(async () => {
    FakeSocket.last.send(msg);
    for (let i = 0; i < 30; i++) await Promise.resolve();
  });
};
const open = async () => act(async () => FakeSocket.last.open());
const replayComplete = (last: number) => send({ type: 'replay_complete', match_id: 'demo', last_seq: last });

const feed = () => screen.getByRole('log', { name: 'Ball-by-ball feed' });
const connection = () => screen.getAllByRole('status').find((el) => /Live|Connecting|Reconnecting|Catching|Offline|Can't connect/.test(el.textContent ?? '') && !el.className.includes('sr-only')) as HTMLElement;
const announcer = () => document.querySelector('[aria-live="polite"][aria-atomic="true"]') as HTMLElement;

function routes(opts: { match?: object; balls?: Ball[] } = {}) {
  return mockApi({
    '/api/matches/demo': () => ({ match: opts.match ?? detail() }),
    '/api/matches/demo/balls': () => ({ balls: opts.balls ?? [] }),
    '/api/health': () => ({ status: 'ok' }),
  });
}

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
});

describe('Match centre (S2)', () => {
  it('shows skeletons while the match loads, then connects with the right since', async () => {
    routes({ match: detail({ last_seq: 200 }) });
    renderAt('/match/demo');
    expect(screen.getByLabelText('Loading the match')).toBeTruthy();
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    // only the last 60 balls are loaded when opening a long match
    expect(FakeSocket.last.url).toBe('ws://localhost:8080/ws?matchId=demo&since=140');
  });

  it('shows the score from the match until the first live ball, then the live score', async () => {
    routes();
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    expect(screen.getByText('3/0')).toBeTruthy(); // from the match summary
    expect(screen.getByText('Mumbai Monsoons', { exact: false })).toBeTruthy();
    expect(screen.getByLabelText('Loading the ball-by-ball feed')).toBeTruthy();

    await open();
    for (const s of [1, 2, 3]) await send(makeBall(s));
    await replayComplete(3);
    await send(makeBall(4, { score: { ...makeBall(4).score, runs: 9, wickets: 1, overs: '0.4', run_rate: 13.5 } }));

    expect(await screen.findByText('9/1')).toBeTruthy();
    expect(screen.getByText('(0.4)')).toBeTruthy();
    expect(screen.getByText('CRR 13.50')).toBeTruthy();
    expect(within(connection()).getByText('Live')).toBeTruthy();
  });

  it('lists balls newest first with a chip, who bowled to whom, and a description', async () => {
    routes();
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    await open();
    await send(makeBall(1, { runs_bat: 1 }));
    await send(makeBall(2, { runs_bat: 4 }));
    await send(makeBall(3, { runs_bat: 0 }));
    await replayComplete(3);

    const items = within(feed()).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]?.textContent).toContain('0.3');
    expect(items[0]?.textContent).toContain('No run');
    expect(items[1]?.textContent).toContain('FOUR');
    expect(items[2]?.textContent).toContain('T. Patkar to A. Rao');
    expect(within(feed()).getByRole('img', { name: 'FOUR' })).toBeTruthy();
  });

  it('shows the current over as chips', async () => {
    routes();
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    await open();
    for (const s of [1, 2, 3, 4, 5, 6, 7, 8]) await send(makeBall(s));
    await replayComplete(8);
    const strip = screen.getByRole('region', { name: 'Over 2' });
    expect(within(strip).getAllByRole('listitem')).toHaveLength(2); // balls 7 and 8 are in the second over
  });

  it('shows target and required rate in a chase', async () => {
    routes();
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    await open();
    await send(makeBall(1, { innings: 2, score: { innings: 2, runs: 150, wickets: 4, overs: '17.3', legal_balls: 105, run_rate: 8.57, target: 168, required_run_rate: 7.2 } }));
    await replayComplete(1);
    expect(await screen.findByText(/Target 168 · RRR 7\.20/)).toBeTruthy();
  });

  it('announces only key moments to screen readers', async () => {
    routes();
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    await open();
    await send(makeBall(1));
    await send(makeBall(2, { runs_bat: 6 }));
    expect(announcer().textContent).toBe('');

    await send(makeBall(3, { wicket: true, dismissal: 'caught', runs_bat: 0, batter: 'A. Rao' }));
    expect(announcer().textContent).toMatch(/^Wicket! A\. Rao is caught\. /);

    await send(makeBall(4));
    expect(announcer().textContent).toMatch(/^Wicket! /); // an ordinary ball does not change it
  });

  it('shows Reconnecting, then catches up on the missed balls and says so', async () => {
    routes();
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    await open();
    for (const s of [1, 2, 3]) await send(makeBall(s));
    await replayComplete(3);

    await act(async () => FakeSocket.last.drop());
    expect(within(connection()).getByText('Reconnecting…')).toBeTruthy();
    // the last score stays on screen while we wait
    expect(screen.getByText('3/0')).toBeTruthy();

    await waitFor(() => expect(FakeSocket.all).toHaveLength(2), { timeout: 3000 });
    expect(FakeSocket.last.url).toContain('since=3'); // asks only for what it missed
    await open();
    expect(within(connection()).getByText('Catching up…')).toBeTruthy();
    for (const s of [4, 5]) await send(makeBall(s));
    await replayComplete(5);

    expect(within(connection()).getByText('Live')).toBeTruthy();
    expect(await screen.findByText('Caught up 2 balls')).toBeTruthy();
    expect(within(feed()).getAllByRole('listitem')).toHaveLength(5); // nothing lost, nothing repeated
  });

  it('shows the measured ping when live', async () => {
    routes();
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    await open();
    await replayComplete(0);
    expect(await screen.findByTitle('Round-trip time to the server')).toBeTruthy();
  });

  it('shows an error when the server says the match does not exist', async () => {
    routes();
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    await act(async () => FakeSocket.last.drop(4404));
    expect((await screen.findByRole('alert')).textContent).toMatch(/does not exist/);
    expect(within(connection()).getByText("Can't connect")).toBeTruthy();
  });

  it('shows the empty state when there are no balls yet', async () => {
    routes({ match: detail({ last_seq: 0, score: null, current_innings: 0, innings: [] }) });
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    await open();
    await replayComplete(0);
    expect(await screen.findByText('Waiting for the first ball…')).toBeTruthy();
    expect(screen.getByText('Waiting for the first ball')).toBeTruthy(); // the score header says it too
  });

  it('says "Match not found" for an unknown match and offers a way back', async () => {
    mockApi({ '/api/matches/nope': () => apiError(404, 'MATCH_NOT_FOUND') });
    renderAt('/match/nope');
    expect(await screen.findByText('Match not found')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'All matches' }).getAttribute('href')).toBe('/');
    expect(FakeSocket.all).toHaveLength(0);
  });

  it('shows an error banner with retry when the match cannot be loaded', async () => {
    let calls = 0;
    // the first request and its one automatic retry fail; the fan's own retry succeeds
    mockApi({ '/api/matches/demo': () => (++calls <= 2 ? apiError(500, 'INTERNAL') : { match: detail() }), '/api/matches/demo/balls': () => ({ balls: [] }), '/api/health': () => ({ status: 'ok' }) });
    renderAt('/match/demo');
    expect((await screen.findByRole('alert')).textContent).toMatch(/couldn't load this match/);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('closes the socket when the page is left', async () => {
    routes();
    const { unmount } = renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    const socket = FakeSocket.last;
    unmount();
    expect(socket.closeCalled).toBe(true);
  });
});

describe('AI commentary in the feed', () => {
  beforeEach(() => {
    FakeSocket.reset();
    vi.stubGlobal('WebSocket', FakeSocket);
    routes();
  });

  it('replaces the plain description with the commentary line when it arrives, and marks AI-written lines', async () => {
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    await open();
    await send(makeBall(1));
    await send(makeBall(2, { runs_bat: 4 }));
    await replayComplete(2);
    expect(within(feed()).getByText('FOUR')).toBeTruthy();

    await send({ type: 'commentary', match_id: 'demo', seq: 2, text: 'Cracked through the covers.', source: 'llm' });
    const line = within(feed()).getByText(/Cracked through the covers\./);
    expect(line.textContent).toContain('AI');
    expect(line.querySelector('.sr-only')?.textContent).toBe(' (AI-written)');
    expect(within(feed()).queryByText('FOUR')).toBeNull();
  });

  it('shows a template line without the AI mark', async () => {
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    await open();
    await send(makeBall(1));
    await replayComplete(1);
    await send({ type: 'commentary', match_id: 'demo', seq: 1, text: 'Pushed into the gap, they take 1.', source: 'template' });
    const line = within(feed()).getByText('Pushed into the gap, they take 1.');
    expect(line.textContent).not.toContain('AI');
  });

  it('a commentary message for a ball that has not arrived is ignored', async () => {
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    await open();
    await send(makeBall(1));
    await replayComplete(1);
    await send({ type: 'commentary', match_id: 'demo', seq: 77, text: 'Ghost line.', source: 'llm' });
    expect(within(feed()).queryByText('Ghost line.')).toBeNull();
  });
});
