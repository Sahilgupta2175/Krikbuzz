import { act, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeSocket, makeBall } from './helpers';
import { detail, mockApi, renderAt, summary } from './render';

// axe-core finds structural problems: missing names and labels, bad roles, duplicate ids, heading order...
// jsdom cannot compute rendered colours, so contrast is checked separately from the palette ratios (docs/03 section 3.3).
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
    await screen.findAllByRole('link', { name: /Open match/ });
    expect(await violationsIn(container)).toEqual([]);
  });

  it('the matches page error state has no axe violations', async () => {
    mockApi({ '/api/matches': () => new Response('{}', { status: 500 }) });
    const { container } = renderAt('/');
    await screen.findByRole('alert');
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

  it('every interactive element on the live page has an accessible name', async () => {
    mockApi({ '/api/matches/demo': () => ({ match: detail() }), '/api/matches/demo/balls': () => ({ balls: [] }), '/api/health': () => ({ status: 'ok' }) });
    renderAt('/match/demo');
    await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
    for (const el of [...screen.queryAllByRole('link'), ...screen.queryAllByRole('button')]) {
      expect((el.textContent ?? '').trim() || el.getAttribute('aria-label')).toBeTruthy();
    }
  });
});
