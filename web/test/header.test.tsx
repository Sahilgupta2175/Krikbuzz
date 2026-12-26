import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../src/stores/auth';
import { useSettings } from '../src/stores/settings';
import { FakeSocket } from './helpers/socket';
import { browserWithPush } from './helpers/push';
import { aUser, detail, mockApi, renderAt, summary } from './helpers/render';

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

const PAGES = ['/', '/match/demo', '/me', '/settings', '/admin', '/nowhere'];
const inBar = () => document.querySelector('header .tools') as HTMLElement;
const as = (role: 'fan' | 'admin') => useAuth.getState().setSession('tok', { ...aUser, role });

describe('who sees what in the top bar', () => {
  beforeEach(browserWithPush);

  it.each(PAGES)('a visitor on %s sees no account, no alerts, no settings and no match control, also not for a moment', async (path) => {
    const seen = new Set<string>();
    const look = () => inBar()?.querySelectorAll('a, button').forEach((e) => seen.add((e.getAttribute('aria-label') ?? e.textContent) as string));
    const watch = new MutationObserver(look);
    watch.observe(document.body, { childList: true, subtree: true });
    renderAt(path);
    look();
    await screen.findByRole('main');
    await new Promise((r) => setTimeout(r, 50));
    watch.disconnect();
    expect([...seen].sort()).toEqual(['Log in', 'Switch to dark mode']);
  });

  it.each(PAGES)('a fan on %s has one account button, and no button of its own for alerts', async (path) => {
    as('fan');
    renderAt(path);
    expect(account()).toBeTruthy(); // from the first moment
    await screen.findByRole('main');
    expect(screen.queryByRole('switch', { name: 'Wicket alerts' })).toBeNull();
    expect(inBar().querySelector('a')).toBeNull();
  });
});

describe('the account menu', () => {
  beforeEach(browserWithPush);
  const items = () => [...(document.querySelector('.menu') as HTMLElement).querySelectorAll('a, button')].map((e) => e.getAttribute('aria-label') ?? e.textContent?.trim());

  it('a fan finds predictions, alerts, settings and log out in it, and never match control', async () => {
    as('fan');
    renderAt('/nowhere');
    expect(account().textContent).toContain('Priya');
    expect(account().getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(account());
    expect(account().getAttribute('aria-expanded')).toBe('true');
    expect(items()).toEqual(['Your predictions', 'Wicket alerts', 'Settings', 'Log out']);
    await userEvent.click(screen.getByRole('link', { name: 'Settings' }));
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Settings' })).toBeNull(); // closed behind them
  });

  it('an admin finds match control there, and nowhere else', async () => {
    as('admin');
    renderAt('/nowhere');
    expect(screen.queryByRole('link', { name: 'Match control' })).toBeNull();
    await userEvent.click(account());
    expect(items()).toEqual(['Your predictions', 'Wicket alerts', 'Settings', 'Match control', 'Log out']);
    expect(screen.getByRole('link', { name: 'Match control' }).getAttribute('href')).toBe('/admin');
  });

  it('is gone with the account when the fan logs out', async () => {
    as('admin');
    renderAt('/nowhere');
    await userEvent.click(account());
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(useAuth.getState().token).toBeNull();
    expect(document.querySelector('.menu')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Account/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Log in' })).toBeTruthy();
  });

  it('closes with Esc, which gives the focus back, and with a press beside it', async () => {
    as('fan');
    renderAt('/nowhere');
    await userEvent.click(account());
    await userEvent.tab();
    await userEvent.keyboard('{Escape}');
    expect(document.querySelector('.menu')).toBeNull();
    expect(document.activeElement).toBe(account());
    await userEvent.click(account());
    await userEvent.click(screen.getByRole('main'));
    await waitFor(() => expect(document.querySelector('.menu')).toBeNull());
  });
});

it.each(['/', '/login', '/me', '/settings', '/nowhere', '/match/demo'])('%s has no line about the league and no settings link at its foot', async (path) => {
  renderAt(path);
  await screen.findByRole('button', { name: 'Switch to dark mode' });
  await screen.findByRole('main');
  expect(document.body.textContent).not.toMatch(/fictional|Simulated league/);
  const foot = screen.queryByRole('contentinfo');
  if (path.startsWith('/match/')) expect(foot).toBeNull(); // its tabs live there
  else expect(within(foot as HTMLElement).queryByRole('link', { name: /settings/i })).toBeNull();
});
