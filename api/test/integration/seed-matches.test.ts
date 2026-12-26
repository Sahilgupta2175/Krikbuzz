import type { PoolClient } from 'pg';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../../src/db/pool.js';
import { seedMatches } from '../../src/db/seed.js';

// Each test runs in a transaction that is rolled back, so the shared matches stay as they are
let db: PoolClient;
beforeEach(async () => {
  db = await pool.connect();
  await db.query('begin');
  await db.query(`delete from matches where id like 'final-2026%'`);
  await seedMatches(db);
  await db.query(`update matches set status = 'completed' where not is_demo and id <> 'final-2026'`); // left over from other tests
});
afterEach(async () => {
  await db.query('rollback');
  db.release();
});
afterAll(() => pool.end());

const setStatus = (id: string, status: string) => db.query('update matches set status = $2 where id = $1', [id, status]);
const finals = async () => (await db.query(`select id, status from matches where id like 'final-2026%' order by created_at, id`)).rows.map((r) => `${r.id} ${r.status}`);

describe('a server start leaves an admin a match to start', () => {
  it('adds one new match when every match but the demo is finished, and only one', async () => {
    await setStatus('final-2026', 'completed');
    await seedMatches(db);
    await seedMatches(db); // the next start, with nothing bowled in between
    expect(await finals()).toEqual(['final-2026 completed', 'final-2026-2 scheduled']);

    await setStatus('final-2026-2', 'completed');
    await seedMatches(db);
    expect(await finals()).toEqual(['final-2026 completed', 'final-2026-2 completed', 'final-2026-3 scheduled']);
  });

  it.each(['scheduled', 'live'])('adds nothing while a match is %s', async (status) => {
    await setStatus('final-2026', status);
    await seedMatches(db);
    expect(await finals()).toEqual([`final-2026 ${status}`]);
  });

  // The admin login is public. The matches it can play out must not fill the database, and must never run out either.
  it('keeps 20 games and always one to start: the oldest makes room, and the first one always stays', async () => {
    for (let i = 0; i < 25; i++) {
      await db.query(`update matches set status = 'completed' where not is_demo`);
      await seedMatches(db);
      expect((await finals()).filter((m) => m.endsWith('scheduled'))).toEqual([`final-2026-${i + 2} scheduled`]);
    }
    const kept = (await finals()).map((m) => m.split(' ')[0]);
    expect(kept).toHaveLength(20);
    expect(kept).toEqual(expect.arrayContaining(['final-2026', 'final-2026-8', 'final-2026-26']));
    expect(kept).not.toContain('final-2026-7');
  });

  it('counts on from the newest game, also after somebody has deleted old ones', async () => {
    await db.query(`update matches set status = 'completed' where not is_demo`);
    await seedMatches(db); // final-2026-2
    await setStatus('final-2026-2', 'completed');
    await seedMatches(db); // final-2026-3
    await setStatus('final-2026-3', 'completed');
    await db.query(`delete from matches where id = 'final-2026-2'`);
    await seedMatches(db);
    expect(await finals()).toContain('final-2026-4 scheduled');
  });
});
