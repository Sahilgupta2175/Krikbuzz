import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { pool } from '../../src/db/pool.js';
import { seedMatches } from '../../src/db/seed.js';
import { recordDelivery } from '../../src/modules/matches/balls.service.js';
import { ballsSince } from '../../src/modules/matches/balls.repo.js';
import { scoreSnapshot, sumBalls } from '../../src/modules/matches/scoreboard.js';
import { hub } from '../../src/modules/realtime/hub.js';
import { pruneDemoMatches } from '../../src/modules/maintenance/retention.js';
import { newMatchState, nextDelivery } from '../../src/modules/simulator/engine.js';
import { SimulatorManager } from '../../src/modules/simulator/manager.js';
import { MatchRunner } from '../../src/modules/simulator/runner.js';
import { cleanupTestMatches, createTestMatch, sleep } from '../helpers/matches.js';

const runner = (id: string, seed = 4242) => new MatchRunner(id, { minMs: 5, maxMs: 10, seed: () => seed });
const stepN = async (r: MatchRunner, n: number) => {
  for (let i = 0; i < n; i++) await r.stepOnce();
};
// A restart: the old process hands the match over on its way out
const runThenStop = async (r: MatchRunner, n: number) => {
  await stepN(r, n);
  await r.shutdown();
};
const driver = (expectedSeq: number) => ({ owner: 'test', expectedSeq, leaseMs: 1000 });
const lastSeq = async (id: string) => Number((await pool.query('select last_seq from matches where id = $1', [id])).rows[0].last_seq);

afterAll(async () => {
  await cleanupTestMatches();
  await pool.end();
});
beforeAll(cleanupTestMatches);

