import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';
import { cleanupTestMatches, createTestMatch } from '../helpers/matches.js';

// Its own file: the limiter keeps its counts in memory for the life of the app, like auth-rate-limit.test.ts
const app = createApp();
const ask = (id: string, token: string | null, question: string) => {
  const r = request(app).post(`/api/matches/${id}/ask`);
  if (token) r.set('Authorization', `Bearer ${token}`);
  return r.send({ question });
};
const signup = async () =>
  (await request(app).post('/api/auth/signup').send({ email: `ask+${randomUUID()}@test.krikbuzz.live`, password: 'correct-horse-battery', name: 'Asker' })).body.token as string;

beforeAll(cleanupTestMatches);
afterAll(async () => {
  await pool.query(`delete from users where email like 'ask+%@test.krikbuzz.live'`);
  await cleanupTestMatches();
  await pool.end();
});

describe('ask rate limits (10 a minute per fan, 5 a minute per anonymous IP)', () => {
  it('a logged-in fan gets 10, then 429 with the standard error body, and other fans are not affected', async () => {
    const id = await createTestMatch();
    const token = await signup();
    for (let i = 0; i < 10; i++) expect((await ask(id, token, `run rate ${i}?`)).status).toBe(200);
    const res = await ask(id, token, 'one more?');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(res.headers['retry-after']).toBeTruthy();
    expect((await ask(id, await signup(), 'run rate?')).status).toBe(200);
  });

  it('an anonymous visitor gets 5, then 429; logging in lifts the limit for that fan', async () => {
    const id = await createTestMatch();
    for (let i = 0; i < 5; i++) expect((await ask(id, null, `score ${i}?`)).status).toBe(200);
    const blocked = await ask(id, null, 'score?');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    expect((await ask(id, await signup(), 'score?')).status).toBe(200);
  });
});
