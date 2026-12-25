import type { PoolClient } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../../src/db/pool.js';
import { insertMessage } from '../../src/modules/chat/chat.repo.js';
import { MatchRunner } from '../../src/modules/simulator/runner.js';
import { cleanupTestMatches, createTestMatch } from '../helpers/matches.js';
import { cleanupTestUsers, createTestUser } from '../helpers/users.js';

// Supabase can serve every table of this schema over its own public API, to a role that has all rights on the tables.
// Only Row Level Security stands in between, so each table needs it, and a new one too.
let match: string;
beforeAll(async () => {
  match = await createTestMatch();
  await new MatchRunner(match, { minMs: 5, maxMs: 10, seed: () => 4242 }).stepOnce();
  await insertMessage(pool, { matchId: match, userId: (await createTestUser()).id, text: 'hello', moderation: 'wordlist' });
});
afterAll(async () => {
  await cleanupTestMatches();
  await cleanupTestUsers();
  await pool.end();
});

/** Runs as a role with the rights Supabase gives to visitors. The role exists only inside this transaction. */
async function asVisitor(work: (db: PoolClient, attempt: (sql: string, values?: unknown[]) => Promise<string>) => Promise<void>) {
  const db = await pool.connect();
  try {
    await db.query(`begin; create role visitor; grant visitor to current_user; grant usage on schema public to visitor;
      grant all on all tables in schema public to visitor; grant all on all sequences in schema public to visitor; set local role visitor`);
    await work(db, async (sql, values) => {
      await db.query('savepoint s');
      const result = await db.query(sql, values).then((r) => (r.command === 'SELECT' ? JSON.stringify(r.rows[0]) : `${r.rowCount} rows`), (e: Error) => e.message);
      await db.query('rollback to s');
      return result;
    });
  } finally {
    await db.query('rollback');
    db.release();
  }
}

describe('what the public API of the database host could reach', () => {
  it('every table has Row Level Security', async () => {
    const { rows } = await pool.query(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity order by 1`);
    expect(rows.map((r) => r.relname)).toEqual([]);
  });

  it('no view and no function goes around it', async () => {
    const { rows } = await pool.query(`select relname as name from pg_class where relnamespace = 'public'::regnamespace and relkind in ('v', 'm')
      union all select proname from pg_proc where pronamespace = 'public'::regnamespace and prosecdef`);
    expect(rows).toEqual([]);
  });

  it('a visitor with all rights reads nothing and changes nothing', async () => {
    const seen = async (db: { query: typeof pool.query }, table: string) => Number((await db.query(`select count(*) from ${table}`)).rows[0].count);
    for (const table of ['users', 'matches', 'innings', 'balls', 'chat_messages']) expect(await seen(pool, table), table).toBeGreaterThan(0);
    await asVisitor(async (db, attempt) => {
      const { rows } = await pool.query(`select tablename from pg_tables where schemaname = 'public'`);
      for (const { tablename } of rows) expect(await seen(db as never, tablename), tablename).toBe(0);
      expect(await attempt(`update users set role = 'admin'`)).toBe('0 rows');
      expect(await attempt('delete from balls')).toBe('0 rows');
      expect(await attempt(`insert into users (email, name, password_hash, role) values ('v@test.krikbuzz.live', 'v', 'x', 'admin')`)).toMatch(/row-level security/);
      expect(await attempt(`select place_prediction(gen_random_uuid(), $1, 1, 5, '0-5')`, [match])).toMatch(/match_not_found/);
      expect(await attempt('select record_ball($1)', [{ match_id: match, owner: 'v', expected_seq: 1, lease_ms: 1000 }])).toBe('no such match');
    });
  });
});
