import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { pool } from '../../src/db/pool.js';
import { SEED_ADMIN_EMAIL, seed } from '../../src/db/seed.js';
import { simulator } from '../../src/modules/simulator/manager.js';
import { cleanupTestMatches, createTestMatch } from '../helpers/matches.js';

// Own file: the limiter is in memory, so other tests' admin calls must not count here
const app = createApp();
let token = '';

beforeAll(async () => {
  await seed(pool, { adminPassword: env.SEED_ADMIN_PASSWORD, fanPassword: env.SEED_FAN_PASSWORD, cost: env.BCRYPT_COST });
  token = (await request(app).post('/api/auth/login').send({ email: SEED_ADMIN_EMAIL, password: env.SEED_ADMIN_PASSWORD })).body.token;
});
afterAll(async () => {
  await simulator.stopAll();
  await cleanupTestMatches();
  await pool.end();
});

describe('simulate rate limit', () => {
  it('allows 30 commands a minute per admin, then answers 429 RATE_LIMITED', async () => {
    const id = await createTestMatch();
    const call = () => request(app).post(`/api/matches/${id}/simulate`).set('Authorization', `Bearer ${token}`).send({ action: 'step' });
    for (let i = 0; i < 30; i++) expect((await call()).status).toBe(200);
    const blocked = await call();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });
});
