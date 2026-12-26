import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';

// Own file on purpose: the limiters live in memory per module instance, so these tests
// cannot interfere with the other contract tests.
const app = createApp();

afterAll(async () => {
  await pool.query(`delete from users where email like 'rl+%@test.krikbuzz.live'`);
  await pool.end();
});

describe('auth rate limits', () => {
  it('limits login to 10 attempts per minute for the same IP and email, per email', async () => {
    const email = `rl+${randomUUID()}@test.krikbuzz.live`;
    const attempt = (e: string) => request(app).post('/api/auth/login').send({ email: e, password: 'whatever-1' });

    for (let i = 0; i < 10; i++) expect((await attempt(email)).status).toBe(401);

    const blocked = await attempt(email);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);

    // another email from the same IP is not affected by that bucket
    expect((await attempt(`rl+${randomUUID()}@test.krikbuzz.live`)).status).toBe(401);
  });

  it('limits the last step of a sign-in with MyAuth to 30 per minute per IP, because it can try a password', async () => {
    const attempt = () => request(app).post('/api/auth/myauth/session').send({ code: 'x', verifier: 'x' });
    for (let i = 0; i < 30; i++) expect((await attempt()).status).toBe(400);
    expect((await attempt()).status).toBe(429);
  });

  it('limits signup to 30 per minute per IP', async () => {
    const signup = () =>
      request(app).post('/api/auth/signup').send({ email: `rl+${randomUUID()}@test.krikbuzz.live`, password: 'correct-horse-battery', name: 'RL' });

    for (let i = 0; i < 30; i++) expect((await signup()).status).toBe(201);
    const blocked = await signup();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });
});
