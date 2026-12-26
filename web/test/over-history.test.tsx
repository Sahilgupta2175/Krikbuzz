import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveMatchSnapshot } from '../src/lib/offline-snapshot';
import { useAuth } from '../src/stores/auth';
import type { Ball, InningsItem } from '../src/types/api';
import { FakeSocket, makeBall } from './helpers/socket';
import { bowl } from './helpers/innings-data';
import { send } from './helpers/live';
import { aUser, detail, mockApi, renderAt, type Req } from './helpers/render';

// Match 1 of the demo: Mumbai made 25 in their 3 overs, Delhi are chasing 26
const FIRST = bowl('4 4 1 0 0 W  0 1 0 1 0 0  6 6 1 1 0 0');
const CHASE = bowl('1 1 1 1 1 1  4 4 2 0 0 0  2', { innings: 2, firstSeq: 19, target: 26 });
const BALLS = [...FIRST, ...CHASE];
const item = (number: number, batting_team: string, bowling_team: string, balls: Ball[]): InningsItem => ({
  ...detail().innings[0]!, ...balls.at(-1)!.score, number, innings: number, batting_team, bowling_team, status: number === 1 ? 'completed' : 'live',
});
const MATCH = detail({
  current_innings: 2, last_seq: BALLS.length, score: { batting_team: 'Delhi Dynamos', ...CHASE.at(-1)!.score },
  innings: [item(1, 'Mumbai Monsoons', 'Delhi Dynamos', FIRST), item(2, 'Delhi Dynamos', 'Mumbai Monsoons', CHASE)],
});

let asked: Req[];
let posted: Req[];
beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  [asked, posted] = [[], []];
});

async function open(path = '/match/demo', balls = BALLS, match = MATCH) {
  mockApi({
    '/api/matches/demo': () => ({ match }),
    '/api/matches/demo/balls': () => ({ balls }),
    '/api/matches/demo/chat': (req) => {
      if (req.method === 'GET') return { messages: [] };
      posted.push(req);
      return { message: { id: 9, match_id: 'demo', user: { id: aUser.id, name: aUser.name }, text: (req.body as { text: string }).text, created_at: '2026-12-22T10:00:00.000Z' } };
    },
    '/api/matches/demo/predictions/me': () => ({ predictions: [], total_points: 0 }),
    '/api/matches/demo/ask': (req) => {
      asked.push(req);
      return { answer: 'Over 1 went for 9 runs.', refused: false, facts_used: [], as_of_seq: 6 };
    },
    '/api/health': () => ({ status: 'ok' }),
  });
  const view = renderAt(path);
  await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
  await act(async () => FakeSocket.last.open());
  await send({ type: 'replay_complete', match_id: 'demo', last_seq: balls.at(-1)!.seq });
  return view;
}
const story = () => screen.getByRole('region', { name: 'Runs each over' });
const chart = () => within(story()).getByRole('slider', { name: 'Overs' });
const chosen = () => chart().getAttribute('aria-valuetext');
const heading = () => within(story()).getByRole('heading', { level: 3 }).textContent;
const strip = () => screen.getByRole('region', { name: 'Current score' }).textContent;
const press = (keys: string) => {
  chart().focus();
  return userEvent.keyboard(keys);
};

