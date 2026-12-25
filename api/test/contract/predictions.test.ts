import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';
import { MatchRunner } from '../../src/modules/simulator/runner.js';
import { cleanupTestMatches, createTestMatch } from '../helpers/matches.js';

const app = createApp();
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const PASSWORD = 'correct-horse-battery';

async function fan(name = 'Fan') {
  const email = `pc+${randomUUID()}@test.krikbuzz.live`;
  const res = await request(app).post('/api/auth/signup').send({ email, password: PASSWORD, name });
  return { token: res.body.token as string, id: res.body.user.id as string };
}
const predict = (id: string, token: string | null, body: unknown) => {
  const r = request(app).post(`/api/matches/${id}/predictions`);
  if (token) r.set(auth(token));
  return r.send(body as object);
};
async function playOver(id: string) {
  const r = new MatchRunner(id, { minMs: 5, maxMs: 10, seed: () => 31 });
  for (let i = 0; i < 40; i++) {
    const res = await r.stepOnce();
    if (res?.step.delivery.legal && res.step.delivery.ball_in_over === 6) return;
  }
}

beforeAll(cleanupTestMatches);
afterAll(async () => {
  await pool.query(`delete from users where email like 'pc+%@test.krikbuzz.live'`);
  await cleanupTestMatches();
  await pool.end();
});

