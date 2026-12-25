import { readdir, readFile } from 'node:fs/promises';
import type { Pool, QueryConfig, QueryResultRow } from 'pg';

const MIGRATIONS_DIR = new URL('../../migrations/', import.meta.url);
const LOCK_KEY = 727001; // arbitrary constant: only one instance migrates at a time
const MIGRATION_TIMEOUT_MS = 5 * 60_000; // waiting for another instance, or changing a large table, outlasts the pool's limit

// Applies migrations/NNN_name.sql in order, each in its own transaction, forward-only.
// An advisory lock makes it safe if two instances boot together (docs/05 section 9).
export async function migrate(pool: Pool): Promise<string[]> {
  const client = await pool.connect();
  const run = <T extends QueryResultRow>(text: string, values?: unknown[]) => client.query<T>({ text, values, query_timeout: MIGRATION_TIMEOUT_MS } as QueryConfig);
  const applied: string[] = [];
  try {
    await run('select pg_advisory_lock($1)', [LOCK_KEY]);
    await run(
      `create table if not exists schema_migrations (
         version text primary key, applied_at timestamptz not null default now())`,
    );
    const done = new Set(
      (await run<{ version: string }>('select version from schema_migrations')).rows.map((r) => r.version),
    );
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();
    for (const file of files) {
      if (done.has(file)) continue;
      const sql = await readFile(new URL(file, MIGRATIONS_DIR), 'utf8');
      await client.query('begin');
      try {
        await run(sql);
        await client.query('insert into schema_migrations (version) values ($1)', [file]);
        await client.query('commit');
        applied.push(file);
      } catch (err) {
        await client.query('rollback');
        throw err;
      }
    }
    return applied;
  } finally {
    await client.query('select pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => undefined);
    client.release();
  }
}