describe('runs each over', () => {
  it('follows the latest completed over', async () => {
    await open();
    expect(chosen()).toBe('Delhi, over 2, 10 runs, no wicket. Latest.');
    expect(heading()).toBe('Back-to-back fours.');
    expect(within(story()).queryByRole('button', { name: 'Back to latest' })).toBeNull();
  });

  it('opening an over changes the words and the feed, never the score or the chase', async () => {
    await open();
    const before = strip();
    await press('{ArrowLeft}');
    expect(heading()).toBe('Six runs without a dot.');
    expect(story().textContent).toContain('From 26 off 120 to 20 off 114. T. Patkar bowled.');
    expect(screen.getByRole('heading', { name: 'Ball by ball, over 1' })).toBeTruthy();
    expect(within(screen.getByRole('log', { name: 'Ball-by-ball feed' })).getAllByRole('listitem')).toHaveLength(6);
    expect(strip()).toBe(before);

    await send(makeBall(32, { innings: 2, over: 2, ball_in_over: 2, runs_bat: 6, score: { ...CHASE.at(-1)!.score, runs: 24, legal_balls: 14, overs: '2.2' } }));
    expect(strip()).toContain('Need 2 from 106 balls'); // the match goes on above
    expect(chosen()).toBe('Delhi, over 1, 6 runs, no wicket.'); // the reader stays where they were
  });

  it('goes back to following: with the button, with Escape, or by stepping onto the latest over', async () => {
    await open('/match/demo?over=2.1');
    expect(chosen()).toBe('Delhi, over 1, 6 runs, no wicket.');
    await userEvent.click(within(story()).getByRole('button', { name: 'Back to latest' }));
    expect(chosen()).toContain('Latest.');

    await userEvent.click(within(story()).getByRole('button', { name: 'Previous over' }));
    expect(within(story()).getByRole('button', { name: 'Previous over' })).toHaveProperty('disabled', true);
    await userEvent.click(within(story()).getByRole('button', { name: 'Next over' }));
    expect(chosen()).toContain('Latest.');

    await press('{ArrowLeft}{Escape}');
    expect(chosen()).toContain('Latest.');
  });

  it('opens an over of the first innings from a link, and draws the other side on request', async () => {
    const view = await open('/match/demo?over=1.3');
    expect(chosen()).toBe('Mumbai, over 3, 14 runs, no wicket.');
    expect(heading()).toBe('Two sixes in the over.');
    expect(story().textContent).toContain('From 11/1 to 25/1.'); // no chase to speak of in a first innings
    view.unmount();

    FakeSocket.reset();
    await open();
    expect(chart().querySelectorAll('.o')).toHaveLength(0);
    await userEvent.click(within(story()).getByRole('button', { name: 'Show Mumbai' }));
    expect(chart().querySelectorAll('.o')).toHaveLength(3);
  });

  it('never offers the last match as the other side of this one', async () => {
    const last = bowl('1 1 1 1 1 1', { innings: 2, target: 9 });
    const now = bowl('4 4 1 0 0 1', { innings: 3, firstSeq: 7 });
    await open('/match/demo', [...last, ...now], detail({ last_seq: 12, innings: [item(2, 'Delhi Dynamos', 'Mumbai Monsoons', last), item(3, 'Mumbai Monsoons', 'Delhi Dynamos', now)] }));
    expect(chosen()).toBe('Mumbai, over 1, 10 runs, no wicket. Latest.');
    expect(within(story()).queryByRole('button', { name: /^Show/ })).toBeNull();
  });

  it.each(['2.9', '7.1', 'nonsense'])('a link to an over that is not here (%s) follows play instead', async (over) => {
    await open(`/match/demo?over=${over}`);
    expect(chosen()).toContain('Latest.');
  });

  it('is one stop for the Tab key; the arrow keys, Home and End move inside it', async () => {
    await open();
    await press('{ArrowLeft}{ArrowLeft}'); // nothing before the first
    expect(chart().getAttribute('aria-valuenow')).toBe('1');
    await press('{End}');
    expect(chosen()).toBe('Delhi, over 3, 2 runs, no wicket so far.');
    await press('{Home}');
    expect(chart().getAttribute('aria-valuenow')).toBe('1');
    expect(chart().getAttribute('aria-valuemax')).toBe('3');
  });

  it('a finger slides along it: the over opens on letting go, and a scroll of the page opens nothing', async () => {
    await open();
    const el = chart();
    el.getBoundingClientRect = () => ({ left: 0, width: 200 }) as DOMRect; // ten pixels an over
    const at = (clientX: number) => ({ clientX, pointerId: 1, pointerType: 'touch' });
    fireEvent.pointerDown(el, at(25));
    fireEvent.pointerMove(el, at(5));
    expect(story().textContent).toContain('Over 1, 6 runs'); // read under the finger
    expect(chosen()).toContain('Latest.'); // not opened yet
    fireEvent.pointerUp(el, at(5));
    expect(chosen()).toBe('Delhi, over 1, 6 runs, no wicket.');

    fireEvent.pointerDown(el, at(15));
    fireEvent.pointerCancel(el, at(15)); // the browser took the finger to scroll
    expect(chosen()).toBe('Delhi, over 1, 6 runs, no wicket.');
  });

  it('has the same figures as a table', async () => {
    await open();
    await userEvent.click(within(story()).getByText('As a table'));
    const rows = within(within(story()).getByRole('table')).getAllByRole('row').map((r) => [...r.children].map((c) => c.textContent));
    expect(rows).toEqual([['Over', 'Runs', 'Wkts', 'Score'], ['1', '6', '0', '6/0'], ['2', '10', '0', '16/0'], ['3 (so far)', '2', '0', '18/0']]);
  });

  it('says when a new innings begins in the feed', async () => {
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Show earlier balls' }));
    expect(screen.getByRole('log', { name: 'Ball-by-ball feed' }).textContent).toContain('The innings before ended on 25/1');
  });
});

