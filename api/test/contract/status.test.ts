import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';

afterAll(() => pool.end());

describe('GET /api/status', () => {
  it('reports health, time, database, websocket clients and the simulator', async () => {
    const res = await request(createApp()).get('/api/status');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', db: true, ws_clients: expect.any(Number), simulator: expect.any(Object) });
    expect(new Date(res.body.server_time).toISOString()).toBe(res.body.server_time);
    expect(new Date(res.body.db_time).toISOString()).toBe(res.body.db_time);
    expect(res.body.uptime_s).toBeGreaterThanOrEqual(0);
    expect(typeof res.body.version).toBe('string');
  });

  it('/api/health stays a bare liveness check', async () => {
    expect((await request(createApp()).get('/api/health')).body).toStrictEqual({ status: 'ok' });
  });
});
