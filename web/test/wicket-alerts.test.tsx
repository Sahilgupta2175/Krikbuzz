import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../src/stores/auth';
import type { MatchDetail, MatchSummary } from '../src/types/api';
import { FakeSocket } from './helpers/socket';
import { goLive } from './helpers/live';
import { browserWithPush, push, pushManager } from './helpers/push';
import { aUser, apiError, detail, mockApi, renderAt, summary } from './helpers/render';

let sent: unknown[];
let onSubscribe: () => Response | object;
const HOUR = 3_600_000;

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  sent = [];
  onSubscribe = () => ({ match_id: 'demo', until: new Date(Date.now() + HOUR).toISOString() });
});

const menuButton = () => screen.getByRole('button', { name: /^Account/ });

async function open({ match = {} as Partial<MatchDetail>, matches = [summary()] as MatchSummary[], path = '/match/demo' } = {}) {
  useAuth.getState().setSession('tok', aUser);
  mockApi({
    '/api/matches': () => ({ matches }),
    '/api/matches/demo': () => ({ match: detail(match) }),
    '/api/matches/demo/balls': () => ({ balls: [] }),
    '/api/matches/demo/summary': () => ({ summaries: [] }),
    '/api/push/key': () => ({ key: 'PUBLIC' }),
    '/api/push/subscribe': (req) => {
      sent.push(req.body);
      return onSubscribe();
    },
    '/api/health': () => ({ status: 'ok' }),
  });
  const page = renderAt(path);
  if (path === '/match/demo') await goLive();
  await userEvent.click(await screen.findByRole('button', { name: /^Account/ })); // some pages load on demand
  await waitFor(() => expect(screen.queryByText('Checking')).toBeNull());
  return page;
}
const theSwitch = () => screen.queryByRole('switch', { name: 'Wicket alerts' });
const is = (on: boolean) => waitFor(() => expect(theSwitch()?.getAttribute('aria-checked')).toBe(String(on)));
const press = () => userEvent.click(theSwitch() as HTMLElement);

describe('wicket alerts (B1), in the account menu', () => {
  it('are not there where the browser cannot receive a push', async () => {
    await open();
    expect(theSwitch()).toBeNull();
    expect(screen.queryByText('Wicket alerts')).toBeNull();
  });

  it('tell an iPhone what to do first', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)');
    await open();
    expect(screen.getByText(/add Krikbuzz to your Home Screen first/)).toBeTruthy();
    expect(theSwitch()).toBeNull();
  });

  describe('in a browser that can', () => {
    beforeEach(browserWithPush);

    it('ask for permission only when pressed, then subscribe for this match and say until when', async () => {
      await open();
      await is(false);
      expect(screen.getByText('Off')).toBeTruthy();
      expect(push.steps).toEqual([]);
      await press();
      expect(await screen.findByText(/^On until \d\d:\d\d$/)).toBeTruthy();
      await is(true);
      expect(push.steps).toEqual(['ask', 'subscribe {"userVisibleOnly":true,"applicationServerKey":"PUBLIC"}']);
      expect(sent).toEqual([{ match_id: 'demo', subscription: { endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'p', auth: 'a' } } }]);
    });

    it('say that they are working on it, cannot be pressed twice, and finish with the menu closed', async () => {
      let ready = () => {};
      const { subscribe } = pushManager;
      vi.spyOn(pushManager, 'subscribe').mockImplementationOnce(async (options) => {
        await new Promise<void>((resolve) => (ready = resolve));
        return subscribe(options);
      });
      await open();
      await press();
      expect((await screen.findAllByText('Switching on. The first time this can take half a minute.')).length).toBeGreaterThan(0);
      await press();
      expect(push.steps).toEqual(['ask']);
      await userEvent.click(menuButton()); // closed, and opened again while it works
      await userEvent.click(menuButton());
      expect(theSwitch()?.getAttribute('aria-disabled')).toBe('true');
      ready();
      await is(true);
      expect(theSwitch()?.getAttribute('aria-disabled')).toBeNull();
    });

    it('are still on after a reload, and off once switched off', async () => {
      const page = await open();
      await press();
      await is(true);
      page.unmount();
      FakeSocket.reset();
      await open();
      await is(true);
      await press();
      await is(false);
      expect(push.steps.at(-1)).toBe('unsubscribe');
      expect(localStorage.getItem('krikbuzz:v1:alerts')).toBeNull();
    });

    it('end when the fan logs out, because then there is no switch to end them', async () => {
      await open();
      await press();
      await is(true);
      act(() => useAuth.getState().logout());
      expect(theSwitch()).toBeNull();
      await waitFor(() => expect(push.steps.at(-1)).toBe('unsubscribe'));
      expect(localStorage.getItem('krikbuzz:v1:alerts')).toBeNull();
    });

    it('go back to off when the hour is over', async () => {
      onSubscribe = () => ({ match_id: 'demo', until: new Date(Date.now() + 300).toISOString() });
      await open();
      await press();
      await is(true);
      await is(false);
    });

    it('drop a subscription from an earlier key first, because browsers refuse to mix them', async () => {
      push.current = { unsubscribe: async () => (push.steps.push('drop old'), (push.current = null), true) };
      await open();
      await press();
      await is(true);
      expect(push.steps.map((s) => s.split(' {')[0])).toEqual(['ask', 'drop old', 'subscribe']);
    });

    it('say so when notifications are blocked, and do nothing when the question is closed', async () => {
      push.answer = 'denied';
      await open();
      await press();
      expect((await screen.findByRole('alert')).textContent).toMatch(/Notifications are blocked/);
      push.answer = 'default';
      await press();
      await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
      expect(push.steps).toEqual(['ask', 'ask']);
      expect(sent).toEqual([]);
    });

    it.each(['the server refuses', 'there is no service worker'])('say so when %s, and can be tried again', async (why) => {
      if (why === 'the server refuses') onSubscribe = () => apiError(500, 'INTERNAL');
      else push.registered = false;
      await open();
      await press();
      expect((await screen.findByRole('alert')).textContent).toMatch(/could not be switched on/);
      expect(theSwitch()?.getAttribute('aria-disabled')).toBeNull();
    });

    it('on a page without a live match are for the match being played now', async () => {
      const done = summary({ id: 'old', status: 'completed', is_demo: false });
      await open({ path: '/settings', matches: [done, summary()] });
      await press();
      await is(true);
      expect(sent).toMatchObject([{ match_id: 'demo' }]);
    });

    it('cannot be switched on while no match is played', async () => {
      await open({ match: { status: 'completed', is_demo: false }, matches: [summary({ status: 'completed' })] });
      expect(await screen.findByText('No match is live now')).toBeTruthy();
      expect(theSwitch()?.getAttribute('aria-disabled')).toBe('true');
      await press();
      expect(push.steps).toEqual([]);
    });
  });
});
