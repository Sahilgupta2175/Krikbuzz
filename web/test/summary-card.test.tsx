import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InningsItem, InningsSummary } from '../src/types/api';
import { FakeSocket } from './helpers';
import { goLive, send } from './live';
import { detail, mockApi, renderAt } from './render';

const S1: InningsSummary = { text: 'Mumbai Monsoons made 167/6 in 20.0 overs.', highlights: ['A. Rao top scored with 64 off 41 balls', 'K. Mehta took 3 for 28', 'Over 14 was the biggest, going for 19 runs'], source: 'template' };
const innings = (n: number, over: Partial<InningsItem> = {}): InningsItem => ({
  ...detail().innings[0]!, number: n, innings: n, status: 'completed', runs: 167, wickets: 6, overs: '20.0', ...over,
});

let match: ReturnType<typeof detail>;
let fetches: number;
beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  fetches = 0;
  match = detail();
});

async function open() {
  mockApi({
    '/api/matches/demo': () => {
      fetches += 1;
      return { match };
    },
    '/api/matches/demo/balls': () => ({ balls: [] }),
    '/api/health': () => ({ status: 'ok' }),
  });
  renderAt('/match/demo');
  await goLive();
}
const card = () => screen.queryByRole('region', { name: 'Innings summary' });

describe('innings summary card', () => {
  it('shows the recap of the latest finished innings: text, three highlights and who batted', async () => {
    match = detail({ innings: [innings(1, { summary: S1 })] });
    await open();
    const c = await screen.findByRole('region', { name: 'Innings summary' });
    expect(within(c).getByRole('heading').textContent).toBe('Innings report');
    expect(within(c).getByText('Mumbai Monsoons 167/6')).toBeTruthy();
    expect(within(c).getByText(S1.text)).toBeTruthy();
    expect(within(c).getAllByRole('listitem').map((li) => li.textContent)).toEqual(S1.highlights);
  });

  it('marks LLM-written recaps as AI, and template ones not', async () => {
    match = detail({ innings: [innings(1, { summary: { ...S1, source: 'llm' } })] });
    await open();
    const c = await screen.findByRole('region', { name: 'Innings summary' });
    expect(within(c).getByRole('heading').textContent).toContain('AI');
    expect(c.querySelector('.sr-only')?.textContent).toBe(' (AI-written)');
  });

  it('template recaps carry no AI mark', async () => {
    match = detail({ innings: [innings(1, { summary: S1 })] });
    await open();
    const c = await screen.findByRole('region', { name: 'Innings summary' });
    expect(within(c).getByRole('heading').textContent).not.toContain('AI');
  });

  it('shows the newest of several, and skips an innings still being played or without a recap yet', async () => {
    match = detail({
      innings: [
        innings(1, { summary: S1 }),
        innings(2, { summary: { ...S1, text: 'Delhi Dynamos made 150/9 in 20.0 overs.' }, batting_team: 'Delhi Dynamos', runs: 150, wickets: 9 }),
        innings(3, { summary: null }), // finished, recap not written yet
        innings(4, { status: 'live', summary: { ...S1, text: 'never shown' } }),
      ],
    });
    await open();
    const c = await screen.findByRole('region', { name: 'Innings summary' });
    expect(within(c).getByText('Delhi Dynamos made 150/9 in 20.0 overs.')).toBeTruthy();
    expect(screen.queryByText('never shown')).toBeNull();
  });

  it('shows nothing when no innings has a recap', async () => {
    match = detail({ innings: [innings(1), innings(2, { status: 'live' })] });
    await open();
    await screen.findByRole('log', { name: 'Ball-by-ball feed' });
    expect(card()).toBeNull();
  });

  it('renders text as plain text, never as HTML', async () => {
    match = detail({ innings: [innings(1, { summary: { ...S1, text: '<img src=x onerror=alert(1)>', highlights: ['<b>x</b>', 'y', 'z'] } })] });
    await open();
    const c = await screen.findByRole('region', { name: 'Innings summary' });
    expect(c.querySelector('img, b')).toBeNull();
    expect(within(c).getByText('<b>x</b>')).toBeTruthy();
  });

  it('re-reads the match when the server announces a new summary, so the card appears without a reload', async () => {
    await open();
    await screen.findByRole('log', { name: 'Ball-by-ball feed' });
    expect(card()).toBeNull();
    const before = fetches;
    match = detail({ innings: [innings(1, { summary: S1 })] });
    await send({ type: 'innings_summary', match_id: 'demo', innings: 1, summary: S1 });
    await waitFor(() => expect(fetches).toBeGreaterThan(before));
    expect(await screen.findByRole('region', { name: 'Innings summary' })).toBeTruthy();
  });
});
