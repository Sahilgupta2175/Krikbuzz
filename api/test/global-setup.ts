import pg from 'pg';
import { migrate } from '../src/db/migrate.js';

export default async function setup() {
  const url = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/krikbuzz_test';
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
