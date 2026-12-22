import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runLiveCheck } from '../../scripts/live-check.js';
import { pool } from '../../src/db/pool.js';
import { MatchRunner } from '../../src/modules/simulator/runner.js';
import { cleanupTestMatches, createTestMatch } from '../helpers/matches.js';
import { cleanupTestUsers } from '../helpers/users.js';
import { startServer } from '../helpers/ws.js';

let srv: Awaited<ReturnType<typeof startServer>>;
let url: string;
beforeAll(async () => {
  srv = await startServer();
  url = srv.wsUrl('').replace(/^ws/, 'http').replace(/\/ws.*$/, '');
});
afterAll(async () => {
  await srv.close();
  await cleanupTestMatches();
  await cleanupTestUsers();
  await pool.end();
});

// A real account made through signup; admin is a role only the database can give
async function account(role: 'fan' | 'admin') {
  const who = { email: `pt+${randomUUID()}@test.krikbuzz.live`, password: `check-${randomUUID()}` };
  const res = await fetch(`${url}/api/auth/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...who, name: 'Checker' }),
  });
  expect(res.status).toBe(201);
  if (role === 'admin') await pool.query(`update users set role = 'admin' where email = $1`, [who.email]);
  return who;
}

describe('live check against a real server', () => {
  it('passes every check on a ticking match, and skips the logins it was not given', async () => {
    const id = await createTestMatch({ overs: 20 });
    const runner = new MatchRunner(id, { minMs: 40, maxMs: 60, seed: () => 31 });
    for (let i = 0; i < 8; i++) await runner.stepOnce();
    runner.start();

    const anonymous = await runLiveCheck({ url, matchId: id });
    const full = await runLiveCheck({ url, matchId: id, fan: await account('fan'), admin: await account('admin'), pollMs: 100 });
    await runner.shutdown();

    expect(anonymous.filter((c) => c.status === 'fail')).toEqual([]);
    expect(anonymous.filter((c) => c.status === 'skip').map((c) => c.name)).toEqual(['fan checks', 'admin checks']);
    expect(full.filter((c) => c.status !== 'pass')).toEqual([]);
    expect(full).toHaveLength(14);
  }, 60_000);

  it('reports a failure, without the password, when a login is wrong', async () => {
    const checks = await runLiveCheck({ url, matchId: 'demo', fan: { email: 'nobody@test.krikbuzz.live', password: 'not-the-password' } });
    const failed = checks.find((c) => c.name === 'fan login');
    expect(failed?.status).toBe('fail');
    expect(JSON.stringify(checks)).not.toContain('not-the-password');
  });
});

it('runs on a machine that has none of the server settings', () => {
  const run = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/live-check.ts'], {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
    encoding: 'utf8',
  });
  expect(run.stderr).toContain('Usage: npm run live-check');
}, 30_000);
