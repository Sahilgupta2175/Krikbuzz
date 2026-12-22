import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveMatchSnapshot } from '../src/lib/offline-snapshot';
import { useAuth } from '../src/stores/auth';
import type { Ball, InningsItem } from '../src/types/api';
import { FakeSocket, makeBall } from './helpers';
import { bowl } from './innings-data';
import { send } from './live';
import { aUser, detail, mockApi, renderAt, type Req } from './render';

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
const bar = (name: RegExp) => screen.getByRole('button', { name });
const story = () => screen.getByRole('region', { name: 'Over by over' });
const chosen = () => within(story()).getByRole('button', { name: /^Over \d+, /, pressed: true }).querySelector('.sr-only')?.textContent;
const heading = () => within(story()).getByRole('heading', { level: 3 }).textContent;
const strip = () => screen.getByRole('region', { name: 'The chase' }).textContent;

describe('over by over', () => {
  it('follows the latest completed over, and shows the unfinished one and those to come as such', async () => {
    await open();
    expect(chosen()).toBe('Over 2, 10 runs');
    expect(heading()).toBe('Back-to-back fours.');
    expect(story().textContent).toContain('From 20 off 114 to 10 off 108. Bowled by K. Sen.');
    expect(within(story()).getByText('Latest over')).toBeTruthy();
    expect(bar(/^Over 3, 2 runs so far$/)).toBeTruthy();
    expect((bar(/^Over 4, yet to be bowled$/) as HTMLButtonElement).disabled).toBe(true);
  });

  it('choosing an over changes the story and the feed, never the score or the chase', async () => {
    await open();
    const before = strip();
    await userEvent.click(bar(/^Over 1, 6 runs$/));
    expect(heading()).toBe('Six runs without a dot.');
    expect(screen.getByRole('heading', { name: 'Ball by ball, over 1' })).toBeTruthy();
    expect(within(screen.getByRole('log', { name: 'Ball-by-ball feed' })).getAllByRole('listitem')).toHaveLength(6);
    expect(strip()).toBe(before);

    await send(makeBall(32, { innings: 2, over: 2, ball_in_over: 2, runs_bat: 6, score: { ...CHASE.at(-1)!.score, runs: 24, legal_balls: 14, overs: '2.2' } }));
    expect(strip()).toContain('Delhi need 2 from 106 balls.'); // the match goes on above
    expect(chosen()).toBe('Over 1, 6 runs'); // the reader stays where they were
  });

  it('goes back to following: with the button, or by stepping onto the latest over', async () => {
    await open('/match/demo?over=2.1');
    expect(chosen()).toBe('Over 1, 6 runs');
    await userEvent.click(within(story()).getByRole('button', { name: 'Back to latest' }));
    expect(chosen()).toBe('Over 2, 10 runs');

    await userEvent.click(within(story()).getByRole('button', { name: 'Previous over' }));
    expect(within(story()).getByRole('button', { name: 'Previous over' })).toHaveProperty('disabled', true);
    await userEvent.click(within(story()).getByRole('button', { name: 'Next over' }));
    expect(within(story()).getByText('Latest over')).toBeTruthy();
  });

  it('opens the first innings, from the switch or from a link', async () => {
    await open();
    await userEvent.click(within(story()).getByRole('button', { name: 'Mumbai 25/1' }));
    expect(chosen()).toBe('Over 3, 14 runs');
    expect(heading()).toBe('Two sixes in the over.');
    expect(story().textContent).toContain('From 11/1 to 25/1.'); // no chase to speak of in a first innings
  });

  it.each(['2.9', '7.1', 'nonsense'])('a link to an over that is not here (%s) follows play instead', async (over) => {
    await open(`/match/demo?over=${over}`);
    expect(chosen()).toBe('Over 2, 10 runs');
  });

  it('is one stop for the Tab key; the arrow keys, Home and End move inside it', async () => {
    await open();
    const bars = within(story()).getAllByRole('button', { name: /^Over \d+, / });
    expect(bars.filter((b) => b.tabIndex === 0)).toHaveLength(1);
    bar(/^Over 2, /).focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(chosen()).toBe('Over 1, 6 runs');
    expect(document.activeElement).toBe(bar(/^Over 1, /));
    await userEvent.keyboard('{ArrowLeft}'); // nothing before the first
    expect(chosen()).toBe('Over 1, 6 runs');
    await userEvent.keyboard('{End}');
    expect(chosen()).toBe('Over 3, 2 runs so far');
    await userEvent.keyboard('{Home}');
    expect(chosen()).toBe('Over 1, 6 runs');
  });

  it('has the same figures as a table', async () => {
    await open();
    await userEvent.click(screen.getByText('Over by over as a table'));
    const rows = within(within(story()).getByRole('table')).getAllByRole('row').map((r) => [...r.children].map((c) => c.textContent));
    expect(rows).toEqual([['Over', 'Runs', 'Wickets', 'Score'], ['1', '6', '0', '6/0'], ['2', '10', '0', '16/0'], ['3 (so far)', '2', '0', '18/0']]);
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

    await userEvent.click(screen.getByRole('button', { name: 'The whole match' }));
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
    expect(within(log).getByRole('link', { name: 'Over 1: 6 runs' }).getAttribute('href')).toContain('over=2.1');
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
    const batting = () => screen.getByRole('table', { name: 'Batting' }).textContent;
    expect(batting()).toContain('Total (2.1 overs)18/0');
    await userEvent.click(screen.getByRole('button', { name: 'Mumbai 25/1' }));
    expect(batting()).toContain('Total (3.0 overs)25/1');
    expect(within(screen.getByRole('table', { name: 'Bowling' })).getAllByRole('row')).toHaveLength(3);
    expect(within(screen.getByRole('region', { name: 'Fall of wickets' })).getByText('9/1')).toBeTruthy();
  });

  it('says so when there is nothing to add up yet', async () => {
    await open('/match/demo?tab=scorecard', [makeBall(40)]);
    expect(await screen.findByText('No scorecard yet.')).toBeTruthy();
  });
});

