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

const connection = { connectionString: env.DATABASE_URL, ssl: sslOption() };

// Small pools on purpose: Supabase's free pooler has a low connection cap.
export const pool = new pg.Pool({ ...connection, max: 4 });

// The simulator writes on its own connection: a crowd of fans joining at once queues their replays on
// `pool`, and a ball must not wait in that queue.
export const ballPool = new pg.Pool({ ...connection, max: 1, allowExitOnIdle: true });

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
