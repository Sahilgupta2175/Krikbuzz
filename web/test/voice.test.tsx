import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAsk } from '../src/stores/ask';
import { FakeSocket } from './helpers/socket';
import { goLive } from './helpers/live';
import { detail, mockApi, renderAt } from './helpers/render';

// What a browser's speech recognition does, driven by the test
class FakeRecognition {
  static last: FakeRecognition | undefined;
  lang = '';
  interimResults = false;
  onresult: ((e: object) => void) | null = null;
  onerror: ((e: object) => void) | null = null;
  onend: (() => void) | null = null;
  calls: string[] = [];
  constructor() {
    FakeRecognition.last = this;
  }
  start() {
    this.calls.push('start');
  }
  stop() {
    this.calls.push('stop');
  }
  abort() {
    this.calls.push('abort');
  }
  hear(...parts: string[]) {
    act(() => this.onresult?.({ results: parts.map((transcript) => [{ transcript }]) }));
  }
  fail(error: string) {
    act(() => this.onerror?.({ error }));
    this.end();
  }
  end() {
    act(() => this.onend?.());
  }
}

let asked: unknown[];
beforeEach(() => {
  FakeSocket.reset();
  FakeRecognition.last = undefined;
  vi.stubGlobal('WebSocket', FakeSocket);
  asked = [];
  useAsk.setState({ entries: [], matchId: null });
});

async function open(tab = 'ask') {
  mockApi({
    '/api/matches/demo': () => ({ match: detail() }),
    '/api/matches/demo/balls': () => ({ balls: [] }),
    '/api/matches/demo/chat': () => ({ messages: [] }),
    '/api/matches/demo/ask': (req) => {
      asked.push(req.body);
      return { answer: 'Mumbai Monsoons are scoring at 8.76 an over.', refused: false, facts_used: [], as_of_seq: 98 };
    },
    '/api/health': () => ({ status: 'ok' }),
  });
  renderAt(`/match/demo?tab=${tab}`);
  await goLive();
}
const box = () => screen.getByLabelText('Your question') as HTMLInputElement;
const mic = () => screen.getByRole('button', { name: 'Ask by voice' }) as HTMLButtonElement;
const recognition = () => FakeRecognition.last as FakeRecognition;
const listen = async () => {
  await userEvent.click(mic());
  return recognition();
};

describe('voice for Ask (B3)', () => {
  it('has no button where the browser cannot recognise speech', async () => {
    await open();
    expect(box()).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ask by voice' })).toBeNull();
  });

  describe('in a browser that can', () => {
    beforeEach(() => vi.stubGlobal('webkitSpeechRecognition', FakeRecognition));

    it('writes the words into the box while they are spoken, and sends only when the fan presses Ask', async () => {
      await open();
      const heard = await listen();
      expect(heard).toMatchObject({ lang: 'en-IN', interimResults: true, calls: ['start'] });
      heard.hear('who is');
      expect(box().value).toBe('who is');
      heard.hear('who is the', ' top scorer');
      heard.end();
      expect(box().value).toBe('who is the top scorer');
      expect(asked).toEqual([]);
      await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
      await waitFor(() => expect(asked).toEqual([{ question: 'who is the top scorer' }]));
    });

    it('shows that it listens and where the sound may go, until the button is pressed again', async () => {
      await open();
      expect(mic().getAttribute('aria-pressed')).toBe('false');
      const heard = await listen();
      expect(mic().getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByText(/^Listening\. Your browser may send the sound to a speech service/)).toBeTruthy();
      await userEvent.click(mic());
      expect(heard.calls).toEqual(['start', 'stop']); // stop still delivers the last words
      heard.hear('run rate');
      heard.end();
      expect(box().value).toBe('run rate');
      expect(mic().getAttribute('aria-pressed')).toBe('false');
      expect(screen.queryByText(/^Listening/)).toBeNull();
    });

    it('Escape switches the microphone off at once and keeps the words so far', async () => {
      await open();
      const heard = await listen();
      heard.hear('run rate');
      act(() => mic().blur()); // Safari does not focus a button that is clicked
      await userEvent.keyboard('{Escape}');
      expect(heard.calls).toEqual(['start', 'abort']);
      expect(mic().getAttribute('aria-pressed')).toBe('false');
      expect(box().value).toBe('run rate');
    });

    it('a question sent while it listens is not followed by late words in the empty box', async () => {
      await open();
      const heard = await listen();
      await userEvent.click(screen.getByRole('button', { name: 'Run rate?' }));
      expect(heard.calls).toEqual(['start', 'abort']);
      heard.hear('late words');
      await within(screen.getByRole('log')).findByText('Mumbai Monsoons are scoring at 8.76 an over.');
      expect(box().value).toBe('');
    });

    it('leaving the tab switches the microphone off', async () => {
      await open();
      const heard = await listen();
      await userEvent.click(screen.getByRole('tab', { name: 'Predict' }));
      expect(heard.calls).toEqual(['start', 'abort']);
    });

    it('never fills in more than the box allows', async () => {
      await open();
      (await listen()).hear('a'.repeat(400));
      expect(box().value).toHaveLength(300);
    });

    it.each([
      ['not-allowed', /microphone is blocked/],
      ['service-not-allowed', /microphone is blocked/],
      ['audio-capture', /No microphone found/],
      ['no-speech', /Nothing heard/],
      ['network', /Voice is not available right now/],
    ])('%s: says what is wrong and keeps what was typed', async (error, message) => {
      await open();
      await userEvent.type(box(), 'extras');
      (await listen()).fail(error);
      expect(screen.getByText(message)).toBeTruthy();
      expect(mic().getAttribute('aria-pressed')).toBe('false');
      expect(box().value).toBe('extras');
      await listen(); // the next try starts clean
      expect(screen.queryByText(message)).toBeNull();
    });

    it('says so when it ends without a word', async () => {
      await open();
      (await listen()).end();
      expect(screen.getByText(/Nothing heard/)).toBeTruthy();
    });

    it('chat has no voice button', async () => {
      await open('chat');
      expect(screen.queryByRole('button', { name: 'Ask by voice' })).toBeNull();
    });
  });
});
