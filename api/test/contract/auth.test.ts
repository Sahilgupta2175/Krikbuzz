import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { pool } from '../../src/db/pool.js';
import { SEED_ADMIN_EMAIL, SEED_FAN_EMAIL, seed } from '../../src/db/seed.js';
import { verifyToken } from '../../src/modules/auth/token.js';

const app = createApp();
const uniqueEmail = () => `ct+${randomUUID()}@test.krikbuzz.live`;
const PASSWORD = 'correct-horse-battery';

async function signupUser(overrides: Record<string, unknown> = {}) {
  const body = { email: uniqueEmail(), password: PASSWORD, name: 'Priya', ...overrides };
  const res = await request(app).post('/api/auth/signup').send(body);
  return { res, body };
}

beforeAll(async () => {
  await seed(pool, { adminPassword: env.SEED_ADMIN_PASSWORD, fanPassword: env.SEED_FAN_PASSWORD, cost: env.BCRYPT_COST });
});
afterAll(async () => {
  await pool.query(`delete from users where email like 'ct+%@test.krikbuzz.live'`);
  await pool.end();
});

describe('C2 POST /api/auth/signup', () => {
  it('returns 201 with { token, user } and never the password hash', async () => {
    const { res, body } = await signupUser();
    expect(res.status).toBe(201);
    expect(Object.keys(res.body).sort()).toEqual(['token', 'user']);
    expect(Object.keys(res.body.user).sort()).toEqual(['created_at', 'email', 'id', 'name', 'role']);
    expect(res.body.user).toMatchObject({ email: body.email, name: 'Priya', role: 'fan' });
    expect(new Date(res.body.user.created_at).toISOString()).toBe(res.body.user.created_at);
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });

  it('issues a token that identifies the new user', async () => {
    const { res } = await signupUser();
    expect(verifyToken(res.body.token)).toEqual({ id: res.body.user.id, role: 'fan', name: 'Priya' });
  });

  it('stores a bcrypt hash, never the password', async () => {
    const { res, body } = await signupUser();
    const { rows } = await pool.query('select password_hash from users where id = $1', [res.body.user.id]);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$\d{2}\$/);
    expect(rows[0].password_hash).not.toContain(body.password);
  });

  it('ignores a client-supplied role: signup can never create an admin', async () => {
    const { res } = await signupUser({ role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('fan');
    const { rows } = await pool.query('select role from users where id = $1', [res.body.user.id]);
    expect(rows[0].role).toBe('fan');
  });

  it('lower-cases the email', async () => {
    const email = uniqueEmail();
    const { res } = await signupUser({ email: email.toUpperCase() });
    expect(res.body.user.email).toBe(email);
  });

  it('returns 409 EMAIL_TAKEN for a duplicate, ignoring case', async () => {
    const { body } = await signupUser();
    const dup = await request(app).post('/api/auth/signup').send({ ...body, email: body.email.toUpperCase() });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('lets exactly one of several simultaneous signups win (database unique index)', async () => {
    const email = uniqueEmail();
    const results = await Promise.all(
      Array.from({ length: 5 }, () => request(app).post('/api/auth/signup').send({ email, password: PASSWORD, name: 'Race' })),
    );
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);
  });

  it.each([
    ['invalid email', { email: 'nope' }, 'email'],
    ['short password', { password: 'short1' }, 'password'],
    ['common password', { password: 'password123' }, 'password'],
    ['missing name', { name: '' }, 'name'],
  ])('returns 400 VALIDATION_ERROR for %s, naming the field', async (_l, patch, field) => {
    const { res } = await signupUser(patch);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d: { field: string }) => d.field)).toContain(field);
  });

  it('returns 400 when there is no body at all', async () => {
    const res = await request(app).post('/api/auth/signup');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('stores SQL-looking and HTML-looking text literally', async () => {
    const name = `Robert'); DROP TABLE users;-- <script>alert(1)</script>`.slice(0, 40);
    const { res } = await signupUser({ name });
    expect(res.status).toBe(201);
    expect(res.body.user.name).toBe(name);
    expect((await pool.query('select count(*)::int as n from users')).rows[0].n).toBeGreaterThan(0);
  });
});

describe('C3 POST /api/auth/login', () => {
  it('returns 200 with the same { token, user } shape', async () => {
    const { body } = await signupUser();
    const res = await request(app).post('/api/auth/login').send({ email: body.email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(Object.keys(res.body).sort()).toEqual(['token', 'user']);
    expect(res.body.user.email).toBe(body.email);
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });

  it('accepts the email in any case', async () => {
    const { body } = await signupUser();
    const res = await request(app).post('/api/auth/login').send({ email: body.email.toUpperCase(), password: PASSWORD });
    expect(res.status).toBe(200);
  });

  it('gives a wrong password and an unknown email the identical 401 response', async () => {
    const { body } = await signupUser();
    const wrong = await request(app).post('/api/auth/login').send({ email: body.email, password: 'wrong-password-1' });
    const unknown = await request(app).post('/api/auth/login').send({ email: uniqueEmail(), password: 'wrong-password-1' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('does the same work for an unknown email, so the time does not tell which emails exist', async () => {
    const compare = vi.spyOn(bcrypt, 'compare');
    await request(app).post('/api/auth/login').send({ email: uniqueEmail(), password: 'wrong-password-1' });
    expect(compare).toHaveBeenCalledWith('wrong-password-1', expect.stringMatching(/^\$2[aby]\$04\$.{53}$/)); // a real hash with the real cost
    compare.mockRestore();
  });

  it('returns 400 for a missing password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: uniqueEmail() });
    expect(res.status).toBe(400);
  });

  it('logs in the seeded fan and admin with the roles the README promises', async () => {
    const fan = await request(app).post('/api/auth/login').send({ email: SEED_FAN_EMAIL, password: env.SEED_FAN_PASSWORD });
    const admin = await request(app).post('/api/auth/login').send({ email: SEED_ADMIN_EMAIL, password: env.SEED_ADMIN_PASSWORD });
    expect(fan.status).toBe(200);
    expect(fan.body.user.role).toBe('fan');
    expect(admin.status).toBe(200);
    expect(admin.body.user.role).toBe('admin');
    expect(verifyToken(admin.body.token)?.role).toBe('admin');
  });

  it('seeding twice is harmless', async () => {
    await seed(pool, { adminPassword: env.SEED_ADMIN_PASSWORD, fanPassword: env.SEED_FAN_PASSWORD, cost: env.BCRYPT_COST });
    const n = await pool.query(`select count(*)::int as n from users where email = any($1)`, [[SEED_ADMIN_EMAIL, SEED_FAN_EMAIL]]);
    expect(n.rows[0].n).toBe(2);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid token', async () => {
    const { res } = await signupUser();
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${res.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user).toEqual(res.body.user);
  });

  it('returns 401 without a token, with garbage, and with an expired token', async () => {
    const { res } = await signupUser();
    const expired = jwt.sign({ role: 'fan', name: 'x' }, env.JWT_SECRET, { subject: res.body.user.id, expiresIn: -5 });
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', 'Bearer nonsense')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`)).status).toBe(401);
  });

  it('returns 401 when the account no longer exists', async () => {
    const { res } = await signupUser();
    await pool.query('delete from users where id = $1', [res.body.user.id]);
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${res.body.token}`);
    expect(me.status).toBe(401);
  });
});
