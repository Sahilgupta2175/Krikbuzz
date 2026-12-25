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

  it('stops at 20 games, because anyone may use the public admin login', async () => {
    await setStatus('final-2026', 'completed');
    for (let i = 0; i < 25; i++) {
      await db.query(`update matches set status = 'completed' where not is_demo`);
      await seedMatches(db);
    }
    expect(await finals()).toHaveLength(20);
  });
});
