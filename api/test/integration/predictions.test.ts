import pg, { type PoolClient } from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { pool } from '../../src/db/pool.js';
import { AppError } from '../../src/lib/errors.js';
import { writeBall } from '../../src/modules/matches/balls.repo.js';
import { adjacentBuckets, bucketFor, BUCKETS, pointsFor, SCORING, type Bucket } from '../../src/modules/predictions/buckets.js';
import { leaderboard, rankOf } from '../../src/modules/predictions/predictions.repo.js';
import { createPrediction } from '../../src/modules/predictions/predictions.service.js';
import { hub } from '../../src/modules/realtime/hub.js';
import { nextDelivery } from '../../src/modules/simulator/engine.js';
import { MatchRunner } from '../../src/modules/simulator/runner.js';
import { cleanupTestMatches, createTestMatch, sleep } from '../helpers/matches.js';
import { cleanupTestUsers, createTestUser } from '../helpers/users.js';

const runner = (id: string, seed = 4242) => new MatchRunner(id, { minMs: 5, maxMs: 10, seed: () => seed });
const predict = (u: Awaited<ReturnType<typeof createTestUser>>, id: string, over: number, bucket: Bucket, innings = 1) =>
  createPrediction(u, id, { innings, over, bucket });
const errorOf = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e as AppError);

// Bowls until the over that is in progress has its 6th legal ball
async function playOver(r: MatchRunner) {
  for (let i = 0; i < 30; i++) {
    const res = await r.stepOnce();
    if (res && res.step.delivery.legal && res.step.delivery.ball_in_over === 6) return res;
    if (!res) throw new Error('match ended before the over completed');
  }
  throw new Error('no 6th legal ball in 30 deliveries');
}

beforeAll(async () => {
  await cleanupTestMatches();
  await cleanupTestUsers();
});
afterAll(async () => {
  await cleanupTestMatches();
  await cleanupTestUsers();
  await pool.end();
});

// The scoring is settle_over() in the database; a stored ball runs it inside record_ball()
async function settleOver(c: PoolClient, matchId: string, innings: number, over: number, inningsEnded: boolean) {
  const { rows } = await c.query<{ o_actual_runs: number; o_scored: number }>('select * from settle_over($1, $2, $3, $4, $5)', [
    matchId, innings, over, inningsEnded, JSON.stringify(SCORING),
  ]);
  return { actualRuns: rows[0]?.o_actual_runs, scored: rows[0]?.o_scored };
}

