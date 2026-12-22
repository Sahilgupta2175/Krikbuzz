import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAsk } from '../src/stores/ask';
import { useAuth } from '../src/stores/auth';
import type { AskAnswer } from '../src/types/api';
import { FakeSocket } from './helpers';
import { goLive } from './live';
import { aUser, apiError, detail, mockApi, renderAt, type Req } from './render';

const RUN_RATE: AskAnswer = {
  answer: 'Mumbai Monsoons are scoring at 8.76 an over.',
  refused: false,
  facts_used: [{ key: 'run_rate', label: 'Run rate', value: '8.76' }, { key: 'overs', label: 'Overs', value: '16.2' }],
  as_of_seq: 98,
};
const REFUSAL: AskAnswer = { answer: "I don't have that in this match's data.", refused: true, facts_used: [], as_of_seq: 98 };

let onAsk: (req: Req) => Response | object | Promise<Response | object>;
let asked: unknown[];

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  asked = [];
  onAsk = () => RUN_RATE;
  useAsk.setState({ entries: [], matchId: null });
});

async function open(loggedIn = false) {
  if (loggedIn) useAuth.getState().setSession('tok', aUser);
  mockApi({
    '/api/matches/demo': () => ({ match: detail() }),
    '/api/matches/demo/balls': () => ({ balls: [] }),
    '/api/matches/demo/ask': (req) => {
      asked.push(req.body);
      return onAsk(req);
    },
    '/api/health': () => ({ status: 'ok' }),
  });
  renderAt('/match/demo?tab=ask');
  await goLive();
}
const box = () => screen.getByLabelText('Your question') as HTMLInputElement;
const askButton = () => screen.getByRole('button', { name: /^(Ask|Asking…|Wait \d+s)$/ }) as HTMLButtonElement;
const log = () => screen.getByRole('log', { name: 'Questions and answers' });

