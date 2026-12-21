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
