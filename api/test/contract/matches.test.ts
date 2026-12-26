import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { pool } from '../../src/db/pool.js';
import { seed, seedMatches, SEED_ADMIN_EMAIL, SEED_FAN_EMAIL } from '../../src/db/seed.js';
import { hub } from '../../src/modules/realtime/hub.js';
import { simulator } from '../../src/modules/simulator/manager.js';
import { MatchRunner } from '../../src/modules/simulator/runner.js';
import { cleanupTestMatches, createTestMatch } from '../helpers/matches.js';

const app = createApp();
let adminToken = '';
let fanToken = '';
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const simulate = (id: string, token: string | null, body?: unknown) => {
  const r = request(app).post(`/api/matches/${id}/simulate`);
  if (token) r.set(auth(token));
  return body === undefined ? r : r.send(body as object);
};

// Test setup steps balls directly. The admin API is rate limited (30/min) and is only used where it is the thing under test.
async function stepBalls(id: string, n: number) {
  const runner = new MatchRunner(id, { minMs: 5, maxMs: 10 });
  for (let i = 0; i < n; i++) await runner.stepOnce();
}

const BALL_KEYS = [
  'ball_in_over', 'batter', 'bowler', 'commentary', 'commentary_source', 'created_at', 'dismissal', 'extra_type', 'extras',
  'innings', 'legal', 'match_id', 'non_striker', 'over', 'runs_bat', 'score', 'seq', 'type', 'wicket',
];
const SCORE_KEYS = ['innings', 'legal_balls', 'overs', 'required_run_rate', 'run_rate', 'runs', 'target', 'wickets'];

beforeAll(async () => {
  await seed(pool, { adminPassword: env.SEED_ADMIN_PASSWORD, fanPassword: env.SEED_FAN_PASSWORD, cost: env.BCRYPT_COST });
  await seedMatches(pool);
  const login = async (email: string, password: string) =>
    (await request(app).post('/api/auth/login').send({ email, password })).body.token as string;
  adminToken = await login(SEED_ADMIN_EMAIL, env.SEED_ADMIN_PASSWORD);
  fanToken = await login(SEED_FAN_EMAIL, env.SEED_FAN_PASSWORD);
});
afterAll(async () => {
  await simulator.stopAll();
  await cleanupTestMatches();
  await pool.end();
});

describe('C4 GET /api/matches', () => {
  it('returns { matches } with the always-live demo first', async () => {
    const res = await request(app).get('/api/matches');
    expect(res.status).toBe(200);
    const demo = res.body.matches.find((m: { id: string }) => m.id === 'demo');
    expect(demo).toMatchObject({ id: 'demo', status: 'live', is_demo: true, format: 'T20', overs_per_innings: 20 });
    expect(res.body.matches[0].id).toBe('demo');
  });

  it('lists every match with the documented fields', async () => {
    const id = await createTestMatch();
    await stepBalls(id, 7);
    const res = await request(app).get('/api/matches');
    const m = res.body.matches.find((x: { id: string }) => x.id === id);
    expect(Object.keys(m).sort()).toEqual(
      ['current_innings', 'format', 'id', 'is_demo', 'last_seq', 'overs_per_innings', 'score', 'status', 'team_a', 'team_b', 'title'],
    );
    expect(Object.keys(m.score).sort()).toEqual([...SCORE_KEYS, 'batting_team'].sort());
    expect(m.last_seq).toBe(7);
    expect(m.status).toBe('live');
  });

  it('a match with no balls yet has score null', async () => {
    const id = await createTestMatch();
    const m = (await request(app).get('/api/matches')).body.matches.find((x: { id: string }) => x.id === id);
    expect(m.score).toBeNull();
    expect(m.last_seq).toBe(0);
  });

  it('is public (no token needed)', async () => {
    expect((await request(app).get('/api/matches')).status).toBe(200);
  });
});

