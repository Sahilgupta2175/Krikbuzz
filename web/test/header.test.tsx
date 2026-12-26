import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../src/stores/auth';
import { useSettings } from '../src/stores/settings';
import { FakeSocket } from './helpers';
import { aUser, detail, mockApi, renderAt, summary } from './render';

const saved = () => (JSON.parse(localStorage.getItem('krikbuzz:v1:settings') ?? 'null') as { state: { theme: string } } | null)?.state.theme;
const account = () => screen.getByRole('button', { name: /^Account/ });

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  useSettings.setState({ theme: 'light' });
  mockApi({
    '/api/matches': () => ({ matches: [summary()] }),
    '/api/matches/demo': () => ({ match: detail() }),
    '/api/matches/demo/balls': () => ({ balls: [] }),
    '/api/status': () => ({ status: 'ok', uptime_s: 60, db: true, ws_clients: 0, version: 'abc123', simulator: {} }),
    '/api/health': () => ({ status: 'ok' }),
  });
});

describe('light and dark', () => {
  it('one press changes it, says what the next press does, and the choice is kept', async () => {
    renderAt('/settings');
    await userEvent.click(await screen.findByRole('button', { name: 'Switch to dark mode' }));
    expect(useSettings.getState().theme).toBe('dark');
    expect(saved()).toBe('dark');
    await userEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(saved()).toBe('light');
  });

  it.each(['/', '/login', '/me', '/settings', '/nowhere', '/match/demo'])('is in the top bar of %s', async (path) => {
    renderAt(path);
    expect(await screen.findByRole('button', { name: 'Switch to dark mode' })).toBeTruthy();
  });

  it('is asked for nowhere else', async () => {
    renderAt('/settings');
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy();
    expect(screen.queryByText('Appearance')).toBeNull();
    expect(screen.queryByText('Device')).toBeNull();
  });
});

describe('the account menu', () => {
  it('a visitor finds log in, sign up and the settings in it', async () => {
    renderAt('/nowhere');
    expect(account().getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(account());
    expect(account().getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('link', { name: 'Create an account' }).getAttribute('href')).toBe('/signup?next=%2Fnowhere');
    await userEvent.click(screen.getByRole('link', { name: 'Settings' }));
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Create an account' })).toBeNull(); // closed behind them
  });

  it('a fan finds predictions, settings and log out, and never match control', async () => {
    useAuth.getState().setSession('tok', aUser);
    renderAt('/nowhere');
    expect(account().textContent).toContain('Priya');
    await userEvent.click(account());
    expect(screen.getByRole('link', { name: 'Your predictions' }).getAttribute('href')).toBe('/me');
    expect(screen.queryByRole('link', { name: 'Match control' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(useAuth.getState().token).toBeNull();
  });

  it('an admin has match control in the bar, and in the menu for a phone', async () => {
    useAuth.getState().setSession('tok', { ...aUser, role: 'admin' });
    renderAt('/nowhere');
    expect(screen.getAllByRole('link', { name: 'Match control' })).toHaveLength(1);
    await userEvent.click(account());
    expect(screen.getAllByRole('link', { name: 'Match control' })).toHaveLength(2);
  });

  it('closes with Esc, which gives the focus back, and with a press beside it', async () => {
    renderAt('/nowhere');
    await userEvent.click(account());
    await userEvent.tab();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('link', { name: 'Settings' })).toBeNull();
    expect(document.activeElement).toBe(account());
    await userEvent.click(account());
    await userEvent.click(screen.getByRole('main'));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Settings' })).toBeNull());
  });
});

it.each(['/', '/login', '/me', '/settings', '/nowhere', '/match/demo'])('%s has no line about the league and no settings link at its foot', async (path) => {
  renderAt(path);
  await screen.findByRole('button', { name: 'Switch to dark mode' });
  await screen.findByRole('main');
  expect(document.body.textContent).not.toMatch(/fictional|Simulated league/);
  expect(screen.queryByRole('contentinfo')).toBeNull();
});
