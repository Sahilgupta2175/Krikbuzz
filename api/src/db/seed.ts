import bcrypt from 'bcrypt';
import type { Pool, PoolClient } from 'pg';
import { upsertSeedUser } from '../modules/auth/users.repo.js';
import { addNextMatch } from '../modules/matches/matches.repo.js';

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

// The two matches every environment has. `on conflict do nothing` so a restart never resets a live demo.
export async function seedMatches(db: Pool | PoolClient): Promise<void> {
  await db.query(
    `insert into matches (id, title, team_a, team_b, is_demo, status) values
       ('demo', 'Krikbuzz Demo League', 'Mumbai Monsoons', 'Delhi Dynamos', true, 'live'),
       ('final-2026', 'Krikbuzz Final 2026', 'Chennai Cyclones', 'Kolkata Comets', false, 'scheduled')
     on conflict (id) do nothing`,
  );
  await addNextMatch(db);
}
