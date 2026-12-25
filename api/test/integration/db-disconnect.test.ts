import { afterAll, describe, expect, it } from 'vitest';
import { ballPool, pool } from '../../src/db/pool.js';
import { sleep } from '../helpers/matches.js';

afterAll(() => Promise.all([pool.end(), ballPool.end()]));

// Supabase drops idle connections during maintenance. An 'error' event nobody listens to would end the process.
describe('the database drops an idle connection', () => {
  it.each([
    ['pool', pool, ballPool],
    ['ballPool', ballPool, pool],
  ])('%s reports it and connects again on the next query', async (_name, victim, other) => {
    const pid = (await victim.query<{ pid: number }>('select pg_backend_pid() as pid')).rows[0]?.pid;
    const uncaught: string[] = [];
    const note = (err: Error) => void uncaught.push(err.message);
    process.on('uncaughtException', note);
    await other.query('select pg_terminate_backend($1)', [pid]);
    await sleep(200);
    process.off('uncaughtException', note);

    expect(uncaught).toEqual([]);
    const next = (await victim.query<{ pid: number }>('select pg_backend_pid() as pid')).rows[0]?.pid;
    expect(next).not.toBe(pid);
  });
});