describe('GET /api/matches/:id', () => {
  it('returns the match with its innings', async () => {
    const id = await createTestMatch({ overs: 2 });
    await stepBalls(id, 12);
    const res = await request(app).get(`/api/matches/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.match.id).toBe(id);
    expect(res.body.match.innings.length).toBeGreaterThanOrEqual(1);
    expect(res.body.match.innings[0]).toMatchObject({ number: 1, status: expect.any(String) });
  });

  it.each(['no-such-match', 'UPPER', 'a', 'bad_id!'])('returns 404 MATCH_NOT_FOUND for %j', async (id) => {
    const res = await request(app).get(`/api/matches/${encodeURIComponent(id)}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('MATCH_NOT_FOUND');
  });
});

describe('C5 GET /api/matches/:id/balls?since=', () => {
  it('returns every ball after since, ascending, with the documented shape', async () => {
    const id = await createTestMatch();
    await stepBalls(id, 30);

    const res = await request(app).get(`/api/matches/${id}/balls?since=10`);
    expect(res.status).toBe(200);
    expect(Object.keys(res.body)).toEqual(['balls']);
    expect(res.body.balls.map((b: { seq: number }) => b.seq)).toEqual(Array.from({ length: 20 }, (_, i) => i + 11));

    const ball = res.body.balls[0];
    expect(Object.keys(ball).sort()).toEqual(BALL_KEYS);
    expect(Object.keys(ball.score).sort()).toEqual(SCORE_KEYS);
    expect(ball.type).toBe('ball');
    expect(ball.match_id).toBe(id);
    expect(Number.isInteger(ball.seq)).toBe(true);
    expect(ball.created_at).toBe(new Date(ball.created_at).toISOString());
  });

  it('treats a missing since as 0 and returns everything', async () => {
    const id = await createTestMatch();
    await stepBalls(id, 9);
    expect((await request(app).get(`/api/matches/${id}/balls`)).body.balls).toHaveLength(9);
    expect((await request(app).get(`/api/matches/${id}/balls?since=0`)).body.balls).toHaveLength(9);
  });

  it('returns an empty list when since is at or past the last ball', async () => {
    const id = await createTestMatch();
    await stepBalls(id, 5);
    expect((await request(app).get(`/api/matches/${id}/balls?since=5`)).body).toEqual({ balls: [] });
    expect((await request(app).get(`/api/matches/${id}/balls?since=500`)).body).toEqual({ balls: [] });
  });

  it('honours limit', async () => {
    const id = await createTestMatch();
    await stepBalls(id, 12);
    const res = await request(app).get(`/api/matches/${id}/balls?limit=4`);
    expect(res.body.balls.map((b: { seq: number }) => b.seq)).toEqual([1, 2, 3, 4]);
    expect((await request(app).get(`/api/matches/${id}/balls?limit=0`)).status).toBe(400);
    expect((await request(app).get(`/api/matches/${id}/balls?limit=2001`)).status).toBe(400);
  });

  it.each(['-1', 'abc', '1.5', '', '1e3', '0x10'])('returns 400 BAD_SINCE for since=%j', async (since) => {
    const res = await request(app).get(`/api/matches/demo/balls?since=${encodeURIComponent(since)}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_SINCE');
  });

  it('returns 404 for an unknown match', async () => {
    const res = await request(app).get('/api/matches/nope-nope/balls?since=0');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('MATCH_NOT_FOUND');
  });

  it('is identical to what the live feed publishes (one serializer for REST and WebSocket)', async () => {
    const id = await createTestMatch();
    const published: unknown[] = [];
    const off = hub.subscribe(id, (m) => published.push(m));
    await stepBalls(id, 14);
    off();
    const rest = (await request(app).get(`/api/matches/${id}/balls?since=0`)).body.balls;
    expect(published).toHaveLength(14);
    expect(rest).toEqual(published);
  });

  it('the scorecard is correct to the ball: legal balls, extras and wickets add up', async () => {
    const id = await createTestMatch();
    await stepBalls(id, 12);
    const balls = (await request(app).get(`/api/matches/${id}/balls`)).body.balls as {
      legal: boolean; runs_bat: number; extras: number; wicket: boolean; innings: number; score: { runs: number; wickets: number; legal_balls: number; overs: string };
    }[];
    let runs = 0, wickets = 0, legal = 0;
    for (const b of balls) {
      runs += b.runs_bat + b.extras; wickets += b.wicket ? 1 : 0; legal += b.legal ? 1 : 0;
      expect(b.score).toMatchObject({ runs, wickets, legal_balls: legal, overs: `${Math.floor(legal / 6)}.${legal % 6}` });
    }
  });
});

describe('C11 POST /api/matches/:id/simulate (admin only)', () => {
  it('401 without a token and 403 for a fan', async () => {
    const id = await createTestMatch();
    const none = await simulate(id, null, { action: 'step' });
    expect(none.status).toBe(401);
    const fan = await simulate(id, fanToken, { action: 'step' });
    expect(fan.status).toBe(403);
    expect(fan.body.error.code).toBe('FORBIDDEN');
    expect((await request(app).get(`/api/matches/${id}/balls`)).body.balls).toHaveLength(0); // and nothing happened
  });

  it('an admin can step balls: seq increments and the response says how many were added', async () => {
    const id = await createTestMatch();
    const res = await simulate(id, adminToken, { action: 'step', balls: 6 });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ match_id: id, status: 'paused', last_seq: 6, balls_added: 6 });
    const again = await simulate(id, adminToken, { action: 'step', balls: 2 });
    expect(again.body).toMatchObject({ last_seq: 8, balls_added: 2 });
  });

  it('an empty body steps one ball', async () => {
    const id = await createTestMatch();
    const res = await simulate(id, adminToken);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ last_seq: 1, balls_added: 1 });
  });

  it('start makes the match run on its own and stop pauses it', async () => {
    const id = await createTestMatch();
    const started = await simulate(id, adminToken, { action: 'start' });
    expect(started.body.status).toBe('running');
    expect((await simulate(id, adminToken, { action: 'start' })).body.status).toBe('running'); // idempotent
    const stopped = await simulate(id, adminToken, { action: 'stop' });
    expect(stopped.body.status).toBe('paused');
    await simulator.stopAll();
  });

  it('refuses to stop the demo: it is always live', async () => {
    const res = await simulate('demo', adminToken, { action: 'stop' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DEMO_ALWAYS_LIVE');
  });

  it('404 for an unknown match', async () => {
    const res = await simulate('no-such-match', adminToken, { action: 'step' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('MATCH_NOT_FOUND');
  });

  it.each([
    ['unknown action', { action: 'explode' }],
    ['zero balls', { action: 'step', balls: 0 }],
    ['more than 12 balls', { action: 'step', balls: 13 }],
    ['non-integer balls', { action: 'step', balls: 1.5 }],
    ['balls as a string', { action: 'step', balls: '3' }],
  ])('400 VALIDATION_ERROR for %s', async (_label, body) => {
    const id = await createTestMatch();
    const res = await simulate(id, adminToken, body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('a finished match answers 409 MATCH_COMPLETED and records no more balls', async () => {
    const id = await createTestMatch({ overs: 1 });
    await stepBalls(id, 60); // a 1-over match is over long before this; the runner stops itself
    const listed = () => request(app).get('/api/matches').then((r) => r.body.matches.find((m: { id: string }) => m.id === id));
    const done = await listed();
    expect(done.status).toBe('completed');

    const more = await simulate(id, adminToken, { action: 'step' });
    expect(more.status).toBe(409);
    expect(more.body.error.code).toBe('MATCH_COMPLETED');
    expect((await simulate(id, adminToken, { action: 'start' })).status).toBe(409);
    expect((await listed()).last_seq).toBe(done.last_seq);
  });

  it('at most 3 admin simulations may run at once', async () => {
    const ids = await Promise.all([createTestMatch(), createTestMatch(), createTestMatch(), createTestMatch()]);
    for (const id of ids.slice(0, 3)) expect((await simulate(id, adminToken, { action: 'start' })).status).toBe(200);
    const fourth = await simulate(ids[3] as string, adminToken, { action: 'start' });
    expect(fourth.status).toBe(409);
    expect(fourth.body.error.code).toBe('TOO_MANY_SIMULATIONS');
    await simulator.stopAll();
  });
});

// 50 visitors on the front page ask for the same list and the same balls every 5 seconds. With the database far away that
// took 3 s for everybody (audit, SCALE-001): only four connections serve them all.
describe('simultaneous readers share one query', () => {
  afterEach(() => vi.restoreAllMocks());
  it.each([
    ['the match list', () => '/api/matches', 1],
    ['one match', (id: string) => `/api/matches/${id}`, 2],
    ['the balls after a number', (id: string) => `/api/matches/${id}/balls?since=0`, 1],
  ])('%s', async (_name, path, queries) => {
    const id = await createTestMatch({ overs: 2 });
    const r = new MatchRunner(id, { minMs: 5, maxMs: 10, seed: () => 7 });
    for (let i = 0; i < 3; i++) await r.stepOnce();
    const app = createApp();
    const server = app.listen(0);
    // The database answers only once all 50 have asked, so the result does not depend on how fast this computer is
    let asked = 0;
    const allAsked = new Promise<void>((resolve) => server.on('request', () => ++asked === 50 && setTimeout(resolve, 100)));
    const real = pool.query.bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const query = vi.spyOn(pool, 'query').mockImplementation((async (...args: unknown[]) => {
      await allAsked;
      return real(...args);
    }) as never);
    const all = await Promise.all(Array.from({ length: 50 }, () => request(server).get(path(id))));
    expect(query).toHaveBeenCalledTimes(queries);
    vi.restoreAllMocks();
    expect(new Set(all.map((x) => JSON.stringify([x.status, x.body]))).size).toBe(1);
    expect(all[0]?.status).toBe(200);

    await r.stepOnce(); // nothing is kept: the next reader sees the next ball
    expect(JSON.stringify((await request(server).get(path(id))).body)).not.toBe(JSON.stringify(all[0]?.body));
    server.close();
  });
});