describe('taking an over to another section', () => {
  it('Ask is limited to that over, and can be widened to the whole match', async () => {
    await open('/match/demo?over=2.1');
    await userEvent.click(screen.getByRole('button', { name: 'Ask about this over' }));
    expect(screen.getByRole('heading', { name: 'Ask about over 1' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'What happened?' }));
    expect(await screen.findByText('Over 1 went for 9 runs.')).toBeTruthy();
    expect(asked[0]?.body).toEqual({ question: 'What happened in this over?', over: { innings: 2, over: 0 } });
    expect(screen.getByRole('link', { name: 'See over 1' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'This match' }));
    await userEvent.click(screen.getByRole('button', { name: 'Run rate?' }));
    await waitFor(() => expect(asked).toHaveLength(2));
    expect(asked[1]?.body).toEqual({ question: "What's the run rate?" });
  });

  it('chat carries the reference, and shows the figures from the recorded balls', async () => {
    useAuth.getState().setSession('tok', aUser);
    await open('/match/demo?over=2.1');
    await userEvent.click(screen.getByRole('button', { name: 'Share in chat' }));
    expect(screen.getByText('Over 1: 6 runs')).toBeTruthy();
    await userEvent.type(screen.getByLabelText('Message'), 'Steady start');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(posted[0]?.body).toEqual({ text: '[Over 1, innings 2] Steady start' }));
    const log = screen.getByRole('log', { name: 'Chat messages' });
    expect(await within(log).findByText('Steady start')).toBeTruthy();
    expect(within(log).getByRole('link', { name: /^Over 1: 6 runs/ }).getAttribute('href')).toContain('over=2.1');
    expect(screen.queryByText(/^Sharing/)).toBeNull(); // sent, so no longer attached
  });

  it('a made-up score in a message is shown as plain words, never as an official figure', async () => {
    await open('/match/demo?tab=chat');
    await send({ type: 'chat', match_id: 'demo', message: { id: 3, match_id: 'demo', user: { id: 'x', name: 'Bala' }, text: '[Over 9, innings 2] Over 9: 36 runs', created_at: '2026-12-22T10:00:00.000Z' } });
    const log = screen.getByRole('log', { name: 'Chat messages' });
    expect(await within(log).findByText('Over 9: 36 runs')).toBeTruthy();
    expect(within(log).getByText('Over 9')).toBeTruthy(); // the reference alone: nothing recorded to show
    expect(within(log).queryByRole('link')).toBeNull();
  });
});

describe('scorecard section', () => {
  it('shows the innings being played, and the other one on request', async () => {
    await open('/match/demo?tab=scorecard');
    const batting = () => screen.getByRole('region', { name: / batting$/ }).textContent;
    expect(batting()).toMatch(/^Delhi18\/0 2\.1 overs/);
    await userEvent.click(screen.getByRole('button', { name: 'Mumbai' }));
    expect(batting()).toMatch(/^Mumbai25\/1 3\.0 overs/);
    expect(within(screen.getByRole('table', { name: 'Bowling' })).getAllByRole('row')).toHaveLength(3);
    const wickets = screen.getByRole('region', { name: 'Wickets' });
    expect(within(wickets).getByText('9/1')).toBeTruthy();
    expect(wickets.textContent).toContain('partnership of 9');
    await userEvent.click(within(wickets).getByRole('button')); // a wicket opens its over on Live
    expect(chosen()).toBe('Mumbai, over 1, 9 runs, 1 wicket.');
  });

  it('says so when there is nothing to add up yet', async () => {
    await open('/match/demo?tab=scorecard', [makeBall(40)]);
    expect(await screen.findByText('No scorecard yet.')).toBeTruthy();
  });
});