describe('creating a prediction (M4)', () => {
  it('stores an open prediction and returns it in the documented shape', async () => {
    const id = await createTestMatch({ overs: 3 });
    const u = await createTestUser();
    const p = await predict(u, id, 2, '6-10');
    expect(Object.keys(p).sort()).toEqual(['actual_runs', 'bucket', 'created_at', 'id', 'innings', 'match_id', 'over', 'points', 'status']);
    expect(p).toMatchObject({ match_id: id, innings: 1, over: 2, bucket: '6-10', status: 'open', points: null, actual_runs: null });
  });

  it('a second prediction for the same over fails with PREDICTION_EXISTS and leaves one row', async () => {
    const id = await createTestMatch({ overs: 3 });
    const u = await createTestUser();
    await predict(u, id, 1, '0-5');
    const err = await errorOf(predict(u, id, 1, '11+'));
    expect(err).toMatchObject({ status: 409, code: 'PREDICTION_EXISTS' });
    const { rows } = await pool.query('select bucket from predictions where user_id = $1 and match_id = $2', [u.id, id]);
    expect(rows).toEqual([{ bucket: '0-5' }]); // the first choice stands
  });

  it('different fans and different overs are independent', async () => {
    const id = await createTestMatch({ overs: 3 });
    const [a, b] = [await createTestUser(), await createTestUser()];
    await predict(a, id, 0, '0-5');
    await predict(b, id, 0, '0-5');
    await predict(a, id, 1, '0-5');
    const { rows } = await pool.query('select count(*)::int as n from predictions where match_id = $1', [id]);
    expect(rows[0].n).toBe(3);
  });

  it('20 identical simultaneous predictions: exactly one wins, the rest are PREDICTION_EXISTS', async () => {
    const id = await createTestMatch({ overs: 3 });
    const u = await createTestUser();
    const results = await Promise.all(Array.from({ length: 20 }, () => errorOf(predict(u, id, 1, '6-10'))));
    expect(results.filter((e) => e === null)).toHaveLength(1);
    expect(results.filter((e) => e?.code === 'PREDICTION_EXISTS')).toHaveLength(19);
    expect((await pool.query('select count(*)::int as n from predictions where user_id = $1', [u.id])).rows[0].n).toBe(1);
  });

  it('rejects an over outside the innings, an innings too far ahead, and a finished match', async () => {
    const id = await createTestMatch({ overs: 3 });
    const u = await createTestUser();
    expect(await errorOf(predict(u, id, 3, '0-5'))).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    expect(await errorOf(predict(u, id, 0, '0-5', 3))).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });

    const done = await createTestMatch({ overs: 1 });
    const r = runner(done);
    for (let i = 0; i < 60; i++) await r.stepOnce();
    expect(await errorOf(predict(u, done, 0, '0-5'))).toMatchObject({ status: 409, code: 'MATCH_COMPLETED' });
  });

  it('a match that ends has two innings: a third is refused, while the endless demo goes on', async () => {
    const [ends, endless] = [await createTestMatch({ overs: 1 }), await createTestMatch({ overs: 1, isDemo: true })];
    for (const id of [ends, endless]) {
      const r = runner(id);
      for (;;) {
        const { rows } = await pool.query<{ n: number }>('select current_innings as n from matches where id = $1', [id]);
        if ((rows[0] as { n: number }).n === 2) break;
        await r.stepOnce();
      }
      await r.shutdown();
    }
    const u = await createTestUser();
    expect(await errorOf(predict(u, ends, 0, '6-10', 3))).toMatchObject({ status: 400, details: [{ field: 'innings', message: 'That innings is not open for predictions' }] });
    expect((await predict(u, endless, 0, '6-10', 3)).status).toBe('open');
  });

  it('404 for an unknown match', async () => {
    const u = await createTestUser();
    expect(await errorOf(predict(u, 't-nonexist', 0, '0-5'))).toMatchObject({ status: 404, code: 'MATCH_NOT_FOUND' });
  });

  it('401 when the account behind a valid token is gone', async () => {
    const id = await createTestMatch({ overs: 3 });
    const u = await createTestUser();
    await pool.query('delete from users where id = $1', [u.id]);
    expect(await errorOf(predict(u, id, 1, '0-5'))).toMatchObject({ status: 401, code: 'UNAUTHENTICATED', message: 'Your session is no longer valid' });
  });

  it('says which field is wrong, and which over is locked or taken', async () => {
    const id = await createTestMatch({ overs: 3 });
    const u = await createTestUser();
    expect(await errorOf(predict(u, id, 7, '0-5'))).toMatchObject({ details: [{ field: 'over', message: 'Use an over from 0 to 2' }] });
    expect(await errorOf(predict(u, id, 0, '0-5', 9))).toMatchObject({ details: [{ field: 'innings', message: 'That innings is not open for predictions' }] });
    await predict(u, id, 2, '0-5');
    expect(await errorOf(predict(u, id, 2, '0-5'))).toMatchObject({ message: 'You already predicted over 3' });
    await runner(id).stepOnce();
    expect(await errorOf(predict(u, id, 0, '0-5'))).toMatchObject({ message: 'Over 1 has already started. Predict a later over.' });
  });

  // Every statement is a round trip of about 170 ms in production, and the match row stays locked between them,
  // so 50 fans predicting together once held the next ball back for 14.9 s (KB-09)
  it('costs one database statement, whatever the outcome', async () => {
    const id = await createTestMatch({ overs: 3 });
    const u = await createTestUser();
    const statements = vi.spyOn(pg.Client.prototype, 'query');
    try {
      await predict(u, id, 1, '0-5');
      expect(statements).toHaveBeenCalledTimes(1);
      await errorOf(predict(u, id, 1, '0-5'));
      expect(statements).toHaveBeenCalledTimes(2);
    } finally {
      statements.mockRestore();
    }
  });
});

