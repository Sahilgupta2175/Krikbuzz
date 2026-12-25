import pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { migrate } from '../../src/db/migrate.js';
import { ballPool, pool } from '../../src/db/pool.js';
import { ballsSince } from '../../src/modules/matches/balls.repo.js';
import { hub } from '../../src/modules/realtime/hub.js';
import { MatchRunner } from '../../src/modules/simulator/runner.js';
import { cleanupTestMatches, createTestMatch, sleep } from '../helpers/matches.js';

// A lock held by somebody else stands for a database that accepts a query and does not answer it.
const blocker = new pg.Client({ connectionString: process.env.DATABASE_URL });

beforeAll(async () => {
  await blocker.connect();
  await cleanupTestMatches();
});
afterAll(async () => {
  await cleanupTestMatches();
  await Promise.all([blocker.end(), pool.end(), ballPool.end()]);
});

const timed = async <T>(work: PromiseLike<T>) => {
  const started = Date.now();
  return { result: await work, ms: Date.now() - started };
};
const UNAVAILABLE = { error: { code: 'UNAVAILABLE', message: 'The server is busy. Try again in a moment.' } };

describe('the database does not answer', () => {
  it('a request gets a 503 after a few seconds, and works again afterwards', { timeout: 30_000 }, async () => {
    const id = await createTestMatch();
    await blocker.query('begin; lock table matches in access exclusive mode');
    try {
      const { result, ms } = await timed(request(createApp()).get(`/api/matches/${id}`));
      expect(result.status).toBe(503);
      expect(result.body).toEqual(UNAVAILABLE);
      expect(ms).toBeLessThan(7_000);
    } finally {
      await blocker.query('rollback');
    }
    expect((await request(createApp()).get(`/api/matches/${id}`)).status).toBe(200);
  });

  it('a request that finds every connection taken does not wait for ever', { timeout: 30_000 }, async () => {
    const busy = await Promise.all(Array.from({ length: pool.options.max }, () => pool.connect()));
    try {
      const { result, ms } = await timed(request(createApp()).get('/api/matches'));
      expect(result.status).toBe(503);
      expect(result.body).toEqual(UNAVAILABLE);
      expect(ms).toBeLessThan(12_000);
    } finally {
      busy.forEach((c) => c.release());
    }
  });

  // The runner gives up on the write, but the database still finishes it: the ball exists and nobody was told
  it('a ball whose answer never came is sent to the fans, once, and play goes on', { timeout: 30_000 }, async () => {
    const id = await createTestMatch();
    const runner = new MatchRunner(id, { minMs: 5, maxMs: 10, seed: () => 4242 });
    const sent: number[] = [];
    const unsubscribe = hub.subscribe(id, (msg) => void ((msg as { type: string }).type === 'ball' && sent.push((msg as { seq: number }).seq)));
    await runner.stepOnce();

    await blocker.query('begin');
    await blocker.query('select 1 from matches where id = $1 for update', [id]);
    await expect(runner.stepOnce()).rejects.toThrow();
    await blocker.query('rollback');
    await sleep(300);

    for (let i = 0; i < 5; i++) await runner.stepOnce();
    unsubscribe();
    const stored = (await ballsSince(pool, id, 0, 100)).map((b) => b.seq);
    expect(stored.length).toBeGreaterThanOrEqual(5);
    expect(stored).toEqual(stored.map((_, i) => i + 1));
    expect(sent).toEqual(stored);
  });

  // Two servers start together during a deploy, and the second waits until the first has migrated
  it('a migration may wait longer than a request', { timeout: 30_000 }, async () => {
    await blocker.query('select pg_advisory_lock(727001)');
    const done = migrate(pool);
    await sleep(6_000);
    await blocker.query('select pg_advisory_unlock(727001)');
    expect(await done).toEqual([]);
  });
});
