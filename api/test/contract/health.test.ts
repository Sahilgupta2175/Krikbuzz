import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { assertOwnDatabase, loadEnv } from '../../src/config/env.js';

const app = createApp();

describe('GET /api/health', () => {
  it('returns exactly { "status": "ok" }', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toStrictEqual({ status: 'ok' });
  });

  it('sets an X-Request-Id header and security headers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('echoes a caller-supplied request id', async () => {
    const res = await request(app).get('/api/health').set('X-Request-Id', 'abc-123');
    expect(res.headers['x-request-id']).toBe('abc-123');
  });
});

describe('error envelope', () => {
  it('returns 404 NOT_FOUND in the standard envelope', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(typeof res.body.error.message).toBe('string');
  });

  it('returns 400 INVALID_JSON for a malformed body', async () => {
    const res = await request(app)
      .post('/api/anything')
      .set('Content-Type', 'application/json')
      .send('{not json');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('returns 413 PAYLOAD_TOO_LARGE above 10 KB', async () => {
    const res = await request(app)
      .post('/api/anything')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ text: 'x'.repeat(11_000) }));
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('a mistake by the caller is never reported as a fault of the server', () => {
  it.each([
    ['a path that cannot be decoded', () => request(app).get('/api/matches/%ff'), 400, 'BAD_REQUEST'],
    ['a character set we do not read', () => request(app).post('/api/auth/login').set('Content-Type', 'application/json; charset=latin1').send('{}'), 415, 'UNSUPPORTED_MEDIA_TYPE'],
    ['a compression we do not read', () => request(app).post('/api/auth/login').set('Content-Type', 'application/json').set('Content-Encoding', 'foo').send('{}'), 415, 'UNSUPPORTED_MEDIA_TYPE'],
  ])('%s', async (_name, send, status, code) => {
    const res = await send();
    expect([res.status, res.body.error?.code]).toEqual([status, code]);
  });
});

describe('the limit for all requests of one address', () => {
  it('3,000 a minute, then 429 with Retry-After; the health check is never counted', async () => {
    const server = createApp().listen(0);
    const hit = (path: string) => fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`);
    const seen = new Set<number>();
    for (let i = 0; i < 60; i++) for (const r of await Promise.all(Array.from({ length: 50 }, () => hit('/api/nope')))) seen.add(r.status);
    expect([...seen]).toEqual([404]);
    const refused = await hit('/api/nope');
    expect([refused.status, ((await refused.json()) as { error: { code: string } }).error.code]).toEqual([429, 'RATE_LIMITED']);
    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
    expect((await hit('/api/health')).status).toBe(200);
    server.close();
  }, 30_000);

  it('is off behind a proxy nobody told us about, because then all visitors have one address', async () => {
    const own = createApp();
    const hit = () => request(own).get('/api/nope').set('X-Forwarded-For', '203.0.113.7');
    for (let i = 0; i < 13; i++) await Promise.all(Array.from({ length: 50 }, hit));
    expect((await hit()).status).toBe(404);
  });
});

describe('CORS allow-list', () => {
  it('lets the page read how long to wait, and the id of the request', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-expose-headers']).toBe('Retry-After,X-Request-Id');
  });

  it('allows the configured web origin', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('does not allow an unknown origin', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('env validation', () => {
  const valid = {
    DATABASE_URL: 'postgres://u:p@localhost:5432/db',
    JWT_SECRET: 'x'.repeat(32),
    SEED_ADMIN_PASSWORD: 'admin-password',
    SEED_FAN_PASSWORD: 'fan-password',
  };

  it('applies defaults', () => {
    const env = loadEnv(valid);
    expect(env.PORT).toBe(8080);
    expect(env.NODE_ENV).toBe('development');
    expect(env.BCRYPT_COST).toBe(12);
    expect(env.TRUST_PROXY).toBe(0);
  });

  it('rejects an invalid PORT with a readable message', () => {
    expect(() => loadEnv({ ...valid, PORT: 'abc' })).toThrow(/Invalid environment: PORT/);
  });

  it('rejects a short JWT_SECRET', () => {
    expect(() => loadEnv({ ...valid, JWT_SECRET: 'too-short' })).toThrow(/JWT_SECRET/);
  });

  it('requires a database url', () => {
    const rest: Partial<typeof valid> = { ...valid };
    delete rest.DATABASE_URL;
    expect(() => loadEnv(rest)).toThrow(/DATABASE_URL/);
  });

  it('MyAuth is off without a client ID, and needs all its settings with one', () => {
    expect(loadEnv({ ...valid, MYAUTH_CLIENT_ID: '', MYAUTH_ISSUER: '' })).toMatchObject({ MYAUTH_CLIENT_ID: undefined, MYAUTH_ISSUER: 'https://myauth-sg.vercel.app' });
    expect(() => loadEnv({ ...valid, MYAUTH_CLIENT_ID: 'app_1' })).toThrow(/MYAUTH_CLIENT_SECRET.*MYAUTH_BASE_URL.*MYAUTH_SECRET/);
    expect(() => loadEnv({ ...valid, MYAUTH_CLIENT_ID: 'app_1', MYAUTH_CLIENT_SECRET: 's', MYAUTH_BASE_URL: 'http://localhost:8080', MYAUTH_SECRET: 'x'.repeat(32) })).not.toThrow();
  });
});

describe('production refuses settings that are only examples', () => {
  const base = { NODE_ENV: 'production', DATABASE_URL: 'postgres://u:p@localhost:5432/x', JWT_SECRET: 'x'.repeat(48), SEED_ADMIN_PASSWORD: 'one-of-its-own', SEED_FAN_PASSWORD: 'another-of-its-own' };
  it.each([
    ['the secret of .env.example', { JWT_SECRET: 'replace-with-48-random-bytes-base64' }, /JWT_SECRET/],
    ['the admin password of .env.example', { SEED_ADMIN_PASSWORD: 'change-me-admin' }, /SEED_ADMIN_PASSWORD/],
    ['passwords that are hashed too fast', { BCRYPT_COST: '4' }, /BCRYPT_COST/],
  ])('%s', (_name, patch, message) => {
    expect(() => loadEnv({ ...base, ...patch })).toThrow(message);
    expect(() => loadEnv({ ...base, ...patch, NODE_ENV: 'development' })).not.toThrow();
  });
  it('and starts with real ones', () => expect(loadEnv(base).NODE_ENV).toBe('production'));
});

describe('development never works on a remote database by accident', () => {
  const at = (host: string, patch = {}) => ({ NODE_ENV: 'development', DATABASE_URL: `postgres://u:p@${host}:5432/x`, JWT_SECRET: 'x'.repeat(48), SEED_ADMIN_PASSWORD: 'one-of-its-own', SEED_FAN_PASSWORD: 'another-of-its-own', ...patch });
  it('refuses to start, and says what to do', () => {
    expect(() => assertOwnDatabase(loadEnv(at('db.example.com')), false)).toThrow(/ALLOW_REMOTE_DB/);
  });
  it.each([
    ['a local database', at('localhost'), false],
    ['production', at('db.example.com', { NODE_ENV: 'production' }), false],
    ['a server on Render, whatever NODE_ENV says', at('db.example.com'), true],
    ['somebody who asked for it', at('db.example.com', { ALLOW_REMOTE_DB: 'yes' }), false],
  ])('allows %s', (_name, source, onRender) => {
    expect(() => assertOwnDatabase(loadEnv(source), onRender)).not.toThrow();
  });
});
