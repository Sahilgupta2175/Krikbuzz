import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { env } from '../../src/config/env.js';
import { pool } from '../../src/db/pool.js';
import { createCommentary, type CommentaryMessage } from '../../src/modules/ai/commentary.js';
import { LlmBudget } from '../../src/modules/ai/budget.js';
import { ballsSince } from '../../src/modules/matches/balls.repo.js';
import { Hub, hub } from '../../src/modules/realtime/hub.js';
import { MatchRunner } from '../../src/modules/simulator/runner.js';
import { cleanupTestMatches, createTestMatch, sleep } from '../helpers/matches.js';

const open = { allowCommentary: () => true };
const closed = { allowCommentary: () => false };

// A match with n real balls, stored through the same path as live play
async function matchWithBalls(n: number) {
  const id = await createTestMatch();
  const r = new MatchRunner(id, { minMs: 5, maxMs: 10, seed: () => 31 });
  for (let i = 0; i < n; i++) await r.stepOnce();
  return { id, balls: await ballsSince(pool, id, 0, 50) };
}
const stored = async (id: string) =>
  (await pool.query<{ seq: string; commentary: string | null; commentary_source: string | null }>('select seq, commentary, commentary_source from balls where match_id = $1 order by seq', [id])).rows;

function setup(llm: { configured: boolean; complete: (...a: never[]) => Promise<string | null> }, budget: { allowCommentary: () => boolean } = open) {
  const published: CommentaryMessage[] = [];
  const fakeHub = { publish: (_id: string, m: unknown) => void published.push(m as CommentaryMessage), subscriberCount: () => 3 };
  return { published, c: createCommentary({ llm: llm as never, budget, hub: fakeHub, db: pool }) };
}

beforeAll(cleanupTestMatches);
afterAll(async () => {
  await cleanupTestMatches();
  await pool.end();
});

describe('commentary pipeline', () => {
  it('writes a template line when no LLM is configured, stores it and sends it as its own message', async () => {
    const { id, balls } = await matchWithBalls(1);
    const { c, published } = setup({ configured: false, complete: vi.fn() });
    c.enqueue(id, balls[0]!);
    await c.drain();
    const [row] = await stored(id);
    expect(row?.commentary_source).toBe('template');
    expect(row?.commentary).toBeTruthy();
    expect(published).toEqual([{ type: 'commentary', match_id: id, seq: 1, text: row?.commentary, source: 'template' }]);
  });

  it('uses the LLM line when it passes the checks, and sends only that ball to the LLM', async () => {
    const { id, balls } = await matchWithBalls(1);
    const complete = vi.fn().mockResolvedValue('"Lovely timing from the batter."\nsecond line ignored');
    const { c, published } = setup({ configured: true, complete });
    c.enqueue(id, balls[0]!);
    await c.drain();
    expect(published[0]).toMatchObject({ source: 'llm', text: 'Lovely timing from the batter.' });
    expect((await stored(id))[0]).toMatchObject({ commentary: 'Lovely timing from the batter.', commentary_source: 'llm' });
    const call = complete.mock.calls[0]?.[0] as { purpose: string; user: string; maxTokens: number };
    expect(call.purpose).toBe('commentary');
    const sent = JSON.parse(call.user) as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(['batter', 'bowler', 'dismissal', 'extra_type', 'extras', 'over', 'runs_bat', 'score_after', 'wicket']);
  });

  it.each([
    ['invents a number', 'Rao smashes it for 77 runs.'],
    ['has a banned word', 'What a f*cking shot'],
    ['is empty', '   '],
    ['is nothing', null],
  ])('falls back to a template when the LLM line %s', async (_name, reply) => {
    const { id, balls } = await matchWithBalls(1);
    const { c, published } = setup({ configured: true, complete: vi.fn().mockResolvedValue(reply) });
    c.enqueue(id, balls[0]!);
    await c.drain();
    expect(published[0]?.source).toBe('template');
    expect(published[0]?.text).not.toMatch(/77|f\*ck/);
  });

  it('does not call the LLM when the budget says no (nobody watching, minute spent)', async () => {
    const { id, balls } = await matchWithBalls(1);
    const complete = vi.fn().mockResolvedValue('A fine line.');
    const { c, published } = setup({ configured: true, complete }, closed);
    c.enqueue(id, balls[0]!);
    await c.drain();
    expect(complete).not.toHaveBeenCalled();
    expect(published[0]?.source).toBe('template');
  });

  it('skips the LLM for a match nobody watches (real budget, no subscribers)', async () => {
    const { id, balls } = await matchWithBalls(1);
    const complete = vi.fn().mockResolvedValue('A fine line.');
    const emptyHub = { publish: vi.fn(), subscriberCount: () => 0 };
    const c = createCommentary({ llm: { configured: true, complete: complete as never }, budget: new LlmBudget({ maxRpm: 25, reserveRpm: 8, commentaryPerMin: 10, maxPerDay: 100 }), hub: emptyHub, db: pool });
    c.enqueue(id, balls[0]!);
    await c.drain();
    expect(complete).not.toHaveBeenCalled();
    expect(emptyHub.publish).toHaveBeenCalledTimes(1);
  });

  it('enqueue returns at once even when the LLM is very slow, so a ball is never held back', async () => {
    const { id, balls } = await matchWithBalls(1);
    let release: (v: string) => void = () => {};
    const slow = new Promise<string>((r) => (release = r));
    const { c, published } = setup({ configured: true, complete: () => slow });
    const started = Date.now();
    c.enqueue(id, balls[0]!);
    expect(Date.now() - started).toBeLessThan(50);
    expect(c.pending).toBe(1);
    expect(published).toHaveLength(0);
    release('Better late than never.');
    await c.drain();
    expect(published[0]?.text).toBe('Better late than never.');
  });

  it('when the queue backs up, the oldest waiting balls get templates and every ball still gets a line', async () => {
    const { id, balls } = await matchWithBalls(14);
    const releases: ((v: string) => void)[] = [];
    const complete = vi.fn(() => new Promise<string>((r) => releases.push(r)));
    const { c, published } = setup({ configured: true, complete: complete as never });
    for (const b of balls) c.enqueue(id, b);
    // each template line needs a database write first, so wait for both rather than for a fixed time
    for (let i = 0; i < 200 && published.length < 2; i++) await sleep(10);
    // balls 3 and 4 were pushed out of the full queue: template lines at once, while the LLM is still busy with 1 and 2
    expect(published.map((p) => p.seq).sort((a, b) => a - b)).toEqual([3, 4]);
    expect(published.every((p) => p.source === 'template')).toBe(true);
    for (let i = 0; i < 30; i++) {
      for (const r of releases.splice(0)) r('Nicely played.');
      await sleep(5);
      if (c.pending === 0) break;
    }
    await c.drain();
    const rows = await stored(id);
    expect(rows).toHaveLength(14);
    expect(rows.every((r) => r.commentary && r.commentary_source)).toBe(true);
    expect(rows.filter((r) => r.commentary_source === 'template').map((r) => Number(r.seq))).toEqual([3, 4]);
    expect(published).toHaveLength(14);
  });

  it('never overwrites a line that already exists, and sends nothing the second time', async () => {
    const { id, balls } = await matchWithBalls(1);
    const { c, published } = setup({ configured: false, complete: vi.fn() });
    c.enqueue(id, balls[0]!);
    await c.drain();
    const first = (await stored(id))[0]?.commentary;
    c.enqueue(id, balls[0]!);
    await c.drain();
    expect((await stored(id))[0]?.commentary).toBe(first);
    expect(published).toHaveLength(1);
  });

  it('a database failure is logged and swallowed: the pipeline keeps going', async () => {
    const { id, balls } = await matchWithBalls(2);
    const db = { query: vi.fn().mockRejectedValueOnce(new Error('db down')).mockImplementation((...a: unknown[]) => (pool.query as (...x: unknown[]) => unknown)(...a)) };
    const published: unknown[] = [];
    const c = createCommentary({ llm: { configured: false, complete: vi.fn() as never }, hub: { publish: (_i, m) => void published.push(m), subscriberCount: () => 1 }, db: db as never });
    c.enqueue(id, balls[0]!);
    c.enqueue(id, balls[1]!);
    await c.drain();
    expect(published).toHaveLength(1); // the first failed, the second went through
  });

  it('a ball whose match was deleted is ignored quietly', async () => {
    const { id, balls } = await matchWithBalls(1);
    await cleanupTestMatches();
    const { c, published } = setup({ configured: false, complete: vi.fn() });
    c.enqueue(id, balls[0]!);
    await c.drain();
    expect(published).toHaveLength(0);
  });
});

