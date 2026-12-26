import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { describe, expect, it, vi } from 'vitest';
import { mockApi, renderAt } from './helpers/render';

const PAGES = [['/help', 'Help'], ['/status', 'System status'], ['/terms', 'Terms and conditions'], ['/privacy', 'Privacy']] as const;
const healthy = { status: 'ok', db: true, uptime_s: 7300, ws_clients: 12, version: 'abc1234', myauth: true, simulator: { demo: { running: true, finished: false, last_ball_age_ms: 2100 } } };
const serve = (status: object | (() => Response | object)) => mockApi({ '/api/health': () => ({ status: 'ok' }), '/api/status': () => (typeof status === 'function' ? (status as () => object)() : status) });
const row = async (name: string) => (await screen.findByText(name, { selector: 'dt' })).parentElement as HTMLElement;

describe('the pages about the site', () => {
  it.each(PAGES)('%s opens, and has no axe violations', async (path, title) => {
    serve(healthy);
    const { container } = renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeTruthy();
    const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(violations.map((v) => v.id)).toEqual([]);
  });
  it('each is one press away, at the foot of every page but the match', async () => {
    serve(healthy);
    renderAt('/settings');
    for (const [path] of PAGES) {
      const links = within(await screen.findByRole('contentinfo')).getAllByRole('link');
      const link = links.find((l) => l.getAttribute('href') === path) as HTMLElement;
      await userEvent.click(link);
      await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(PAGES.find(([p]) => p === path)?.[1]));
    }
  });
  it('privacy says what MyAuth tells us', async () => {
    renderAt('/privacy');
    expect(await screen.findByText(/never see your MyAuth password/)).toBeTruthy();
  });
});

describe('system status', () => {
  it('says that everything works, and what was measured', async () => {
    serve(healthy);
    renderAt('/status');
    expect(await screen.findByText('Everything is working.')).toBeTruthy();
    expect((await row('Server')).textContent).toMatch(/Working.*Answered in \d+ ms.*2 hours/);
    expect((await row('Database')).textContent).toMatch(/Working/);
    expect((await row('Live match')).textContent).toMatch(/Working.*2 seconds ago.*12 fans/);
    expect((await row('Sign in with MyAuth')).textContent).toMatch(/Switched on/);
    expect(screen.queryByText(/abc1234/)).toBeNull(); // the version is for monitors, not for fans
  });
  it.each([
    ['Database', { ...healthy, db: false, status: 'degraded' }],
    ['Live match', { ...healthy, simulator: { demo: { running: true, finished: false, last_ball_age_ms: 40_000 } } }],
    ['Live match', { ...healthy, simulator: {} }],
  ])('names the part that fails: %s', async (name, status) => {
    serve(status);
    renderAt('/status');
    expect(await screen.findByText('Something is not working.')).toBeTruthy();
    expect((await row(name)).textContent).toMatch(/Not working/);
    expect((await row('Server')).textContent).not.toMatch(/Not working/);
  });
  it('MyAuth that is not set up is not a fault', async () => {
    serve({ ...healthy, myauth: false });
    renderAt('/status');
    expect(await screen.findByText('Everything is working.')).toBeTruthy();
    expect((await row('Sign in with MyAuth')).textContent).toMatch(/Not set up/);
  });
  it('says so when the server is gone, forgets the old numbers, and can ask again', async () => {
    let up = true;
    mockApi({ '/api/health': () => (up ? { status: 'ok' } : Promise.reject(new TypeError('Failed to fetch'))), '/api/status': () => healthy });
    renderAt('/status');
    await screen.findByText(/12 fans connected/);
    up = false;
    await userEvent.click(screen.getByRole('button', { name: 'Check again' }));
    expect(await screen.findByText('The server does not answer.')).toBeTruthy();
    expect(screen.queryByText(/12 fans connected/)).toBeNull();
    up = true;
    await userEvent.click(screen.getByRole('button', { name: 'Check again' }));
    expect(await screen.findByText('Everything is working.')).toBeTruthy();
  });
  it('does not blame the server when this device is offline', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    mockApi({ '/api/health': () => Promise.reject(new TypeError('Failed to fetch')) });
    renderAt('/status');
    expect(await screen.findByText('You are offline.')).toBeTruthy();
    vi.restoreAllMocks();
  });
});