describe('C7 POST /api/matches/:id/predictions', () => {
  it('401 without a token', async () => {
    const id = await createTestMatch({ overs: 3 });
    const res = await predict(id, null, { innings: 1, over: 1, bucket: '6-10' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('201 with { prediction } for the next over', async () => {
    const id = await createTestMatch({ overs: 3 });
    const { token } = await fan();
    const res = await predict(id, token, { innings: 1, over: 1, bucket: '6-10' });
    expect(res.status).toBe(201);
    expect(Object.keys(res.body)).toEqual(['prediction']);
    expect(res.body.prediction).toMatchObject({ match_id: id, innings: 1, over: 1, bucket: '6-10', status: 'open', points: null });
  });

  it.each(['0-5', '6-10', '11+'])('accepts the bucket %s', async (bucket) => {
    const id = await createTestMatch({ overs: 3 });
    const { token } = await fan();
    expect((await predict(id, token, { innings: 1, over: 0, bucket })).status).toBe(201);
  });

  it('409 PREDICTION_EXISTS for a second prediction of the same over', async () => {
    const id = await createTestMatch({ overs: 3 });
    const { token } = await fan();
    await predict(id, token, { innings: 1, over: 1, bucket: '0-5' });
    const again = await predict(id, token, { innings: 1, over: 1, bucket: '11+' });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('PREDICTION_EXISTS');
  });

  it('409 OVER_LOCKED once the first ball of the over is stored', async () => {
    const id = await createTestMatch({ overs: 3 });
    await new MatchRunner(id, { minMs: 5, maxMs: 10 }).stepOnce();
    const { token } = await fan();
    const res = await predict(id, token, { innings: 1, over: 0, bucket: '0-5' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('OVER_LOCKED');
    expect((await predict(id, token, { innings: 1, over: 1, bucket: '0-5' })).status).toBe(201);
  });

  it.each([
    ['a bucket outside the three', { innings: 1, over: 0, bucket: '5-9' }],
    ['a missing bucket', { innings: 1, over: 0 }],
    ['a negative over', { innings: 1, over: -1, bucket: '0-5' }],
    ['a fractional over', { innings: 1, over: 0.5, bucket: '0-5' }],
    ['an over as a string', { innings: 1, over: '1', bucket: '0-5' }],
    ['innings 0', { innings: 0, over: 0, bucket: '0-5' }],
    ['an over beyond the innings', { innings: 1, over: 3, bucket: '0-5' }],
    ['an innings too far ahead', { innings: 9, over: 0, bucket: '0-5' }],
  ])('400 VALIDATION_ERROR for %s', async (_label, body) => {
    const id = await createTestMatch({ overs: 3 });
    const { token } = await fan();
    const res = await predict(id, token, body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('404 for an unknown match', async () => {
    const { token } = await fan();
    expect((await predict('no-such-match', token, { innings: 1, over: 0, bucket: '0-5' })).status).toBe(404);
  });
});

describe('GET /api/matches/:id/predictions/me', () => {
  it('lists my predictions with the total, and nobody else\'s', async () => {
    const id = await createTestMatch({ overs: 3 });
    const [a, b] = [await fan('Asha'), await fan('Bala')];
    await predict(id, a.token, { innings: 1, over: 1, bucket: '0-5' });
    await predict(id, a.token, { innings: 1, over: 2, bucket: '6-10' });
    await predict(id, b.token, { innings: 1, over: 1, bucket: '11+' });
    const res = await request(app).get(`/api/matches/${id}/predictions/me`).set(auth(a.token));
    expect(res.status).toBe(200);
    expect(res.body.predictions.map((p: { over: number }) => p.over).sort()).toEqual([1, 2]);
    expect(res.body.total_points).toBe(0);
  });

  // Every fan who predicted an over asks for the result when it ends, and one statement to the database takes about 170 ms
  it('costs one database round trip, newest first', async () => {
    const id = await createTestMatch({ overs: 3 });
    const f = await fan();
    const stored = [];
    for (const over of [2, 0, 1]) stored.push((await predict(id, f.token, { innings: 1, over, bucket: '0-5' })).body.prediction);
    const queries = vi.spyOn(pool, 'query');
    const res = await request(app).get(`/api/matches/${id}/predictions/me`).set(auth(f.token));
    expect(queries).toHaveBeenCalledTimes(1);
    queries.mockRestore();
    expect(res.body).toEqual({ predictions: stored.reverse(), total_points: 0 });
  });

  it('is empty for a fan who has not predicted, and 404 for an unknown match', async () => {
    const id = await createTestMatch({ overs: 3 });
    const f = await fan();
    expect((await request(app).get(`/api/matches/${id}/predictions/me`).set(auth(f.token))).body).toEqual({ predictions: [], total_points: 0 });
    const unknown = await request(app).get('/api/matches/no-such-match/predictions/me').set(auth(f.token));
    expect([unknown.status, unknown.body.error.code]).toEqual([404, 'MATCH_NOT_FOUND']);
  });

  it('401 without a token', async () => {
    const id = await createTestMatch({ overs: 3 });
    expect((await request(app).get(`/api/matches/${id}/predictions/me`)).status).toBe(401);
  });
});

describe('C8 GET /api/matches/:id/leaderboard', () => {
  it('is public and empty before anything is scored', async () => {
    const id = await createTestMatch({ overs: 3 });
    const res = await request(app).get(`/api/matches/${id}/leaderboard`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ match_id: id, leaderboard: [] });
  });

  it('shows a fan with the right points after their over is scored, and "me" when logged in', async () => {
    const id = await createTestMatch({ overs: 3 });
    const f = await fan('Priya');
    await predict(id, f.token, { innings: 1, over: 0, bucket: '6-10' });
    await playOver(id);

    const actual = (await pool.query('select sum(runs_bat + extras)::int as runs from balls where match_id = $1 and over_no = 0', [id])).rows[0].runs as number;
    const expectedPoints = actual >= 6 && actual <= 10 ? 10 : actual <= 5 || actual >= 11 ? 3 : 0;

    const anon = await request(app).get(`/api/matches/${id}/leaderboard`);
    expect(anon.status).toBe(200);
    expect(anon.body.leaderboard).toEqual([{ rank: 1, user_id: f.id, name: 'Priya', points: expectedPoints, predictions: 1, exact: expectedPoints === 10 ? 1 : 0 }]);
    expect(anon.body.me).toBeUndefined();

    const me = await request(app).get(`/api/matches/${id}/leaderboard`).set(auth(f.token));
    expect(me.body.me).toEqual({ rank: 1, points: expectedPoints });

    const mine = await request(app).get(`/api/matches/${id}/predictions/me`).set(auth(f.token));
    expect(mine.body.predictions[0]).toMatchObject({ status: 'scored', points: expectedPoints, actual_runs: actual });
    expect(mine.body.total_points).toBe(expectedPoints);
  });

  it('honours limit and rejects a bad one', async () => {
    const id = await createTestMatch({ overs: 3 });
    expect((await request(app).get(`/api/matches/${id}/leaderboard?limit=5`)).status).toBe(200);
    expect((await request(app).get(`/api/matches/${id}/leaderboard?limit=0`)).status).toBe(400);
    expect((await request(app).get(`/api/matches/${id}/leaderboard?limit=51`)).status).toBe(400);
  });

  it('404 for an unknown match', async () => {
    const res = await request(app).get('/api/matches/no-such-match/leaderboard');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('MATCH_NOT_FOUND');
  });
});