describe('Ask tab (S6)', () => {
  it('starts with the suggestions, and works without logging in', async () => {
    await open();
    expect(screen.getByRole('heading', { name: 'Ask about this match' })).toBeTruthy();
    const chips = within(screen.getByRole('list', { name: 'Suggested questions' })).getAllByRole('button').map((b) => b.textContent);
    expect(chips).toEqual(['Run rate?', 'Top scorer?', 'Best bowler?', 'Last wicket?', 'Extras?']);
    expect(askButton().disabled).toBe(true); // nothing typed yet
  });

  it('asks a typed question and shows the answer with its fact chips and the ball it is as of', async () => {
    await open();
    await userEvent.type(box(), "What's the run rate?");
    await userEvent.click(askButton());
    expect(await within(log()).findByText('Mumbai Monsoons are scoring at 8.76 an over.')).toBeTruthy();
    expect(asked).toEqual([{ question: "What's the run rate?" }]);
    const items = within(log()).getAllByRole('listitem').map((li) => li.textContent);
    expect(items.some((t) => t?.includes('Run rate') && t.includes('8.76'))).toBe(true);
    expect(items.some((t) => t?.includes('Overs') && t.includes('16.2'))).toBe(true);
    expect(within(log()).getByText('As of ball 98')).toBeTruthy();
    expect(box().value).toBe(''); // cleared for the next question
  });

  it('a suggestion chip asks its full question straight away', async () => {
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Top scorer?' }));
    await within(log()).findByText('Mumbai Monsoons are scoring at 8.76 an over.');
    expect(asked).toEqual([{ question: 'Who is the top scorer?' }]);
  });

  it('shows a refusal as a neutral "not in the data" card, not as an error', async () => {
    onAsk = () => REFUSAL;
    await open();
    await userEvent.type(box(), 'Who will win?');
    await userEvent.click(askButton());
    expect(await within(log()).findByText("I don't have that in this match's data.")).toBeTruthy();
    expect(within(log()).getByText("Not in this match's data")).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(within(log()).queryByText('Facts used')).toBeNull();
  });

  it('shows the question while waiting and disables asking until the answer arrives', async () => {
    let release: (r: object) => void = () => {};
    onAsk = () => new Promise((r) => (release = r));
    await open();
    await userEvent.type(box(), 'run rate?');
    await userEvent.click(askButton());
    expect(await within(log()).findByText('Checking the match data…')).toBeTruthy();
    expect(askButton().textContent).toBe('Asking…');
    expect(askButton().disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Last wicket?' }) as HTMLButtonElement).disabled).toBe(true);
    release(RUN_RATE);
    await within(log()).findByText('Mumbai Monsoons are scoring at 8.76 an over.');
    await waitFor(() => expect(askButton().textContent).toBe('Ask'));
  });

  it('keeps earlier answers, oldest first, and they survive switching tabs', async () => {
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Run rate?' }));
    await within(log()).findByText('Mumbai Monsoons are scoring at 8.76 an over.');
    onAsk = () => REFUSAL;
    await userEvent.type(box(), 'weather?');
    await userEvent.click(askButton());
    await within(log()).findByText("I don't have that in this match's data.");
    expect(within(log()).getAllByText('You asked')).toHaveLength(2);

    await userEvent.click(screen.getByRole('tab', { name: 'Board' }));
    await userEvent.click(screen.getByRole('tab', { name: 'Ask' }));
    expect(within(log()).getAllByText('You asked')).toHaveLength(2);
    expect(within(log()).getAllByRole('listitem')[0]?.textContent).toContain("What's the run rate?");
  });

  it('renders the answer as plain text, never as HTML', async () => {
    onAsk = () => ({ ...RUN_RATE, answer: '<img src=x onerror=alert(1)> 8.76' });
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Run rate?' }));
    await within(log()).findByText('<img src=x onerror=alert(1)> 8.76');
    expect(log().querySelector('img')).toBeNull();
  });

  it('counts the question length and caps it at 300', async () => {
    await open();
    await userEvent.type(box(), 'hello');
    expect(screen.getByText('5/300')).toBeTruthy();
    expect(box().maxLength).toBe(300);
  });

  it('sends the login token when there is one', async () => {
    await open(true);
    await userEvent.click(screen.getByRole('button', { name: 'Run rate?' }));
    await within(log()).findByText('Mumbai Monsoons are scoring at 8.76 an over.');
    const call = (fetch as unknown as { mock: { calls: [unknown, RequestInit][] } }).mock.calls.find(([u]) => String(u).includes('/ask'));
    expect((call?.[1].headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });

  describe('problems', () => {
    it('429: counts down from Retry-After, keeps the question, then allows asking again', async () => {
      onAsk = () => new Response(JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'x' } }), { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '1' } });
      await open();
      await userEvent.type(box(), 'too fast');
      await userEvent.click(askButton());
      expect(await screen.findByText(/asking too fast/)).toBeTruthy();
      expect(askButton().textContent).toBe('Wait 1s');
      expect(askButton().disabled).toBe(true);
      expect(box().value).toBe('too fast');
      await waitFor(() => expect(askButton().textContent).toBe('Ask'), { timeout: 3000 });
      expect(askButton().disabled).toBe(false);
    });

    it('429 without Retry-After waits 30 seconds', async () => {
      onAsk = () => apiError(429, 'RATE_LIMITED');
      await open();
      await userEvent.click(screen.getByRole('button', { name: 'Run rate?' }));
      await waitFor(() => expect(askButton().textContent).toBe('Wait 30s'));
    });

    it('a server error says Ask is busy and keeps the question', async () => {
      onAsk = () => apiError(500, 'INTERNAL');
      await open();
      await userEvent.type(box(), 'run rate?');
      await userEvent.click(askButton());
      expect((await screen.findByRole('alert')).textContent).toBe('Ask is busy. Try again in a moment.');
      expect(box().value).toBe('run rate?');
      expect(askButton().disabled).toBe(false);
    });

    it('a network failure says so', async () => {
      onAsk = () => {
        throw new TypeError('Failed to fetch');
      };
      await open();
      await userEvent.type(box(), 'run rate?');
      await userEvent.click(askButton());
      expect((await screen.findByRole('alert')).textContent).toMatch(/Could not reach the server/);
    });

    it("400 shows the server's reason, 404 says the match is gone", async () => {
      onAsk = () => new Response(JSON.stringify({ error: { code: 'VALIDATION_ERROR', message: 'x', details: [{ field: 'question', message: 'Ask a question first' }] } }), { status: 400, headers: { 'Content-Type': 'application/json' } });
      await open();
      await userEvent.type(box(), 'x');
      await userEvent.click(askButton());
      expect((await screen.findByRole('alert')).textContent).toBe('Ask a question first');
      onAsk = () => apiError(404, 'MATCH_NOT_FOUND');
      await userEvent.click(askButton());
      await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('This match no longer exists.'));
    });

    it('clears an old problem when the next question starts', async () => {
      onAsk = () => apiError(500, 'INTERNAL');
      await open();
      await userEvent.type(box(), 'x');
      await userEvent.click(askButton());
      await screen.findByRole('alert');
      onAsk = () => RUN_RATE;
      await userEvent.click(askButton());
      await within(log()).findByText('Mumbai Monsoons are scoring at 8.76 an over.');
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });
});
