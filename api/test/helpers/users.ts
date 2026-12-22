import { randomUUID } from 'node:crypto';
import { pool } from '../../src/db/pool.js';
import type { AuthUser } from '../../src/modules/auth/token.js';

// Fans created straight in the database (no password hashing), named so cleanup can find them
export async function createTestUser(name = 'Fan'): Promise<AuthUser> {
  const { rows } = await pool.query<{ id: string }>(
    `insert into users (email, name, password_hash) values ($1, $2, 'x') returning id`,
    [`pt+${randomUUID()}@test.krikbuzz.live`, name],
  );
  return { id: (rows[0] as { id: string }).id, role: 'fan', name };
}

export async function cleanupTestUsers(): Promise<void> {
  await pool.query(`delete from users where email like 'pt+%@test.krikbuzz.live'`);
}
