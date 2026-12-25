import pg from 'pg';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';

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

const connection = {
  connectionString: env.DATABASE_URL,
  ssl: sslOption(),
  // A database that stops answering must not hold a request for ever. The wait for a connection is the longer one:
  // when a crowd predicts together, the last of them queue for several seconds and still get through.
  query_timeout: 5_000,
  connectionTimeoutMillis: 10_000,
};

// Small pools on purpose: Supabase's free pooler has a low connection cap.
export const pool = new pg.Pool({ ...connection, max: 4 });

// The simulator writes on its own connection: a crowd of fans joining at once queues their replays on
// `pool`, and a ball must not wait in that queue.
export const ballPool = new pg.Pool({ ...connection, max: 1, allowExitOnIdle: true });

// The database can close an idle connection at any time (maintenance, a pooler restart). The pool drops that
// connection and opens a new one when it needs it, but an 'error' event with no listener would end the process.
for (const p of [pool, ballPool]) p.on('error', (err) => logger.warn({ err: { message: err.message } }, 'db.connection_lost'));