describe('recording balls (M2)', () => {
  it('assigns seq 1..N with no gaps and keeps last_seq in step', async () => {
    const id = await createTestMatch();
    await stepN(runner(id), 60);
    const { rows } = await pool.query('select seq from balls where match_id = $1 order by seq', [id]);
    expect(rows.map((r) => Number(r.seq))).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
    expect(await lastSeq(id)).toBe(60);
  });

  it('creates the innings row and keeps the match live', async () => {
    const id = await createTestMatch();
    await stepN(runner(id), 3);
    const innings = await pool.query('select number, batting_team, bowling_team, status from innings where match_id = $1', [id]);
    expect(innings.rows).toHaveLength(1);
    expect(innings.rows[0].batting_team).not.toBe(innings.rows[0].bowling_team);
    expect((await pool.query('select status from matches where id = $1', [id])).rows[0].status).toBe('live');
  });

  it('publishes only after the commit: the ball is already visible to another connection', async () => {
    const id = await createTestMatch();
    const checks: Promise<number>[] = [];
    const unsubscribe = hub.subscribe(id, (msg) => {
      const { seq } = msg as { seq: number };
      checks.push(pool.query('select 1 from balls where match_id = $1 and seq = $2', [id, seq]).then((r) => r.rowCount ?? 0));
    });
    await stepN(runner(id), 20);
    unsubscribe();
    expect(checks).toHaveLength(20);
    expect(await Promise.all(checks)).toEqual(Array(20).fill(1));
  });

  it('a failed insert rolls everything back, including the seq counter (no gap)', async () => {
    const id = await createTestMatch();
    await runThenStop(runner(id), 5);
    const before = nextDelivery(newMatchState({ seed: 1, innings: 1, matchNumber: 1, teams: [0, 1], oversPerInnings: 20, isDemo: false }));
    const broken = { ...before, delivery: { ...before.delivery, runs_bat: 9 } }; // violates the runs_bat check
    const state = newMatchState({ seed: 1, innings: 1, matchNumber: 1, teams: [0, 1], oversPerInnings: 20, isDemo: false });
    await expect(recordDelivery(id, broken, state, driver(5))).rejects.toThrow();
    expect(await lastSeq(id)).toBe(5);

    await stepN(runner(id), 1);
    const { rows } = await pool.query('select seq from balls where match_id = $1 order by seq', [id]);
    expect(rows.map((r) => Number(r.seq))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('the sides named in the match play it, and nobody else steps in for a side we do not know', async () => {
    const named = async (a: string, b: string) => {
      const id = await createTestMatch();
      await pool.query('update matches set team_a = $2, team_b = $3 where id = $1', [id, a, b]);
      return new MatchRunner(id, { minMs: 5, maxMs: 10, seed: () => 1 }).stepOnce().then(
        async () => (await pool.query('select batting_team, bowling_team from innings where match_id = $1', [id])).rows.flatMap((r) => [r.batting_team, r.bowling_team]).sort(),
        (err: { code?: string }) => err.code,
      );
    };
    expect(await named('Delhi Dynamos', 'Mumbai Monsoons')).toEqual(['Delhi Dynamos', 'Mumbai Monsoons']);
    expect(await named('India', 'Australia')).toBe('UNKNOWN_TEAMS');
    expect(await named('Delhi Dynamos', 'Delhi Dynamos')).toBe('UNKNOWN_TEAMS');
  });

  it('refuses a ball for an unknown match', async () => {
    const state = newMatchState({ seed: 1, innings: 1, matchNumber: 1, teams: [0, 1], oversPerInnings: 20, isDemo: false });
    await expect(recordDelivery('t-nonexist', nextDelivery(state), state, driver(0))).rejects.toThrow(/No such match/);
  });
});

describe('restart resume', () => {
  const shape = (rows: Record<string, unknown>[]) =>
    rows.map((r) => [r.seq, r.innings, r.over_no, r.ball_in_over, r.runs_bat, r.extras, r.extra_type, r.wicket, r.batter, r.bowler].join('|'));
  const read = async (id: string) => shape((await pool.query('select * from balls where match_id = $1 order by seq', [id])).rows);

  it('a fresh runner loaded from the database continues exactly as an uninterrupted run would', async () => {
    const straight = await createTestMatch();
    await stepN(runner(straight, 777), 150);

    const interrupted = await createTestMatch();
    await runThenStop(runner(interrupted, 777), 70); // process stops here
    await stepN(runner(interrupted, 999), 80); // a brand-new runner: the seed is ignored, the saved state wins

    expect(await read(interrupted)).toEqual(await read(straight));
  });

  it('seq keeps counting after the restart', async () => {
    const id = await createTestMatch();
    await runThenStop(runner(id), 10);
    await stepN(runner(id), 10);
    expect(await lastSeq(id)).toBe(20);
  });
});

describe('the scoreboard is worked out from the stored rows', () => {
  it('every ball carries the score after it, equal to a fresh fold of the rows up to it', async () => {
    const id = await createTestMatch({ overs: 3 });
    await stepN(runner(id, 31), 70);
    const balls = await ballsSince(pool, id, 0, 2000);
    expect(balls.length).toBeGreaterThan(30);

    const rows = (await pool.query('select * from balls where match_id = $1 order by seq', [id])).rows;
    const innings = (await pool.query('select number, target from innings where match_id = $1', [id])).rows;
    for (const ball of balls) {
      const upTo = rows.filter((r) => r.innings === ball.innings && Number(r.seq) <= ball.seq);
      const target = innings.find((i) => i.number === ball.innings)?.target ?? null;
      expect(ball.score).toEqual(scoreSnapshot(sumBalls(upTo), { innings: ball.innings, target, oversPerInnings: 3 }));
    }
  });

  it('a replay that starts mid-innings still shows the correct running score', async () => {
    const id = await createTestMatch();
    await stepN(runner(id), 40);
    const all = await ballsSince(pool, id, 0, 2000);
    const tail = await ballsSince(pool, id, 25, 2000);
    expect(tail.map((b) => b.seq)).toEqual(all.filter((b) => b.seq > 25).map((b) => b.seq));
    expect(tail).toEqual(all.filter((b) => b.seq > 25));
  });

  it('since beyond the last ball returns nothing and limit caps the page', async () => {
    const id = await createTestMatch();
    await stepN(runner(id), 12);
    expect(await ballsSince(pool, id, 12, 2000)).toEqual([]);
    expect(await ballsSince(pool, id, 999, 2000)).toEqual([]);
    expect((await ballsSince(pool, id, 0, 5)).map((b) => b.seq)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('match lifecycle', () => {
  it('a 2-over match plays two innings, completes, records the result and then refuses more balls', async () => {
    const id = await createTestMatch({ overs: 2 });
    const r = runner(id, 8);
    let guard = 0;
    while ((await r.stepOnce()) !== null && guard++ < 400);

    expect(r.isFinished()).toBe(true);
    const match = (await pool.query('select status from matches where id = $1', [id])).rows[0];
    expect(match.status).toBe('completed');
    const innings = (await pool.query('select number, status, result, target from innings where match_id = $1 order by number', [id])).rows;
    expect(innings).toHaveLength(2);
    expect(innings.every((i) => i.status === 'completed')).toBe(true);
    expect(innings[0].result).toBeNull();
    expect(innings[1].result).toMatch(/won by|tied/);
    expect(innings[1].target).toBeGreaterThan(0);
    const before = await lastSeq(id);
    expect(await r.stepOnce()).toBeNull();
    expect(await lastSeq(id)).toBe(before);
  });

  it('the demo never completes: it rolls into the next fixture with the innings number still counting up', async () => {
    const id = await createTestMatch({ overs: 1, isDemo: true });
    await stepN(runner(id, 5), 120);
    expect((await pool.query('select status from matches where id = $1', [id])).rows[0].status).toBe('live');
    const innings = (await pool.query('select number from innings where match_id = $1 order by number', [id])).rows.map((r) => r.number);
    expect(innings.length).toBeGreaterThan(6);
    expect(innings).toEqual(innings.map((_, i) => i + 1));
  });
});

describe('retention', () => {
  it('keeps the current innings and the three before it, and replay starts at the oldest kept ball', async () => {
    const id = await createTestMatch({ overs: 1, isDemo: true });
    await stepN(runner(id, 21), 120);
    const current = (await pool.query('select current_innings from matches where id = $1', [id])).rows[0].current_innings;
    expect(current).toBeGreaterThan(6);

    await pruneDemoMatches(pool);
    const kept = (await pool.query('select number from innings where match_id = $1 order by number', [id])).rows.map((r) => r.number);
    expect(kept).toEqual([current - 3, current - 2, current - 1, current]);

    const balls = await ballsSince(pool, id, 0, 2000);
    expect(Math.min(...balls.map((b) => b.innings))).toBe(current - 3);
    expect(balls.map((b) => b.seq)).toEqual([...balls.map((b) => b.seq)].sort((a, b) => a - b));
  });

  it('never touches non-demo matches', async () => {
    const id = await createTestMatch({ overs: 1 });
    await stepN(runner(id), 30);
    const before = (await pool.query('select count(*)::int as n from balls where match_id = $1', [id])).rows[0].n;
    await pruneDemoMatches(pool);
    expect((await pool.query('select count(*)::int as n from balls where match_id = $1', [id])).rows[0].n).toBe(before);
  });
});

describe('runner timing and control', () => {
  it('start() produces balls on its own and stop() really stops', async () => {
    const id = await createTestMatch();
    const r = runner(id);
    r.start();
    await sleep(600);
    r.stop();
    await r.shutdown();
    const n = await lastSeq(id);
    expect(n).toBeGreaterThanOrEqual(10);
    await sleep(120);
    expect(await lastSeq(id)).toBe(n);
  });

  it('a step called while the timer is running never makes two balls collide', async () => {
    const id = await createTestMatch();
    const r = runner(id);
    r.start();
    await Promise.all(Array.from({ length: 25 }, () => r.stepOnce()));
    r.stop();
    await r.shutdown();
    const { rows } = await pool.query('select seq from balls where match_id = $1 order by seq', [id]);
    expect(rows.map((x) => Number(x.seq))).toEqual(Array.from({ length: rows.length }, (_, i) => i + 1));
  });
});

describe('matches an admin started, across a restart (KB-20)', () => {
  const boot = async () => {
    const m = new SimulatorManager();
    await m.resume();
    return m;
  };
  const running = (m: SimulatorManager, id: string) => (m.status() as Record<string, { running: boolean }>)[id]?.running ?? false;
  const until = async (ok: () => Promise<boolean>) => {
    for (let i = 0; i < 100 && !(await ok()); i++) await sleep(20);
    expect(await ok()).toBe(true);
  };

  it('go on where they stopped, with no gap in the ball numbers', async () => {
    const id = await createTestMatch();
    const before = new SimulatorManager();
    await before.command(id, 'start');
    await until(async () => (await lastSeq(id)) >= 1);
    await before.stopAll(); // what SIGTERM does
    const stoppedAt = await lastSeq(id);

    const after = await boot();
    expect(running(after, id)).toBe(true);
    await until(async () => (await lastSeq(id)) > stoppedAt);
    await after.stopAll();
    const { rows } = await pool.query('select seq from balls where match_id = $1 order by seq', [id]);
    expect(rows.map((r) => Number(r.seq))).toEqual(rows.map((_, i) => i + 1));
  });

  it('go on at once, although the old server never let go of them (KB-46)', async () => {
    const id = await createTestMatch();
    const before = new SimulatorManager();
    await before.command(id, 'start');
    await until(async () => (await lastSeq(id)) >= 1);
    const after = new SimulatorManager();
    await after.resume({ takeOver: true });
    await until(async () => (after.status() as Record<string, { driving: boolean }>)[id]?.driving ?? false);
    await Promise.all([before.stopAll(), after.stopAll()]);
  });

  it('stay paused when the admin had stopped them, or only stepped them', async () => {
    const [stopped, stepped] = [await createTestMatch(), await createTestMatch()];
    const before = new SimulatorManager();
    await before.command(stopped, 'start');
    await before.command(stopped, 'stop');
    await before.command(stepped, 'step', 2);
    await before.stopAll();

    const after = await boot();
    expect([running(after, stopped), running(after, stepped)]).toEqual([false, false]);
    await after.stopAll();
  });

  it('are left alone once they are finished', async () => {
    const id = await createTestMatch({ overs: 1 });
    const before = new SimulatorManager();
    await before.command(id, 'start');
    await before.stopAll();
    await stepN(runner(id), 60);
    expect((await pool.query('select status from matches where id = $1', [id])).rows[0].status).toBe('completed');

    const after = await boot();
    expect(running(after, id)).toBe(false);
    await after.stopAll();
  });

  it('never brings back more than the 3 an admin may run', async () => {
    for (let i = 0; i < 4; i++) await pool.query('update matches set sim_running = true where id = $1', [await createTestMatch()]);
    const after = await boot();
    expect(Object.values(after.status()).filter((s) => s.running)).toHaveLength(3);
    await after.stopAll();
  });
});

describe('the next match, as soon as one ends (KB-47)', () => {
  const games = async () => (await pool.query(`select id, status from matches where id like 'final-2026%' order by id`)).rows.map((r) => `${r.id} ${r.status}`);
  const removeGames = () => pool.query(`delete from matches where id like 'final-2026%'`);
  const over = async (id: string) => (await pool.query('select status from matches where id = $1', [id])).rows[0].status === 'completed';
  beforeEach(async () => {
    await removeGames();
    await seedMatches(pool);
    await pool.query(`update matches set status = 'completed' where not is_demo`);
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await removeGames();
  });

  it('is there when the last ball is stored, and only once', async () => {
    const id = await createTestMatch({ overs: 1 });
    await stepN(runner(id), 60);
    expect(await over(id)).toBe(true);
    expect(await games()).toEqual(['final-2026 completed', 'final-2026-2 scheduled']);
  });

  it('is not added while another match is unfinished', async () => {
    const id = await createTestMatch({ overs: 1 });
    await createTestMatch();
    await stepN(runner(id), 60);
    expect(await over(id)).toBe(true);
    expect(await games()).toEqual(['final-2026 completed']);
  });

  it('is not needed for the match to end: if it cannot be added, the last ball still counts', async () => {
    const id = await createTestMatch({ overs: 1 });
    const query = pool.query.bind(pool) as (...a: unknown[]) => Promise<unknown>;
    vi.spyOn(pool, 'query').mockImplementation(((...a: unknown[]) =>
      String(a[0]).includes('insert into matches') ? Promise.reject(new Error('no database')) : query(...a)) as never);
    const r = runner(id);
    await stepN(r, 60);
    expect(r.isFinished()).toBe(true);
    expect(await over(id)).toBe(true);
    expect(await games()).toEqual(['final-2026 completed']);
  });
});
