import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../src/stores/auth';
import type { MatchDetail } from '../src/types/api';
import { FakeSocket } from './helpers';
import { goLive } from './live';
import { aUser, apiError, detail, mockApi, renderAt, summary } from './render';

// A browser's push service, driven by the test
let steps: string[];
let permission: NotificationPermission;
let answer: NotificationPermission;
let current: { unsubscribe: () => Promise<boolean> } | null;
let registered: boolean;
let sent: unknown[];
let onSubscribe: () => Response | object;
const HOUR = 3_600_000;

const pushManager = {
  getSubscription: async () => current,
  subscribe: async (options: object) => {
    steps.push('subscribe ' + JSON.stringify(options));
    current = {
      unsubscribe: async () => {
        steps.push('unsubscribe');
        current = null;
        return true;
      },
      toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'p', auth: 'a' } }),
    } as typeof current;
    return current;
  },
};

function browserWithPush() {
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('Notification', {
    get permission() {
      return permission;
    },
    requestPermission: async () => {
      steps.push('ask');
      return (permission = answer);
    },
  });
  const registration = { pushManager };
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration: async () => (registered ? registration : undefined), ready: Promise.resolve(registration) } });
}

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  steps = [];
  sent = [];
  permission = 'default';
  answer = 'granted';
  current = null;
  registered = true;
  onSubscribe = () => ({ match_id: 'demo', until: new Date(Date.now() + HOUR).toISOString() });
  return () => Reflect.deleteProperty(navigator, 'serviceWorker');
});

async function open({ loggedIn = true, match = {} as Partial<MatchDetail>, path = '/match/demo' } = {}) {
  if (loggedIn) useAuth.getState().setSession('tok', aUser);
  mockApi({
    '/api/matches': () => ({ matches: [summary()] }),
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
  if (path !== '/') await goLive();
  return page;
}
const theSwitch = (on: boolean) => screen.queryByRole('switch', { name: 'Wicket alerts', checked: on });
const onButton = () => theSwitch(false);
const offButton = () => theSwitch(true);
const switchOn = () => userEvent.click(onButton() as HTMLElement);

describe('wicket alerts (B1)', () => {
  it('has no button where the browser cannot receive a push', async () => {
    await open();
    expect(onButton()).toBeNull();
  });

  it('tells an iPhone what to do first', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)');
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Wicket alerts' }));
    expect(screen.getByText(/add Krikbuzz to your Home Screen first/)).toBeTruthy();
  });

  describe('in a browser that can', () => {
    beforeEach(browserWithPush);

    it('asks for permission only when pressed, then subscribes for this match and says until when', async () => {
      await open();
      expect(steps).toEqual([]);
      await switchOn();
      expect(await screen.findByText(/^Wicket alerts are on until \d\d:\d\d, also with this page closed\.$/)).toBeTruthy();
      expect(steps).toEqual(['ask', 'subscribe {"userVisibleOnly":true,"applicationServerKey":"PUBLIC"}']);
      expect(sent).toEqual([{ match_id: 'demo', subscription: { endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'p', auth: 'a' } } }]);
      expect(onButton()).toBeNull();
      expect(offButton()?.closest('header')).toBeTruthy(); // in the top bar, not below the overs
    });

    it('says that it is working on it: a browser that never had a push needs up to half a minute', async () => {
      let ready = () => {};
      const { subscribe } = pushManager;
      vi.spyOn(pushManager, 'subscribe').mockImplementationOnce(async (options) => {
        await new Promise<void>((resolve) => (ready = resolve));
        return subscribe(options);
      });
      await open();
      await switchOn();
      expect(await screen.findByText('Switching on. The first time this can take half a minute.')).toBeTruthy();
      expect((onButton() as HTMLButtonElement).disabled).toBe(true);
      ready();
      await waitFor(() => expect(offButton()).toBeTruthy());
    });

    it('is still on after a reload, and off once switched off', async () => {
      const page = await open();
      await switchOn();
      await waitFor(() => expect(offButton()).toBeTruthy());
      page.unmount();
      FakeSocket.reset();
      await open();
      await userEvent.click(offButton() as HTMLElement);
      await waitFor(() => expect(onButton()).toBeTruthy());
      expect(steps.at(-1)).toBe('unsubscribe');
      expect(localStorage.getItem('krikbuzz:v1:alerts')).toBeNull();
    });

    it('can be switched off after logging out', async () => {
      await open();
      await switchOn();
      await waitFor(() => expect(offButton()).toBeTruthy());
      act(() => useAuth.getState().logout());
      expect(offButton()).toBeTruthy();
    });

    it('goes back to off when the hour is over', async () => {
      onSubscribe = () => ({ match_id: 'demo', until: new Date(Date.now() + 300).toISOString() });
      await open();
      await switchOn();
      await waitFor(() => expect(offButton()).toBeTruthy());
      await waitFor(() => expect(onButton()).toBeTruthy());
    });

    it('drops a subscription from an earlier key first, because browsers refuse to mix them', async () => {
      current = { unsubscribe: async () => (steps.push('drop old'), (current = null), true) };
      await open();
      await switchOn();
      await waitFor(() => expect(offButton()).toBeTruthy());
      expect(steps.map((s) => s.split(' {')[0])).toEqual(['ask', 'drop old', 'subscribe']);
    });

    it('says so when notifications are blocked, and does nothing when the question is closed', async () => {
      answer = 'denied';
      await open();
      await switchOn();
      expect((await screen.findByRole('alert')).textContent).toMatch(/Notifications are blocked/);
      answer = 'default';
      await switchOn();
      await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
      expect(steps).toEqual(['ask', 'ask']);
      expect(sent).toEqual([]);
    });

    it.each(['the server refuses', 'there is no service worker'])('says so when %s, and can be tried again', async (why) => {
      if (why === 'the server refuses') onSubscribe = () => apiError(500, 'INTERNAL');
      else registered = false;
      await open();
      await switchOn();
      expect((await screen.findByRole('alert')).textContent).toMatch(/could not be switched on/);
      expect((onButton() as HTMLButtonElement).disabled).toBe(false);
    });

    it('sends a visitor to the login and back to this match', async () => {
      await open({ loggedIn: false });
      expect(onButton()).toBeNull();
      expect(screen.getByRole('link', { name: 'Wicket alerts, log in first' }).getAttribute('href')).toBe('/login?next=%2Fmatch%2Fdemo');
    });

    it('is in the top bar of the landing page too, for the match shown there', async () => {
      await open({ path: '/' });
      await waitFor(() => expect(onButton()).toBeTruthy());
      await switchOn();
      await waitFor(() => expect(offButton()).toBeTruthy());
      expect(sent).toMatchObject([{ match_id: 'demo' }]);
    });

    it('is only offered while a match is being played', async () => {
      await open({ match: { status: 'completed', is_demo: false } });
      expect(onButton()).toBeNull();
    });
  });
});