describe('how the chase compares', () => {
  it('sets both innings side by side at the same stage', async () => {
    await open();
    const chart = screen.getByRole('region', { name: 'How the chase compares' });
    expect(chart.textContent).toContain('After 2.1 overs Delhi are 1 run ahead of Mumbai at the same stage.');
    expect(within(chart).getByRole('img').getAttribute('aria-label')).toBe('Runs after each ball. Delhi 18 after 2.1 overs, Mumbai 17 at the same stage and 25 in all.');
  });

  it('is not drawn in a first innings', async () => {
    await open('/match/demo', FIRST, detail({ last_seq: 18, innings: [item(1, 'Mumbai Monsoons', 'Delhi Dynamos', FIRST)] }));
    expect(screen.queryByRole('region', { name: 'How the chase compares' })).toBeNull();
  });
});

describe('copying the score', () => {
  const link = `${window.location.origin}/match/demo`;
  const TEXT = `Delhi Dynamos 18/0 (2.1 overs) vs Mumbai Monsoons 25/1. Delhi need 8 from 107 balls. ${link}`;

  it('copies the match as it stands, whatever over is on screen, and says so', async () => {
    const user = userEvent.setup();
    await open('/match/demo?over=1.1');
    await user.click(screen.getByRole('button', { name: 'Copy score' }));
    expect(await screen.findByRole('button', { name: 'Copied!' })).toBeTruthy();
    expect(await navigator.clipboard.readText()).toBe(TEXT);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Copy score' })).toBeTruthy(), { timeout: 3000 });
  });

  it('offers the line to copy by hand when the browser refuses', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    await open();
    await user.click(screen.getByRole('button', { name: 'Copy score' }));
    expect(((await screen.findByLabelText(/Your browser blocked copying/)) as HTMLInputElement).value).toBe(TEXT);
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
    expect(line()?.textContent).toMatch(/^When you left at .*, Delhi were 2\/0\. 16 runs since then\./);
    await userEvent.click(screen.getByRole('button', { name: 'Pick up from over 1' }));
    expect(chosen()).toBe('Over 1, 6 runs');
    expect(line()).toBeNull();
  });

  it('knows when a new innings started meanwhile, and can be dismissed', async () => {
    away(10 * MINUTE, BALLS.slice(0, 8));
    await open();
    expect(line()?.textContent).toContain('Mumbai were 10/1. A new innings has started since then.');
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
