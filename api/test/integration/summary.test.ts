import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { env } from '../../src/config/env.js';
import { pool } from '../../src/db/pool.js';
import { createSummaries, type InningsSummaryMessage } from '../../src/modules/ai/summary.service.js';
import { hub } from '../../src/modules/realtime/hub.js';
import { MatchRunner } from '../../src/modules/simulator/runner.js';
import { cleanupTestMatches, createTestMatch, sleep } from '../helpers/matches.js';

// A real 1-over-a-side match, played through the real pipeline until the innings have ended
async function playedMatch(opts: { untilMatchEnds?: boolean } = {}) {
  const id = await createTestMatch({ overs: 1 });
  const r = new MatchRunner(id, { minMs: 5, maxMs: 10, seed: () => 31 });
  let ends = 0;
  for (let i = 0; i < 80; i++) {
    const res = await r.stepOnce();
    if (!res) break;
    if (res.step.inningsEnded) ends += 1;
    if (ends >= (opts.untilMatchEnds ? 2 : 1)) break;
  }
  return id;
}
const stored = async (id: string, innings: number) => (await pool.query<{ summary: unknown }>('select summary from innings where match_id = $1 and number = $2', [id, innings])).rows[0]?.summary;

function setup(llm: { configured: boolean; complete: (...a: never[]) => Promise<string | null> }) {
  const published: InningsSummaryMessage[] = [];
  const s = createSummaries({ llm: llm as never, hub: { publish: (_i, m) => void published.push(m as InningsSummaryMessage) }, db: pool });
  return { s, published };
}
const reply = (text: string, highlights: string[] = ['one', 'two', 'three']) => JSON.stringify({ text, highlights });

beforeAll(cleanupTestMatches);
afterAll(async () => {
  await cleanupTestMatches();
  await pool.end();
});

