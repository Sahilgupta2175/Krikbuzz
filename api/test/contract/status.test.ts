import request from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';
import { simulator } from '../../src/modules/simulator/manager.js';

afterAll(() => pool.end());

describe('GET /api/status', () => {
  it('reports health, time, database, websocket clients and the simulator', async () => {
    const res = await request(createApp()).get('/api/status');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', db: true, ws_clients: expect.any(Number), simulator: expect.any(Object), myauth: true });
    expect(new Date(res.body.server_time).toISOString()).toBe(res.body.server_time);
    expect(new Date(res.body.db_time).toISOString()).toBe(res.body.db_time);
    expect(res.body.uptime_s).toBeGreaterThanOrEqual(0);
    expect(typeof res.body.version).toBe('string');
  });

  it('/api/ready is green only while the database answers and the demo match gets balls', async () => {
    const app = createApp();
    const demo = simulator.status().demo;
    expect(demo).toBeUndefined(); // nothing bowls in this test
    const res = await request(app).get('/api/ready');
    expect([res.status, res.body]).toEqual([503, { ready: false, db: true, last_ball_age_ms: null }]);

    const status = vi.spyOn(simulator, 'status');
    status.mockReturnValue({ demo: { running: true, driving: true, finished: false, last_ball_age_ms: 2_000 } });
    expect((await request(app).get('/api/ready')).status).toBe(200);
    status.mockReturnValue({ demo: { running: true, driving: true, finished: false, last_ball_age_ms: 16_000 } });
    expect((await request(app).get('/api/ready')).status).toBe(503);

    status.mockReturnValue({ demo: { running: true, driving: true, finished: false, last_ball_age_ms: 2_000 } });
    vi.spyOn(pool, 'query').mockRejectedValueOnce(new Error('gone') as never);
    expect((await request(app).get('/api/ready')).body).toMatchObject({ ready: false, db: false });
    vi.restoreAllMocks();
  });

  it('/api/health stays a bare liveness check', async () => {
    expect((await request(createApp()).get('/api/health')).body).toStrictEqual({ status: 'ok' });
  });
});
