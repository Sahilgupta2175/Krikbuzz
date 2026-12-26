import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { pool } from '../../src/db/pool.js';
import { SEED_FAN_EMAIL, seed } from '../../src/db/seed.js';
import { cleanupTestMatches, createTestMatch } from '../helpers/matches.js';

const app = createApp();
const PASSWORD = 'correct-horse-battery';
const signup = (name = 'Priya') => request(app).post('/api/auth/signup').send({ email: `ac+${randomUUID()}@test.krikbuzz.live`, password: PASSWORD, name });
const remove = (token: string | null, password: string) => {
  const req = request(app).delete('/api/auth/me').send({ password });
  return token ? req.set('Authorization', `Bearer ${token}`) : req;
};

beforeAll(() => seed(pool, { adminPassword: env.SEED_ADMIN_PASSWORD, fanPassword: env.SEED_FAN_PASSWORD, cost: env.BCRYPT_COST }));
afterAll(async () => {
  await pool.query(`delete from users where email like 'ac+%@test.krikbuzz.live'`);
  await cleanupTestMatches();
  await pool.end();
});

describe('a name is shown to everybody, so it is moderated like a message', () => {
  it('refuses abuse, says which field it is, and makes no account', async () => {
    const res = await signup('you fucking idiot');
    expect([res.status, res.body.error?.code, res.body.error?.details?.[0]?.field]).toEqual([400, 'VALIDATION_ERROR', 'name']);
    expect((await pool.query(`select 1 from users where name like '%idiot%'`)).rowCount).toBe(0);
  });
  it('takes ordinary names', async () => {
    for (const name of ['Shitij Verma', 'S. Krishnan', 'प्रिया']) expect((await signup(name)).status).toBe(201);
  });
});

describe('DELETE /api/auth/me', () => {
  it('deletes the account with everything that belongs to it', async () => {
    const { token, user } = (await signup()).body;
    const match = await createTestMatch({ overs: 3 });
    await request(app).post(`/api/matches/${match}/predictions`).set('Authorization', `Bearer ${token}`).send({ innings: 1, over: 1, bucket: '0-5' }).expect(201);
    await request(app).post(`/api/matches/${match}/chat`).set('Authorization', `Bearer ${token}`).send({ text: 'hello' }).expect(201);

    const res = await remove(token, PASSWORD);
    expect([res.status, res.body]).toEqual([200, { deleted: true }]);
    for (const table of ['predictions', 'chat_messages']) expect((await pool.query(`select 1 from ${table} where user_id = $1`, [user.id])).rowCount).toBe(0);
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)).status).toBe(401);
  });

  it('needs the password, so a copied token or an open laptop is not enough', async () => {
    const { token } = (await signup()).body;
    const res = await remove(token, 'something else');
    expect([res.status, res.body.error.code]).toEqual([401, 'INVALID_CREDENTIALS']);
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)).status).toBe(200);
    expect((await remove(null, PASSWORD)).status).toBe(401);
  });

  it('never deletes the demo accounts, whose passwords are public', async () => {
    const { token } = (await request(app).post('/api/auth/login').send({ email: SEED_FAN_EMAIL, password: env.SEED_FAN_PASSWORD })).body;
    const res = await remove(token, env.SEED_FAN_PASSWORD);
    expect([res.status, res.body.error.code]).toEqual([403, 'FORBIDDEN']);
  });
});
