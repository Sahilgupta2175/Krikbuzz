import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ballPool, pool } from '../../src/db/pool.js';
import { ballsSince, writeBall } from '../../src/modules/matches/balls.repo.js';
import { takeMatch } from '../../src/modules/matches/matches.repo.js';
import { hub } from '../../src/modules/realtime/hub.js';
import { newMatchState, nextDelivery } from '../../src/modules/simulator/engine.js';
import { MatchRunner } from '../../src/modules/simulator/runner.js';
import { cleanupTestMatches, createTestMatch, sleep } from '../helpers/matches.js';
import { cleanupTestUsers, createTestUser } from '../helpers/users.js';

// Two MatchRunners stand for two processes on one database, as during a Render deploy.
const runner = (id: string, leaseMs?: number) => new MatchRunner(id, { minMs: 5, maxMs: 10, seed: () => 4242, leaseMs });
const stepN = async (r: MatchRunner, n: number) => {
  for (let i = 0; i < n; i++) await r.stepOnce();
};
const count = async (id: string) => Number((await pool.query('select count(*) from balls where match_id = $1', [id])).rows[0].count);
const rows = async (id: string) =>
  (await pool.query('select * from balls where match_id = $1 order by seq', [id])).rows.map((r) =>
    [r.seq, r.innings, r.over_no, r.ball_in_over, r.runs_bat, r.extras, r.wicket, r.batter, r.bowler].join('|'),
  );
const published = (id: string) => {
  const seqs: number[] = [];
  const unsubscribe = hub.subscribe(id, (msg) => {
    if ((msg as { type: string }).type === 'ball') seqs.push((msg as { seq: number }).seq);
  });
  return { seqs, unsubscribe };
};

afterAll(async () => {
  await cleanupTestMatches();
  await cleanupTestUsers();
  await pool.end();
});
beforeAll(cleanupTestMatches);

describe('only one process drives a match', () => {
  it('a second runner adds nothing while the first holds the match', async () => {
    const id = await createTestMatch();
    const first = runner(id);
    const second = runner(id);
    for (let i = 0; i < 20; i++) {
      await first.stepOnce();
      expect(await second.stepOnce()).toBeNull();
    }
    expect(second.isFinished()).toBe(false);
    expect(await count(id)).toBe(20);
    const doubled = await pool.query(
      `select 1 from balls where match_id = $1 and legal group by innings, over_no, ball_in_over having count(*) > 1`,
      [id],
    );
    expect(doubled.rowCount).toBe(0);
  });

  it('the second runner passes the other balls on to its own fans', async () => {
    const id = await createTestMatch();
    const first = runner(id);
    const second = runner(id);
    await stepN(first, 2);
    await second.stepOnce(); // takes note of where the feed is
    await stepN(first, 3);
    const feed = published(id);
    await second.stepOnce();
    feed.unsubscribe();
    expect(feed.seqs).toEqual([3, 4, 5]);
  });

  it('takes over after a clean shutdown and continues exactly as one process would', async () => {
    const straight = await createTestMatch();
    await stepN(runner(straight), 30);

    const id = await createTestMatch();
    const first = runner(id);
    const second = runner(id);
    await stepN(first, 12);
    await second.stepOnce();
    await first.shutdown();
    await stepN(second, 18);

    expect(await rows(id)).toEqual(await rows(straight));
  });

  it('takes over when the driver dies without releasing the match', async () => {
    const id = await createTestMatch();
    await stepN(runner(id, 200), 3);
    const second = runner(id, 200);
    expect(await second.stepOnce()).toBeNull();
    await sleep(300);
    expect(await second.stepOnce()).not.toBeNull();
    expect(await count(id)).toBe(4);
  });

  it('a driver that lost the match cannot write over the new one', async () => {
    const id = await createTestMatch();
    const slow = runner(id, 100);
    await stepN(slow, 3);
    await sleep(150);
    await stepN(runner(id, 5_000), 3);
    expect(await slow.stepOnce()).toBeNull();
    expect(await count(id)).toBe(6);
  });
});

