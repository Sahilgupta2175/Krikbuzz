import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';
import { cleanupTestMatches, createTestMatch } from '../helpers/matches.js';

// Own file: the limiter lives in memory per module instance
const app = createApp();
afterAll(async () => {
  await pool.query(`delete from users where email like 'pr+%@test.krikbuzz.live'`);
  await cleanupTestMatches();
  await pool.end();
});

describe('predictions rate limit', () => {
  it('allows 30 a minute per fan, then 429 RATE_LIMITED', async () => {
    const id = await createTestMatch({ overs: 20 });
    const signup = await request(app).post('/api/auth/signup').send({ email: `pr+${randomUUID()}@test.krikbuzz.live`, password: 'correct-horse-battery', name: 'Fast' });
    const token = signup.body.token as string;
    const send = (over: number) => request(app).post(`/api/matches/${id}/predictions`).set('Authorization', `Bearer ${token}`).send({ innings: 1, over, bucket: '0-5' });

    for (let over = 0; over < 20; over++) expect((await send(over)).status).toBe(201);
    for (let i = 0; i < 10; i++) expect((await send(0)).status).toBe(409); // repeats still count toward the limit
    const blocked = await send(1);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });
});