describe('locking: closed when the first ball of the over is stored', () => {
  it('refuses the over in progress and every earlier over, but not later ones', async () => {
    const id = await createTestMatch({ overs: 3 });
    const r = runner(id);
    await playOver(r); // over 0 done
    await r.stepOnce(); // first ball of over 1
    const u = await createTestUser();
    expect(await errorOf(predict(u, id, 0, '0-5'))).toMatchObject({ status: 409, code: 'OVER_LOCKED' });
    expect(await errorOf(predict(u, id, 1, '0-5'))).toMatchObject({ status: 409, code: 'OVER_LOCKED' });
    await expect(predict(u, id, 2, '0-5')).resolves.toMatchObject({ over: 2 });
  });

  it('refuses an innings that has already finished and opens the next one', async () => {
    const id = await createTestMatch({ overs: 1 });
    const r = runner(id);
    for (let i = 0; i < 40; i++) {
      const res = await r.stepOnce();
      if (res?.step.inningsEnded) break;
    }
    const u = await createTestUser();
    expect(await errorOf(predict(u, id, 0, '0-5', 1))).toMatchObject({ status: 409, code: 'OVER_LOCKED' });
    await expect(predict(u, id, 0, '0-5', 2)).resolves.toMatchObject({ innings: 2 });
  });

  it('THE RACE (deterministic): a prediction waits for a ball that is mid-write, then is refused', async () => {
    const id = await createTestMatch({ overs: 3 });
    const r = runner(id);
    await playOver(r); // over 1 has not started
    const u = await createTestUser();

    // Play the part of recordDelivery: store the next ball, but do not commit yet
    await r.shutdown(); // hand the match over
    const match = (await pool.query('select last_seq, sim_state from matches where id = $1', [id])).rows[0];
    const c = await pool.connect();
    await c.query('begin');
    await writeBall(c, id, nextDelivery(match.sim_state), match.sim_state, { owner: 'race-test', expectedSeq: Number(match.last_seq), leaseMs: 1000 });

    let settled = false;
    const pending = errorOf(predict(u, id, 1, '0-5')).finally(() => (settled = true));
    await sleep(250);
    expect(settled).toBe(false); // it is waiting behind the ball, not racing past it

    await c.query('commit');
    c.release();

    expect(await pending).toMatchObject({ status: 409, code: 'OVER_LOCKED' }); // it saw the committed ball
    expect((await pool.query('select count(*)::int as n from predictions where user_id = $1', [u.id])).rows[0].n).toBe(0);
  });

  it('THE RACE (timed): 40 fans predicting around the first ball; nobody gets in after it was stored', async () => {
    const id = await createTestMatch({ overs: 3 });
    const r = runner(id);
    await playOver(r);
    const users = await Promise.all(Array.from({ length: 40 }, () => createTestUser()));

    const t0 = Date.now();
    let ballDoneAt = Infinity;
    const ball = sleep(15).then(() => r.stepOnce()).then(() => (ballDoneAt = Date.now()));
    const attempts = users.map(async (u, i) => {
      await sleep(i); // spread over about 40 ms, straddling the ball
      const startedAt = Date.now();
      const err = await errorOf(predict(u, id, 1, '6-10'));
      return { startedAt, err };
    });
    const results = await Promise.all(attempts);
    await ball;

    for (const { startedAt, err } of results) {
      if (err) expect(err.code).toBe('OVER_LOCKED'); // the only acceptable failure
      if (startedAt >= ballDoneAt) expect(err?.code).toBe('OVER_LOCKED'); // started after the ball was stored: must be refused
    }
    const stored = (await pool.query('select count(*)::int as n from predictions where match_id = $1', [id])).rows[0].n;
    expect(stored).toBe(results.filter((x) => x.err === null).length);
    expect(Date.now() - t0).toBeLessThan(5000);
  });
});