describe('a server that starts takes the match over from the one it replaces (KB-46)', () => {
  const timed = (id: string) => new MatchRunner(id, { minMs: 200, maxMs: 250, seed: () => 4242, leaseMs: 5_000 });
  const pauses = async (id: string) => {
    const { rows: balls } = await pool.query<{ created_at: Date }>('select created_at from balls where match_id = $1 order by seq', [id]);
    return balls.slice(1).map((b, i) => +b.created_at - +(balls[i] as { created_at: Date }).created_at);
  };

  it('without a pause, an extra ball or a changed match, even if the old one is killed later', async () => {
    const id = await createTestMatch();
    const [old, next] = [timed(id), timed(id)];
    old.start();
    await sleep(700);
    next.start({ takeOver: true });
    await sleep(900);
    expect([old.status().driving, next.status().driving]).toEqual([false, true]);
    old.stop(); // killed: it releases nothing
    await sleep(500);
    await next.shutdown();

    const played = await rows(id);
    const straight = await createTestMatch();
    await stepN(runner(straight), played.length);
    expect(played).toEqual(await rows(straight));
    const gaps = await pauses(id);
    expect(Math.max(...gaps)).toBeLessThan(1_000); // the lease is 5 s
    expect(Math.min(...gaps)).toBeGreaterThan(150); // and the first ball does not come early either
  });

  it('keeps the rhythm when the old one is storing a ball at that very moment', async () => {
    const id = await createTestMatch();
    const state = newMatchState({ seed: 1, innings: 1, matchNumber: 1, teams: [0, 1], oversPerInnings: 20, isDemo: false });
    const old = await pool.connect();
    try {
      await old.query('begin');
      await writeBall(old, id, nextDelivery(state), state, { owner: 'old', expectedSeq: 0, leaseMs: 5_000 });
      const taken = takeMatch(pool, id, 'new');
      await sleep(50); // it waits for the ball
      await old.query('commit');
      // and it gets the match as that ball left it, not as it was when it asked
      expect(await taken).toMatchObject({ last_ball_ms: 0, last_seq: '1', sim_state: expect.objectContaining({}) });
    } finally {
      old.release();
    }
  });

  // On the live link the first ball came late: the match and the connection for storing balls were only fetched then
  it('has everything it needs for the first ball before it takes the match', async () => {
    const id = await createTestMatch();
    await stepN(runner(id), 3);
    const write = vi.spyOn(ballPool, 'query');
    const other = vi.spyOn(pool, 'query');
    const next = timed(id);
    next.start({ takeOver: true });
    await sleep(350);
    next.stop();
    const writes = write.mock.calls.length;
    const loads = other.mock.calls.filter(([sql]) => /sim_owner/.test(String(sql)));
    vi.restoreAllMocks();
    const stored = (await count(id)) - 3;
    expect(stored).toBeGreaterThan(0);
    expect(writes).toBe(1 + stored); // the takeover opens the connection, then one statement a ball
    expect(loads).toEqual([]);
  });

  it('gives the match back if it is told to stop while it is taking it', async () => {
    const id = await createTestMatch();
    const old = await pool.connect();
    try {
      await old.query('begin');
      await old.query('select 1 from matches where id = $1 for update', [id]);
      const next = timed(id);
      next.start({ takeOver: true });
      await sleep(50); // it waits for the row
      const stopped = next.shutdown();
      await old.query('commit');
      await stopped;
    } finally {
      old.release();
    }
    expect((await pool.query('select sim_owner from matches where id = $1', [id])).rows).toEqual([{ sim_owner: null }]);
  });

  it('the old one passes the new balls on to the fans it still has', async () => {
    const id = await createTestMatch();
    const [old, next] = [runner(id, 5_000), runner(id, 5_000)];
    await stepN(old, 3);
    next.start({ takeOver: true });
    await sleep(100);
    next.stop(); // so that only the old one publishes from here on
    await sleep(50);
    expect(await old.stepOnce()).toBeNull(); // refused
    const feed = published(id);
    await old.stepOnce();
    feed.unsubscribe();
    const total = await count(id);
    expect(total).toBeGreaterThan(3);
    expect(feed.seqs).toEqual(Array.from({ length: total - 3 }, (_, i) => i + 4));
  });

  it('takes it back if the new one dies at once', async () => {
    const id = await createTestMatch();
    const [old, next] = [runner(id, 300), runner(id, 300)];
    old.start();
    await sleep(100);
    next.start({ takeOver: true });
    await sleep(100);
    next.stop(); // killed
    const n = await count(id);
    await sleep(700);
    await old.shutdown();
    expect(await count(id)).toBeGreaterThan(n);
  });
});

