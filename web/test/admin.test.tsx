import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../src/stores/auth';
import { aUser, apiError, mockApi, renderAt, summary, type Req } from './helpers/render';

const FINAL = summary({ id: 'final-2026', title: 'Final', is_demo: false, status: 'scheduled', team_a: 'Chennai Cyclones', team_b: 'Kolkata Comets', score: null });
const OVER = summary({ id: 'old', is_demo: false, status: 'completed', team_a: 'Pune Panthers', team_b: 'Goa Gladiators' });
let running: boolean;
let sent: unknown[];
let onRun: (req: Req) => Response | object;

beforeEach(() => {
  running = false;
  sent = [];
  onRun = (req) => {
    const { action } = req.body as { action: string };
    if (action !== 'step') running = action === 'start';
    return { match_id: 'final-2026', running, balls_added: (req.body as { balls?: number }).balls ?? 0 };
  };
});

function open(role: 'admin' | 'fan' | null = 'admin') {
  if (role) useAuth.getState().setSession('tok', { ...aUser, role });
  mockApi({
    '/api/matches': () => ({ matches: [summary(), FINAL, OVER] }),
    '/api/status': () => ({ status: 'ok', uptime_s: 7300, db: true, ws_clients: 3, version: 'abc123', simulator: { demo: { running: true, last_ball_age_ms: 2100 }, 'final-2026': { running, last_ball_age_ms: null } } }),
    '/api/matches/final-2026/simulate': (req) => (sent.push(req.body), onRun(req)),
  });
  return renderAt('/admin');
}
const controls = () => screen.findByRole('group', { name: 'Controls for Chennai Cyclones v Kolkata Comets' });
const log = () => screen.getByRole('log', { name: 'Action log' });

describe('match control', () => {
  it('tells a match that has not started from one that is paused', async () => {
    open();
    const row = (await screen.findByText(/Final, scheduled/)).closest('tr') as HTMLElement;
    expect(within(row).getByText('Not started')).toBeTruthy();
    expect(within(row).queryByText('Paused')).toBeNull();
  });

  it('shows the health of the server and what each match is doing', async () => {
    const { container } = open();
    expect((await screen.findByText('All systems working')).closest('[role=status]')?.textContent).toBe('All systems working. Up for 2 hours. 3 fans connected.');
    expect(document.body.textContent).not.toContain('abc123'); // the version stays in GET /api/status
    await controls();
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1).map((r) => r.textContent);
    expect(rows[0]).toContain('Running, ball 2s ago');
    expect(rows[0]).toContain('Always live'); // the demo cannot be paused
    expect(rows[1]).toContain('Not started');
    expect(rows[2]).toContain('Finished');
    const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(violations.map((v) => v.id)).toEqual([]);
  });

  it('starts, pauses and bowls, and writes down each thing it did', async () => {
    open();
    await userEvent.click(within(await controls()).getByRole('button', { name: 'Start' }));
    expect(await within(log()).findByText('Simulation started, Chennai Cyclones v Kolkata Comets')).toBeTruthy();
    await userEvent.click(await within(await controls()).findByRole('button', { name: 'Pause' }));
    await within(log()).findByText('Simulation paused, Chennai Cyclones v Kolkata Comets');
    await userEvent.click(within(await controls()).getByRole('button', { name: 'Bowl six' }));
    await within(log()).findByText('Bowled 6 balls, Chennai Cyclones v Kolkata Comets');
    expect(sent).toEqual([{ action: 'start' }, { action: 'stop' }, { action: 'step', balls: 6 }]);
  });

  it('a refused command is written down as failed', async () => {
    onRun = () => apiError(409, 'NOT_DRIVER');
    open();
    await userEvent.click(within(await controls()).getByRole('button', { name: 'Bowl a ball' }));
    await waitFor(() => expect(log().textContent).toContain('Failed: NOT_DRIVER (Chennai Cyclones v Kolkata Comets)'));
  });

  it.each([
    ['a visitor', null, 'Log in', '/login?next=%2Fadmin'],
    ['a fan', 'fan' as const, 'Back to matches', '/'],
  ])('is closed to %s, and asks the server for nothing', async (_who, role, name, href) => {
    open(role);
    expect(await screen.findByText('This page is for the scorer.')).toBeTruthy();
    expect(within(screen.getByRole('main')).getByRole('link', { name }).getAttribute('href')).toBe(href);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('only an admin sees the way in', async () => {
    open('fan');
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
  });
});

describe('when a page breaks', () => {
  it('shows a way out instead of a blank screen', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React reports the error it caught
    mockApi({ '/api/matches': () => ({ matches: [{ id: 'broken', status: 'live' }] }) });
    renderAt('/');
    expect((await screen.findByRole('alert')).textContent).toContain('This page stopped working.');
    expect(screen.getByRole('button', { name: 'Load again' })).toBeTruthy();
    vi.restoreAllMocks();
  });
});