describe('scoring when the 6th legal ball lands', () => {
  it('scores every prediction for that over by the 10 / 3 / 0 rule and leaves other overs open', async () => {
    const id = await createTestMatch({ overs: 3 });
    const r = runner(id, 77);
    const fans = await Promise.all(BUCKETS.map((b) => createTestUser(`Fan ${b}`)));
    for (const [i, f] of fans.entries()) await predict(f, id, 0, BUCKETS[i] as Bucket);
    const later = await createTestUser();
    await predict(later, id, 1, '0-5');

    await playOver(r);
    const actual = (await pool.query<{ runs: number }>(
      'select sum(runs_bat + extras)::int as runs from balls where match_id = $1 and over_no = 0', [id])).rows[0]?.runs as number;

    const { rows } = await pool.query('select user_id, bucket, points, status, actual_runs from predictions where match_id = $1 and over_no = 0', [id]);
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      expect(row.status).toBe('scored');
      expect(row.actual_runs).toBe(actual);
      expect(row.points).toBe(pointsFor(row.bucket, bucketFor(actual)));
    }
    expect(rows.reduce((n, x) => n + x.points, 0)).toBe(13); // 10 + 3 + 0 in some order for a middle bucket, or 10 + 3 + 0 at the ends
    const open = await pool.query(`select status, points from predictions where user_id = $1`, [later.id]);
    expect(open.rows).toEqual([{ status: 'open', points: null }]);
  });

  it('counts wides and no-balls toward the over total', async () => {
    const id = await createTestMatch({ overs: 20 });
    const r = runner(id, 5);
    const u = await createTestUser();
    await predict(u, id, 0, '0-5');
    for (let i = 0; i < 60; i++) await r.stepOnce(); // plenty of overs
    const over0 = (await pool.query(`select coalesce(sum(runs_bat + extras), 0)::int as runs, bool_or(not legal) as has_extra from balls where match_id = $1 and over_no = 0 and innings = 1`, [id])).rows[0];
    const row = (await pool.query('select actual_runs from predictions where user_id = $1', [u.id])).rows[0];
    expect(row.actual_runs).toBe(over0.runs); // every run of the over, extras included
  });

  it('settling twice changes nothing', async () => {
    const id = await createTestMatch({ overs: 3 });
    const u = await createTestUser();
    await predict(u, id, 0, '0-5');
    const r = runner(id);
    await playOver(r);
    const before = (await pool.query('select points, scored_at from predictions where user_id = $1', [u.id])).rows[0];
    const c = await pool.connect();
    const again = await settleOver(c, id, 1, 0, false);
    c.release();
    expect(again.scored).toBe(0);
    expect((await pool.query('select points, scored_at from predictions where user_id = $1', [u.id])).rows[0]).toEqual(before);
  });

  it('an innings that ends early scores its last over and voids overs that will never be bowled', async () => {
    const id = await createTestMatch({ overs: 3 });
    const [a, b, c2] = await Promise.all([createTestUser(), createTestUser(), createTestUser()]);
    await predict(a, id, 0, '0-5');
    await predict(b, id, 1, '0-5');
    await predict(c2, id, 2, '11+');
    const c = await pool.connect();
    const settled = await settleOver(c, id, 1, 0, true); // all out during over 0 with no runs recorded
    c.release();
    expect(settled).toEqual({ actualRuns: 0, scored: 1 });
    const rows = (await pool.query('select user_id, status, points from predictions where match_id = $1', [id])).rows;
    const by = (u: { id: string }) => rows.find((x) => x.user_id === u.id);
    expect(by(a)).toMatchObject({ status: 'scored', points: 10 });
    expect(by(b)).toMatchObject({ status: 'void', points: null });
    expect(by(c2)).toMatchObject({ status: 'void', points: null });
  });

  it('a real innings end voids what is left and scores what was bowled', async () => {
    const id = await createTestMatch({ overs: 1 });
    const u = await createTestUser();
    await predict(u, id, 0, '0-5');
    const r = runner(id);
    for (let i = 0; i < 40; i++) {
      const res = await r.stepOnce();
      if (res?.step.inningsEnded) break;
    }
    expect((await pool.query('select status from predictions where user_id = $1', [u.id])).rows[0].status).toBe('scored');
  });
});

