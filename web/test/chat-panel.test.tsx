import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../src/stores/auth';
import type { ChatMessage } from '../src/types/api';
import { FakeSocket } from './helpers/socket';
import { goLive, send } from './helpers/live';
import { aUser, apiError, detail, mockApi, renderAt, type Req } from './helpers/render';

const msg = (id: number, text: string, user = { id: 'other', name: 'Asha' }): ChatMessage => ({
  id, match_id: 'demo', user, text, created_at: '2026-12-23T10:00:00.000Z',
});

let history: ChatMessage[];
let onPost: (req: Req) => Response | object | Promise<Response | object>;
let historyFails: boolean;

function api() {
  return mockApi({
    '/api/matches/demo': () => ({ match: detail() }),
    '/api/matches/demo/balls': () => ({ balls: [] }),
    '/api/matches/demo/chat': (req) => (req.method === 'POST' ? onPost(req) : historyFails ? apiError(500, 'INTERNAL') : { messages: history }),
    '/api/health': () => ({ status: 'ok' }),
  });
}
const box = () => screen.getByLabelText('Message') as HTMLInputElement;
const sendButton = () => screen.getByRole('button', { name: /^(Send|Sending|Wait \d+s)$/ }) as HTMLButtonElement;
const log = () => screen.getByRole('log', { name: 'Chat messages' });
const texts = () => within(log()).queryAllByRole('listitem').map((li) => `${li.querySelector('strong')?.textContent} | ${li.querySelector('p:last-child')?.textContent}`);
const pushChat = (m: ChatMessage) => send({ type: 'chat', match_id: 'demo', message: m });

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  history = [];
  historyFails = false;
  onPost = () => ({ message: msg(100, 'default') });
});

async function open(loggedIn = true) {
  if (loggedIn) useAuth.getState().setSession('tok', aUser);
  api();
  renderAt('/match/demo?tab=chat');
  await goLive();
}