describe('a ball costs one database round trip', () => {
  // Production has the database on another continent: every extra statement adds about 170 ms
  it('stores, scores and reads back a ball in a single statement', async () => {
    const id = await createTestMatch({ overs: 2 });
    const r = runner(id);
    await r.stepOnce(); // loads the saved state once
    const write = vi.spyOn(ballPool, 'query');
    const other = vi.spyOn(pool, 'query');
    let wickets = 0;
    for (let i = 0; i < 20; i++) if ((await r.stepOnce())?.message.wicket) wickets++; // includes at least two over ends
    expect(write).toHaveBeenCalledTimes(20);
    // A wicket also looks up the fans who asked for an alert. The ball does not wait for that: see the next test
    expect(other.mock.calls.map(([sql]) => /from push_subscriptions/.test(String(sql)))).toEqual(Array(wickets).fill(true));
    vi.restoreAllMocks();
  });

  // Fans joining together queue replays on the pool; a ball must not stand in that queue
  it('stores balls, wickets too, while every other connection is busy', async () => {
    const id = await createTestMatch();
    const r = runner(id);
    await r.stepOnce();
    const busy = await Promise.all(Array.from({ length: pool.options.max }, () => pool.connect()));
    try {
      const untilWicket = async () => {
        for (let i = 0; i < 100; i++) if ((await r.stepOnce())?.message.wicket) return (await r.stepOnce()) !== null;
        return false;
      };
      expect(await Promise.race([untilWicket(), sleep(3_000).then(() => 'stuck')])).toBe(true);
    } finally {
      busy.forEach((c) => c.release());
    }
  });

  // At the end of an over every fan asks for the result at once. The standings must not queue behind them.
  it('scores an over and sends the standings while every other connection is busy', async () => {
    const id = await createTestMatch();
    const r = runner(id);
    await r.stepOnce();
    const user = await createTestUser();
    await pool.query(`insert into predictions (user_id, match_id, innings, over_no, bucket) values ($1, $2, 1, 1, '6-10')`, [user.id, id]);
    const boards: { over: number; leaderboard: { user_id: string }[] }[] = [];
    const unsubscribe = hub.subscribe(id, (msg) => void ((msg as { type: string }).type === 'leaderboard' && boards.push(msg as (typeof boards)[number])));
    const busy = await Promise.all(Array.from({ length: pool.options.max }, () => pool.connect()));
    try {
      const played = await Promise.race([stepN(r, 24).then(() => true), sleep(2_000).then(() => false)]);
      expect(played).toBe(true);
      expect(boards.map((b) => [b.over, b.leaderboard[0]?.user_id])).toEqual([[1, user.id]]);
    } finally {
      busy.forEach((c) => c.release());
      unsubscribe();
    }
  });

  it('publishes exactly what a later replay returns', async () => {
    const id = await createTestMatch();
    const messages: unknown[] = [];
    const unsubscribe = hub.subscribe(id, (msg) => messages.push(msg));
    await stepN(runner(id), 15);
    unsubscribe();
    expect(messages).toEqual(await ballsSince(pool, id, 0, 100));
  });
});