describe('leaderboard', () => {
  async function scoredFans(id: string, rows: [string, Bucket[]][]) {
    // each fan gets one prediction per over; actual outcomes are forced by writing scored rows directly
    const out: Record<string, string> = {};
    for (const [name, points] of rows) {
      const u = await createTestUser(name);
      out[name] = u.id;
      for (const [over, b] of points.entries()) {
        await pool.query(
          `insert into predictions (user_id, match_id, innings, over_no, bucket, actual_runs, points, status, scored_at)
           values ($1, $2, 1, $3, '0-5', 3, $4, 'scored', now())`,
          [u.id, id, over, b === '0-5' ? 10 : b === '6-10' ? 3 : 0],
        );
      }
    }
    return out;
  }

  it('ranks by points then exact predictions, with ties sharing a rank', async () => {
    const id = await createTestMatch();
    // Asha: 10+10 = 20 (2 exact). Bala: 10+3+3+3+... see below. Both Cara and Dev have 13.
    await scoredFans(id, [
      ['Asha', ['0-5', '0-5']],            // 20 points, 2 exact
      ['Bala', ['0-5', '6-10', '6-10']],   // 16 points, 1 exact
      ['Cara', ['0-5', '6-10']],           // 13 points, 1 exact
      ['Dev', ['0-5', '6-10']],            // 13 points, 1 exact (ties with Cara)
      ['Esha', ['11+']],                   // 0 points
    ]);
    const board = await leaderboard(pool, id, 20);
    expect(board.map((r) => [r.name, r.rank, r.points, r.exact])).toEqual([
      ['Asha', 1, 20, 2], ['Bala', 2, 16, 1], ['Cara', 3, 13, 1], ['Dev', 3, 13, 1], ['Esha', 4, 0, 0],
    ]);
  });

  it('counts only scored predictions and respects the limit', async () => {
    const id = await createTestMatch();
    await scoredFans(id, [['Asha', ['0-5']], ['Bala', ['0-5']], ['Cara', ['0-5']]]);
    const open = await createTestUser('Open only');
    await predict(open, id, 5, '0-5');
    expect((await leaderboard(pool, id, 20)).map((r) => r.name)).not.toContain('Open only');
    expect(await leaderboard(pool, id, 2)).toHaveLength(2);
  });

  it('finds a fan outside the top list', async () => {
    const id = await createTestMatch();
    const ids = await scoredFans(id, [['A', ['0-5', '0-5']], ['B', ['0-5']], ['C', ['6-10']]]);
    expect(await rankOf(pool, id, ids.C as string)).toEqual({ rank: 3, points: 3 });
    expect(await rankOf(pool, id, '00000000-0000-0000-0000-000000000000')).toBeNull();
  });

  it('is empty for a match without scored predictions', async () => {
    expect(await leaderboard(pool, await createTestMatch(), 20)).toEqual([]);
  });
});

describe('live push of the standings', () => {
  it('publishes the top 10 right after the ball that completes an over, and only then', async () => {
    const id = await createTestMatch({ overs: 3 });
    const r = runner(id, 9);
    const fans = await Promise.all([createTestUser('Asha'), createTestUser('Bala')]);
    await predict(fans[0] as never, id, 0, '6-10');
    await predict(fans[1] as never, id, 0, '0-5');

    const seen: { type: string; seq?: number; over?: number; leaderboard?: { name: string }[] }[] = [];
    const off = hub.subscribe(id, (m) => seen.push(m as (typeof seen)[number]));
    await playOver(r);
    off();

    const types = seen.map((m) => m.type);
    expect(types.filter((t) => t === 'leaderboard')).toHaveLength(1); // only the over that had predictions
    expect(types.at(-1)).toBe('leaderboard'); // after the 6th ball, never before it
    expect(types.slice(0, -1).every((t) => t === 'ball')).toBe(true);
    const push = seen.at(-1);
    expect(push).toMatchObject({ over: 0, leaderboard: expect.any(Array) });
    expect(push?.leaderboard?.map((x) => x.name).sort()).toEqual(['Asha', 'Bala']);
  });

  it('does not push when nobody predicted the over', async () => {
    const id = await createTestMatch({ overs: 3 });
    const seen: string[] = [];
    const off = hub.subscribe(id, (m) => seen.push((m as { type: string }).type));
    await playOver(runner(id));
    off();
    expect(seen).not.toContain('leaderboard');
  });
});

describe('uniqueness and bucket rules live in the database too', () => {
  it('the database itself refuses a duplicate and an invalid bucket', async () => {
    const id = await createTestMatch();
    const u = await createTestUser();
    const ins = (bucket: string) =>
      pool.query(`insert into predictions (user_id, match_id, innings, over_no, bucket) values ($1, $2, 1, 0, $3)`, [u.id, id, bucket]);
    await ins('0-5');
    await expect(ins('0-5')).rejects.toMatchObject({ code: '23505' });
    await expect(ins('5-9')).rejects.toMatchObject({ code: '23514' });
    expect(adjacentBuckets('6-10')).toHaveLength(2); // keeps the import honest
  });
});