describe('Chat tab', () => {
  it('shows a loading skeleton, then the empty state', async () => {
    await open();
    expect(await screen.findByText('No one has said a word yet.')).toBeTruthy();
    expect(screen.getByText('Start with the last over.')).toBeTruthy();
  });

  it('lists history oldest to newest with names, as plain text', async () => {
    history = [msg(1, 'first'), msg(2, '<b>bold?</b> <img src=x onerror=alert(1)>', { id: 'x', name: 'Bala' }), msg(3, 'third')];
    await open();
    await screen.findByText('first');
    expect(texts()).toEqual(['Asha | first', 'Bala | <b>bold?</b> <img src=x onerror=alert(1)>', 'Asha | third']);
    expect(log().querySelector('b, img')).toBeNull(); // shown as text, never as HTML
  });

  it('also shows a message sent after the history was read and before the live connection was there', async () => {
    history = [msg(1, 'first')];
    api();
    renderAt('/match/demo?tab=chat');
    await screen.findByText('first');
    history = [msg(1, 'first'), msg(2, 'in between')];
    await goLive();
    expect(await screen.findByText('in between')).toBeTruthy();
  });

  it('marks my own messages', async () => {
    history = [msg(1, 'mine', { id: aUser.id, name: 'Priya' }), msg(2, 'theirs')];
    await open();
    expect((await screen.findByText('mine')).closest('li')?.textContent).toContain('(you)');
    expect(screen.getByText('theirs').closest('li')?.textContent).not.toContain('(you)');
  });

  it('shows a message that arrives over the WebSocket', async () => {
    await open();
    await screen.findByText('No one has said a word yet.');
    await pushChat(msg(5, 'live hello'));
    expect(await screen.findByText('live hello')).toBeTruthy();
    expect(screen.queryByText('No one has said a word yet.')).toBeNull();
  });

  it('keeps messages that arrived live while it was on another tab', async () => {
    useAuth.getState().setSession('tok', aUser);
    api();
    renderAt('/match/demo');
    await goLive();
    await pushChat(msg(5, 'arrived on the Live tab'));
    await userEvent.click(screen.getByRole('tab', { name: 'Chat 1 new' }));
    expect(await screen.findByText('arrived on the Live tab')).toBeTruthy();
  });

  describe('sending', () => {
    it('posts the text, clears the box and shows the message once even if the socket repeats it', async () => {
      const bodies: unknown[] = [];
      onPost = (req) => (bodies.push(req.body), { message: msg(10, 'Brilliant over!', { id: aUser.id, name: 'Priya' }) });
      await open();
      await userEvent.type(box(), 'Brilliant over!');
      await userEvent.click(sendButton());

      expect(await screen.findByText('Brilliant over!')).toBeTruthy();
      expect(bodies).toEqual([{ text: 'Brilliant over!' }]);
      expect(box().value).toBe('');
      await pushChat(msg(10, 'Brilliant over!', { id: aUser.id, name: 'Priya' })); // the broadcast copy
      expect(screen.getAllByText('Brilliant over!')).toHaveLength(1);
    });

    it('sends with the Enter key', async () => {
      await open();
      await userEvent.type(box(), 'via enter{Enter}');
      await waitFor(() => expect(box().value).toBe(''));
    });

    it('cannot send an empty or blank message', async () => {
      await open();
      expect(sendButton().disabled).toBe(true);
      await userEvent.type(box(), '   ');
      expect(sendButton().disabled).toBe(true);
    });

    it('limits the box to 280 characters and counts them', async () => {
      await open();
      expect(box().maxLength).toBe(280);
      await userEvent.type(box(), 'hello');
      expect(screen.getByText('5/280')).toBeTruthy();
    });

    it('shows Sending while the request is in flight and cannot be double-sent', async () => {
      let release!: () => void;
      let calls = 0;
      onPost = () => new Promise((r) => { calls++; release = () => r({ message: msg(11, 'slow') }); });
      await open();
      await userEvent.type(box(), 'slow');
      await userEvent.click(sendButton());
      expect(sendButton().textContent).toBe('Sending');
      expect(sendButton().disabled).toBe(true);
      fireEvent.submit(box().closest('form') as HTMLFormElement); // Enter while pending
      expect(calls).toBe(1);
      await act(async () => release());
      await waitFor(() => expect(sendButton().textContent).toBe('Send'));
    });
  });

  describe('the count on the section name, for a fan on another section', () => {
    const chatTab = () => screen.getByRole('tab', { name: /^Chat/ });
    const openLive = async () => {
      useAuth.getState().setSession('tok', aUser);
      api();
      renderAt('/match/demo');
      await goLive(1);
    };

    it('counts new messages from others once each, and opening Chat clears it', async () => {
      await openLive();
      expect(chatTab().textContent).toBe('Chat');
      await pushChat(msg(1, 'hello'));
      await pushChat(msg(1, 'hello')); // the same message again
      await pushChat(msg(2, 'from my phone', { id: aUser.id, name: aUser.name }));
      await pushChat(msg(3, 'what a catch'));
      expect(screen.getByRole('tab', { name: 'Chat 2 new' })).toBeTruthy();

      history = [msg(1, 'hello'), msg(3, 'what a catch')];
      await userEvent.click(chatTab());
      expect(chatTab().textContent).toBe('Chat');
      await pushChat(msg(4, 'read as it arrives'));
      expect(chatTab().textContent).toBe('Chat');

      await userEvent.click(screen.getByRole('tab', { name: 'Live' }));
      expect(chatTab().textContent).toBe('Chat'); // everything above was seen
      await pushChat(msg(5, 'and another'));
      expect(screen.getByRole('tab', { name: 'Chat 1 new' })).toBeTruthy();
    });

    it('stops counting at 9+', async () => {
      await openLive();
      for (let id = 1; id <= 9; id++) await pushChat(msg(id, 'x'));
      expect(screen.getByRole('tab', { name: 'Chat 9 new' })).toBeTruthy();
      await pushChat(msg(10, 'x'));
      expect(screen.getByRole('tab', { name: 'Chat 9+ new' })).toBeTruthy();
    });
  });

  describe('messages sent while the connection was down', () => {
    // The last ball before the outage is from 10:00:00
    const missed = (id: number, text: string) => ({ ...msg(id, text), created_at: '2026-12-23T10:00:07.000Z' });
    const outage = async (during: () => void) => {
      await act(async () => FakeSocket.last.drop());
      during();
      await waitFor(() => expect(FakeSocket.all).toHaveLength(2), { timeout: 3000 });
      await act(async () => FakeSocket.last.open());
      await send({ type: 'replay_complete', match_id: 'demo', last_seq: 3 });
    };

    it('appear in the open chat by themselves, in order and once each', async () => {
      history = [msg(1, 'before')];
      await open();
      await screen.findByText('before');
      await outage(() => (history = [msg(1, 'before'), missed(2, 'missed one'), missed(3, 'missed two')]));
      await screen.findByText('missed two');
      expect(texts()).toEqual(['Asha | before', 'Asha | missed one', 'Asha | missed two']);
    });

    it('join the count on another section, and older ones do not', async () => {
      api();
      renderAt('/match/demo');
      await goLive();
      history = [{ ...msg(1, 'long ago'), created_at: '2026-12-23T09:00:00.000Z' }];
      await outage(() => (history = [...history, missed(2, 'missed one'), missed(3, 'missed two')]));
      expect(await screen.findByRole('tab', { name: 'Chat 2 new' })).toBeTruthy();
    });

    it('that cannot be loaded break nothing', async () => {
      const requests = api();
      renderAt('/match/demo');
      await goLive();
      await outage(() => (historyFails = true));
      await waitFor(() => expect(requests.mock.calls.some(([url]) => String(url).includes('/chat'))).toBe(true));
      expect(screen.getByRole('tab', { name: 'Chat' })).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  describe('when a send fails', () => {
    it('422: says it was blocked and keeps the text so it can be edited', async () => {
      onPost = () => apiError(422, 'MESSAGE_BLOCKED');
      await open();
      await userEvent.type(box(), 'something rude');
      await userEvent.click(sendButton());
      expect((await screen.findByRole('alert')).textContent).toMatch(/blocked by moderation/);
      expect(box().value).toBe('something rude');
      expect(sendButton().disabled).toBe(false); // edit and try again straight away
      expect(screen.queryByText('something rude', { selector: 'p' })).toBeNull(); // never added to the chat
    });

    it('429: shows a countdown from Retry-After, disables Send, then re-enables it', async () => {
      onPost = () => new Response(JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'x' } }), { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '1' } });
      await open();
      await userEvent.type(box(), 'too fast');
      await userEvent.click(sendButton());
      expect(await screen.findByText(/sending messages too fast/)).toBeTruthy();
      expect(sendButton().textContent).toBe('Wait 1s');
      expect(sendButton().disabled).toBe(true);
      expect(box().value).toBe('too fast'); // kept
      await waitFor(() => expect(sendButton().textContent).toBe('Send'), { timeout: 3000 });
      expect(sendButton().disabled).toBe(false);
    });

    it('429 without a Retry-After header still waits a few seconds', async () => {
      onPost = () => apiError(429, 'RATE_LIMITED');
      await open();
      await userEvent.type(box(), 'x');
      await userEvent.click(sendButton());
      await waitFor(() => expect(sendButton().textContent).toBe('Wait 5s'));
    });

    it('400: shows the server\'s reason', async () => {
      onPost = () => new Response(JSON.stringify({ error: { code: 'VALIDATION_ERROR', message: 'x', details: [{ field: 'text', message: 'Use at most 280 characters' }] } }), { status: 400, headers: { 'Content-Type': 'application/json' } });
      await open();
      await userEvent.type(box(), 'x');
      await userEvent.click(sendButton());
      expect((await screen.findByRole('alert')).textContent).toBe('Use at most 280 characters');
    });

    it('401: logs the fan out and says so', async () => {
      onPost = () => apiError(401, 'UNAUTHENTICATED');
      await open();
      await userEvent.type(box(), 'x');
      await userEvent.click(sendButton());
      await waitFor(() => expect(useAuth.getState().token).toBeNull());
      expect(await screen.findByText(/Log in again to chat/)).toBeTruthy();
      expect(await screen.findByRole('link', { name: 'Log in to chat' })).toBeTruthy();
    });

    it('a network failure is an error, not silence', async () => {
      onPost = () => { throw new TypeError('offline'); };
      await open();
      await userEvent.type(box(), 'x');
      await userEvent.click(sendButton());
      expect((await screen.findByRole('alert')).textContent).toMatch(/Check your connection/);
    });

    it('a new attempt clears the old error', async () => {
      let n = 0;
      onPost = () => (++n === 1 ? apiError(422, 'MESSAGE_BLOCKED') : { message: msg(20, 'cleaner') });
      await open();
      await userEvent.type(box(), 'rude');
      await userEvent.click(sendButton());
      await screen.findByRole('alert');
      await userEvent.clear(box());
      await userEvent.type(box(), 'cleaner');
      await userEvent.click(sendButton());
      await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
      expect(await screen.findByText('cleaner', { selector: 'p' })).toBeTruthy();
    });
  });

  it('a visitor can read the chat but is asked to log in to write', async () => {
    history = [msg(1, 'readable by all')];
    await open(false);
    expect(await screen.findByText('readable by all')).toBeTruthy();
    expect(screen.queryByLabelText('Message')).toBeNull();
    expect(screen.getByRole('link', { name: 'Log in to chat' }).getAttribute('href')).toBe('/login?next=%2Fmatch%2Fdemo%3Ftab%3Dchat');
  });

  it('shows an error with a retry if the history cannot be loaded', async () => {
    historyFails = true;
    await open();
    expect((await screen.findByRole('alert')).textContent).toMatch(/couldn't load the chat/);
    historyFails = false;
    history = [msg(1, 'back again')];
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('back again')).toBeTruthy();
  });

  describe('scrolling', () => {
    const scrollMetrics = (el: HTMLElement, m: { scrollTop: number; scrollHeight: number; clientHeight: number }) => {
      for (const [k, v] of Object.entries(m)) Object.defineProperty(el, k, { configurable: true, writable: true, value: v });
    };

    it('stays pinned to the bottom when a new message arrives', async () => {
      history = [msg(1, 'one')];
      await open();
      await screen.findByText('one');
      scrollMetrics(log(), { scrollTop: 400, scrollHeight: 500, clientHeight: 100 }); // at the bottom
      fireEvent.scroll(log());
      await pushChat(msg(2, 'two'));
      expect(log().scrollTop).toBe(log().scrollHeight);
      expect(screen.queryByRole('button', { name: /New messages/ })).toBeNull();
    });

    it('does not yank a fan who scrolled up; offers a New messages button that scrolls down', async () => {
      history = [msg(1, 'one')];
      await open();
      await screen.findByText('one');
      scrollMetrics(log(), { scrollTop: 0, scrollHeight: 900, clientHeight: 100 }); // reading old messages
      fireEvent.scroll(log());
      await pushChat(msg(2, 'two'));
      expect(log().scrollTop).toBe(0); // left alone
      const pill = await screen.findByRole('button', { name: 'New messages' });

      await userEvent.click(pill);
      expect(log().scrollTop).toBe(log().scrollHeight);
      expect(screen.queryByRole('button', { name: 'New messages' })).toBeNull();
    });

    it('opens at the newest message, also when some arrived before the history did', async () => {
      let answer: (body: object) => void = () => {};
      api();
      const quick = fetch;
      vi.stubGlobal('fetch', (url: string, init?: RequestInit) => (url.includes('/chat') ? new Promise((r) => (answer = (body) => r(new Response(JSON.stringify(body))))) : quick(url, init)));
      renderAt('/match/demo');
      await goLive();
      await pushChat(msg(9, 'just now'));
      await userEvent.click(screen.getByRole('tab', { name: 'Chat 1 new' }));
      scrollMetrics(log(), { scrollTop: 0, scrollHeight: 900, clientHeight: 100 });
      await act(async () => answer({ messages: [msg(7, 'older'), msg(8, 'old'), msg(9, 'just now')] }));
      await screen.findByText('older');
      expect(log().scrollTop).toBe(900);
    });

    it('stays at the newest message when the list changes size: a keyboard opens, a wicket is put in between', async () => {
      let resized = () => {};
      vi.stubGlobal('ResizeObserver', class { constructor(f: () => void) { resized = f; } observe() {} disconnect() { resized = () => {}; } });
      history = [msg(1, 'one')];
      await open();
      await screen.findByText('one');
      scrollMetrics(log(), { scrollTop: 400, scrollHeight: 500, clientHeight: 100 });
      fireEvent.scroll(log());
      scrollMetrics(log(), { scrollTop: 400, scrollHeight: 560, clientHeight: 60 });
      act(() => resized());
      expect(log().scrollTop).toBe(560);

      scrollMetrics(log(), { scrollTop: 0, scrollHeight: 560, clientHeight: 60 }); // reading old messages
      fireEvent.scroll(log());
      act(() => resized());
      expect(log().scrollTop).toBe(0);
    });

    it('lets a fan scroll up after their own message', async () => {
      history = [msg(1, 'theirs'), msg(2, 'mine', { id: aUser.id, name: 'Priya' })];
      await open();
      await screen.findByText('mine');
      scrollMetrics(log(), { scrollTop: 0, scrollHeight: 900, clientHeight: 100 });
      fireEvent.scroll(log());
      expect(log().scrollTop).toBe(0);
    });

    it('the log is keyboard-focusable so it can be scrolled without a mouse', async () => {
      await open();
      expect(log().tabIndex).toBe(0);
    });
  });
});