describe('lines that were lost', () => {
  it('are written later from the template, but never for a ball whose own line may still be on its way', async () => {
    const { id } = await matchWithBalls(3);
    await pool.query(`update balls set created_at = now() - interval '5 minutes' where match_id = $1 and seq < 3`, [id]);
    await pool.query(`update balls set commentary = 'its own line', commentary_source = 'llm' where match_id = $1 and seq = 1`, [id]);
    const { c, published } = setup({ configured: false, complete: vi.fn() });
    await c.fill();
    expect((await stored(id)).map((b) => b.commentary_source)).toEqual(['llm', 'template', null]);
    expect(published.filter((m) => m.match_id === id).map((m) => m.seq)).toEqual([2]);
  });
});

describe('commentary after a real delivery (the hook in recordDelivery)', () => {
  it('the ball is published first, its commentary follows as a separate message with the same seq', async () => {
    const id = await createTestMatch();
    const original = env.COMMENTARY;
    (env as { COMMENTARY: string }).COMMENTARY = 'on';
    const seen: { type: string; seq: number }[] = [];
    const off = hub.subscribe(id, (m) => seen.push(m as { type: string; seq: number }));
    try {
      await new MatchRunner(id, { minMs: 5, maxMs: 10, seed: () => 7 }).stepOnce();
      for (let i = 0; i < 40 && seen.length < 2; i++) await sleep(25);
    } finally {
      off();
      (env as { COMMENTARY: string }).COMMENTARY = original;
    }
    expect(seen.map((m) => m.type)).toEqual(['ball', 'commentary']);
    expect(seen[1]?.seq).toBe(seen[0]?.seq);
    const replay = await ballsSince(pool, id, 0, 5);
    expect(replay[0]?.commentary).toBeTruthy(); // a fan who joins later sees it in the replay
  });
});

// keep the unused import honest: the Hub class is what the pipeline publishes through
void Hub;
