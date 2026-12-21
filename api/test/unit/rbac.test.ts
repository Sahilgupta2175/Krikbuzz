import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../../src/lib/errors.js';
import { optionalAuth, requireAdmin, requireUser } from '../../src/modules/auth/auth.middleware.js';
import { signToken } from '../../src/modules/auth/token.js';

// A tiny app with one route per guard, because the real admin routes arrive in a later feature.
const app = express();
app.get('/user-only', requireUser, (req, res) => res.json({ user: req.user }));
app.post('/admin-only', requireAdmin, (_req, res) => res.json({ ok: true }));
app.get('/either', optionalAuth, (req, res) => res.json({ user: req.user ?? null }));
app.use(errorHandler);

const id = '7f0c1d2e-3a4b-4c5d-8e9f-0a1b2c3d4e5f';
const fan = signToken({ id, role: 'fan', name: 'Fan' });
const admin = signToken({ id, role: 'admin', name: 'Admin' });
const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

describe('requireAdmin (M1: roles enforced on the server)', () => {
  it('401 without a token', async () => {
    const res = await request(app).post('/admin-only');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('401 with a garbage token', async () => {
    expect((await request(app).post('/admin-only').set(bearer('garbage'))).status).toBe(401);
  });

  it('403 for a fan', async () => {
    const res = await request(app).post('/admin-only').set(bearer(fan));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('200 for an admin', async () => {
    const res = await request(app).post('/admin-only').set(bearer(admin));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('rejects a non-Bearer scheme', async () => {
    const res = await request(app).post('/admin-only').set('Authorization', `Basic ${admin}`);
    expect(res.status).toBe(401);
  });
});

describe('requireUser', () => {
  it('lets a fan through and exposes the user', async () => {
    const res = await request(app).get('/user-only').set(bearer(fan));
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id, role: 'fan', name: 'Fan' });
  });

  it('401 without a token', async () => {
    expect((await request(app).get('/user-only')).status).toBe(401);
  });
});

describe('optionalAuth', () => {
  it('is anonymous without a token', async () => {
    expect((await request(app).get('/either')).body.user).toBeNull();
  });
  it('identifies a valid token', async () => {
    expect((await request(app).get('/either').set(bearer(fan))).body.user.role).toBe('fan');
  });
  it('treats an invalid token as anonymous instead of failing', async () => {
    const res = await request(app).get('/either').set(bearer('garbage'));
    expect(res.status).toBe(200);
    expect(res.body.user).toBeNull();
  });
});
