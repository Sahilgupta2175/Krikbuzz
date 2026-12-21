import { randomUUID } from 'node:crypto';
import { pool } from '../../src/db/pool.js';

// Test matches are named t-xxxxxxxx so they can never collide with the seeded `demo` and `final-2026`
export async function createTestMatch(o: { overs?: number; isDemo?: boolean } = {}): Promise<string> {
  const id = `t-${randomUUID().slice(0, 8)}`;
  await pool.query(
    `insert into matches (id, title, team_a, team_b, overs_per_innings, is_demo) values ($1, 'Test match', 'Mumbai Monsoons', 'Delhi Dynamos', $2, $3)`,
    [id, o.overs ?? 20, o.isDemo ?? false],
  );
  return id;
}

export async function cleanupTestMatches(): Promise<void> {
  await pool.query(`delete from matches where id like 't-%'`);
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
