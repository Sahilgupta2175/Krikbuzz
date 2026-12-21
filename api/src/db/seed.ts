import bcrypt from 'bcryptjs';
import type { Pool } from 'pg';
import { upsertSeedUser } from '../modules/auth/users.repo.js';

export const SEED_ADMIN_EMAIL = 'admin@krikbuzz.live';
export const SEED_FAN_EMAIL = 'fan@krikbuzz.live';

// Idempotent: runs on every boot. These are the public test logins listed in the README (the brief
// requires them). The admin account can only start/stop/step simulations.
export async function seed(
  pool: Pool,
  opts: { adminPassword: string; fanPassword: string; cost: number },
): Promise<void> {
  await upsertSeedUser(pool, {
    email: SEED_ADMIN_EMAIL, name: 'Admin', role: 'admin', passwordHash: await bcrypt.hash(opts.adminPassword, opts.cost),
  });
  await upsertSeedUser(pool, {
    email: SEED_FAN_EMAIL, name: 'Fan', role: 'fan', passwordHash: await bcrypt.hash(opts.fanPassword, opts.cost),
  });
}
