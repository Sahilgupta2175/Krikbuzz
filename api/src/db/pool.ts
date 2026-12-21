import pg from 'pg';
import { env } from '../config/env.js';

function sslOption(): pg.PoolConfig['ssl'] {
  const host = new URL(env.DATABASE_URL).hostname;
  const local = ['localhost', '127.0.0.1', '::1'].includes(host);
  switch (env.DATABASE_SSL) {
    case 'disable':
      return false;
    case 'no-verify':
      return { rejectUnauthorized: false };
    case 'verify':
      return true;
    default:
      return local ? false : true;
  }
}

// Small pool on purpose: Supabase's free pooler has a low connection cap.
export const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 5, ssl: sslOption() });

// Runs fn inside one transaction: commit on success, roll everything back on any error.
export async function tx<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}