describe('innings summary pipeline', () => {
  it('with no LLM: stores a template summary on the innings and sends it as its own message', async () => {
    const id = await playedMatch();
    const { s, published } = setup({ configured: false, complete: vi.fn() });
    const summary = await s.generate(id, 1);
    expect(summary).toMatchObject({ source: 'template' });
    const batting = (await pool.query<{ batting_team: string }>('select batting_team from innings where match_id = $1 and number = 1', [id])).rows[0]?.batting_team;
    expect(summary?.text).toMatch(new RegExp(`^${batting} made \\d+/\\d+ in \\d\\.\\d overs\\.$`));
    expect(summary?.highlights).toHaveLength(3);
    expect(await stored(id, 1)).toEqual(summary);
    expect(published).toEqual([{ type: 'innings_summary', match_id: id, innings: 1, summary }]);
  });

  it('uses the LLM text when the JSON is the right shape and passes the guard, and sends it only the facts', async () => {
    const id = await playedMatch();
    const complete = vi.fn().mockImplementation(async () => reply('A fine innings.', ['Top batting.', 'Tidy bowling.', 'A turning point.']));
    const { s, published } = setup({ configured: true, complete });
    const summary = await s.generate(id, 1);
    expect(summary).toEqual({ text: 'A fine innings.', highlights: ['Top batting.', 'Tidy bowling.', 'A turning point.'], source: 'llm' });
    expect(published[0]?.summary.source).toBe('llm');
    const call = complete.mock.calls[0]?.[0] as { purpose: string; user: string; json: boolean; temperature: number; system: string };
    expect(call).toMatchObject({ purpose: 'summary', json: true, temperature: 0 });
    const sent = JSON.parse(call.user) as { FACTS: Record<string, unknown>; HIGHLIGHTS: string[] };
    expect(Object.keys(sent)).toEqual(['FACTS', 'HIGHLIGHTS']);
    expect(sent.HIGHLIGHTS).toHaveLength(3);
    const batting = (await pool.query<{ batting_team: string }>('select batting_team from innings where match_id = $1 and number = 1', [id])).rows[0]?.batting_team;
    expect(sent.FACTS.batting_team).toBe(batting);
  });

  it.each([
    ['a made-up number in the text', reply('They made 999 runs.')],
    ['a made-up number in a highlight', reply('A fine innings.', ['Fine.', 'Rao hit 77.', 'Good.'])],
    ['a number word', reply('They made nine hundred and ninety.')],
    ['a banned word', reply('What a f*cking innings.')],
    ['not JSON', 'Here is a summary of the innings.'],
    ['two highlights', JSON.stringify({ text: 'x', highlights: ['a', 'b'] })],
    ['an empty highlight', reply('x', ['a', '*', 'c'])],
    ['nothing', null],
  ])('falls back to the template when the LLM has %s', async (_name, llmReply) => {
    const id = await playedMatch();
    const { s, published } = setup({ configured: true, complete: vi.fn().mockResolvedValue(llmReply) });
    const summary = await s.generate(id, 1);
    expect(summary?.source).toBe('template');
    expect(JSON.stringify(summary)).not.toMatch(/999|77|f\*ck|nine hundred/);
    expect(published).toHaveLength(1);
  });

  it('is safe to run twice: the first summary stays and is sent once', async () => {
    const id = await playedMatch();
    const { s, published } = setup({ configured: false, complete: vi.fn() });
    const first = await s.generate(id, 1);
    expect(await s.generate(id, 1)).toBeNull();
    expect(await stored(id, 1)).toEqual(first);
    expect(published).toHaveLength(1);
  });

  it('does nothing for an innings or a match that does not exist, and for an innings with no balls', async () => {
    const id = await createTestMatch();
    await pool.query(`insert into innings (match_id, number, batting_team, bowling_team) values ($1, 1, 'Mumbai Monsoons', 'Delhi Dynamos')`, [id]);
    const { s, published } = setup({ configured: false, complete: vi.fn() });
    expect(await s.generate(id, 1)).toBeNull();
    expect(await s.generate(id, 9)).toBeNull();
    expect(await s.generate('t-nothing', 1)).toBeNull();
    expect(published).toHaveLength(0);
  });

  it('a database failure is swallowed and nothing is sent', async () => {
    const id = await playedMatch();
    const published: unknown[] = [];
    const db = { query: vi.fn().mockRejectedValue(new Error('db down')) };
    const s = createSummaries({ llm: { configured: false, complete: vi.fn() as never }, hub: { publish: (_i, m) => void published.push(m) }, db: db as never });
    expect(await s.generate(id, 1)).toBeNull();
    expect(published).toHaveLength(0);
  });

  it('the second innings summary says what was chased and how the match ended', async () => {
    const id = await playedMatch({ untilMatchEnds: true });
    const { s } = setup({ configured: false, complete: vi.fn() });
    const second = await s.generate(id, 2);
    const result = (await pool.query<{ result: string }>('select result from innings where match_id = $1 and number = 2', [id])).rows[0]?.result;
    expect(result).toBeTruthy();
    expect(second?.text).toMatch(/, chasing \d+\./);
    expect(second?.text).toContain(`${result}.`);
  });
});

describe('after a real innings-ending ball (the hook in recordDelivery)', () => {
  it('the summary arrives as a separate message after the ball, and is stored', async () => {
    const id = await createTestMatch({ overs: 1 });
    const original = env.COMMENTARY;
    (env as { COMMENTARY: string }).COMMENTARY = 'on';
    const seen: string[] = [];
    const off = hub.subscribe(id, (m) => seen.push((m as { type: string }).type));
    try {
      const r = new MatchRunner(id, { minMs: 5, maxMs: 10, seed: () => 31 });
      for (let i = 0; i < 40; i++) {
        const res = await r.stepOnce();
        if (res?.step.inningsEnded) break;
      }
      for (let i = 0; i < 60 && !seen.includes('innings_summary'); i++) await sleep(25);
    } finally {
      off();
      (env as { COMMENTARY: string }).COMMENTARY = original;
    }
    expect(seen).toContain('innings_summary');
    expect(seen.lastIndexOf('ball')).toBeLessThan(seen.indexOf('innings_summary')); // the closing ball went out first
    expect(await stored(id, 1)).toMatchObject({ source: 'template' });
  });
});