describe('how the chase compares', () => {
  it('sets both innings side by side at the same stage', async () => {
    await open('/match/demo?tab=compare');
    const chase = screen.getByRole('region', { name: '1 run ahead of Mumbai' });
    expect(chase.textContent).toContain('At the same stage, after 2.1 overs.');
    const lines = within(chase).getByRole('slider', { name: 'Overs compared' });
    expect(lines.getAttribute('aria-valuetext')).toBe('After 2.1 overs: Delhi 18, Mumbai 17');
    lines.focus();
    await userEvent.keyboard('{Home}');
    expect(lines.getAttribute('aria-valuetext')).toMatch(/^After 1\.0 overs: Delhi 6, Mumbai \d+$/);
  });

  it('is not offered in a first innings, and its address opens the card', async () => {
    await open('/match/demo?tab=compare', FIRST, detail({ last_seq: 18, innings: [item(1, 'Mumbai Monsoons', 'Delhi Dynamos', FIRST)] }));
    expect(screen.queryByRole('button', { name: 'Compare' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Mumbai batting' })).toBeTruthy();
  });
});

describe('sharing the score', () => {
  const url = `${window.location.origin}/match/demo`;
  const text = 'Delhi Dynamos 18/0 (2.1 overs) vs Mumbai Monsoons 25/1. Delhi need 8 from 107 balls.';
  const button = () => screen.getByRole('button', { name: 'Share score' });
  /** A phone: a finger, and a menu of its own to share with */
  const onPhone = (share: (data: ShareData) => Promise<void>) => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse'), addEventListener: () => {}, removeEventListener: () => {} }));
    Object.defineProperty(navigator, 'share', { configurable: true, value: vi.fn(share) });
    return navigator.share as unknown as ReturnType<typeof vi.fn>;
  };
  afterEach(() => void Reflect.deleteProperty(navigator, 'share'));

  it('stands beside the score, not in the top bar', async () => {
    await open();
    expect(button().closest('.panel')).toBeTruthy();
    expect(button().closest('header')).toBeNull();
    expect(screen.queryByRole('button', { name: /copy/i })).toBeNull();
  });

  it('with a mouse it copies the match as it stands, whatever over is on screen, and says so', async () => {
    const user = userEvent.setup();
    await open('/match/demo?over=1.1');
    Object.defineProperty(navigator, 'share', { configurable: true, value: vi.fn() }); // Windows has one too: a detour for one line of text
    await user.click(button());
    expect(await screen.findByText('Score copied')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
    expect(await navigator.clipboard.readText()).toBe(`${text} ${url}`);
    expect(navigator.share).not.toHaveBeenCalled();
    await waitFor(() => expect(button()).toBeTruthy(), { timeout: 3000 });
  });

  it('on a phone it opens the share menu, and nothing is copied', async () => {
    const user = userEvent.setup();
    const share = onPhone(async () => {});
    await open();
    await user.click(button());
    expect(share.mock.calls).toEqual([[{ text, url }]]);
    expect(screen.queryByText('Score copied')).toBeNull();
  });

  it('closing the share menu again is not an error', async () => {
    const user = userEvent.setup();
    const copy = vi.spyOn(navigator.clipboard, 'writeText');
    onPhone(() => Promise.reject(new DOMException('closed', 'AbortError')));
    await open();
    await user.click(button());
    expect(copy).not.toHaveBeenCalled();
    expect(screen.queryByText('Score copied')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('copies when the share menu cannot be opened', async () => {
    const user = userEvent.setup();
    onPhone(() => Promise.reject(new DOMException('no', 'NotAllowedError')));
    await open();
    await user.click(button());
    expect(await screen.findByText('Score copied')).toBeTruthy();
    expect(await navigator.clipboard.readText()).toBe(`${text} ${url}`);
  });

  it('offers the line to copy by hand when the browser refuses both', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    await open();
    await user.click(button());
    expect(((await screen.findByLabelText(/Your browser blocked copying/)) as HTMLInputElement).value).toBe(`${text} ${url}`);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByLabelText(/Your browser blocked copying/)).toBeNull();
  });
});

describe('since you left', () => {
  const MINUTE = 60_000;
  const away = (ms: number, balls = BALLS.slice(0, 20)) => saveMatchSnapshot(MATCH, balls, Date.now() - ms);
  const line = () => screen.queryByRole('complementary', { name: 'Since you left' });

  it('tells a returning fan what they missed and opens the over they left in', async () => {
    away(10 * MINUTE);
    await open();
    expect(line()?.textContent).toMatch(/^16 runs since you leftYou left at .*, when Delhi were 2\/0\./);
    await userEvent.click(screen.getByRole('button', { name: 'Catch up from over 1' }));
    expect(chosen()).toBe('Delhi, over 1, 6 runs, no wicket.');
    expect(line()).toBeNull();
  });

  it('knows when a new innings started meanwhile, and can be dismissed', async () => {
    away(10 * MINUTE, BALLS.slice(0, 8));
    await open();
    expect(line()?.textContent).toMatch(/^A new innings has started since you left.*Mumbai were 10\/1\./);
    await userEvent.click(within(line() as HTMLElement).getByRole('button', { name: 'Dismiss' }));
    expect(line()).toBeNull();
  });

  it.each([
    ['a quick refresh', 10_000, 20],
    ['only a few balls missed', 10 * MINUTE, BALLS.length - 3],
    ['yesterday\'s match', 24 * 60 * MINUTE, 20],
  ])('stays quiet after %s', async (_why, ms, seen) => {
    away(ms, BALLS.slice(0, seen));
    await open();
    expect(line()).toBeNull();
  });
});
