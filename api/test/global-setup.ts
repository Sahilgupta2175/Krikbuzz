import pg from 'pg';
import { migrate } from '../src/db/migrate.js';

export default async function setup() {
  const url = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/krikbuzz_test';
  if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) throw new Error('The tests delete users and matches, so they only run on a local database. Check DATABASE_URL.');
  const pool = new pg.Pool({ connectionString: url, max: 1 });
  try {
    await migrate(pool);
  } catch (err) {
    throw new Error(
      `Cannot prepare the test database at ${url.replace(/:[^:@/]*@/, ':***@')}. ` +
        `Run "docker compose up -d" from the repo root first. Cause: ${(err as Error).message}`,
      { cause: err },
    );
  } finally {
    await pool.end();
  }
}
