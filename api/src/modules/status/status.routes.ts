import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { wsClientCount } from '../realtime/ws-server.js';
import { simulator } from '../simulator/manager.js';

export const statusRouter = Router();

const withTimeout = <T>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms).unref())]);

// GET /api/status: for monitoring and the load test (server_time lets a client estimate its clock offset).
// /api/health stays a bare liveness check with no database call.
statusRouter.get('/status', async (_req, res) => {
  // db_time is the clock that stamps every ball: the load test measures latency against it
  const dbTime = await withTimeout(pool.query<{ now: Date }>('select now()'), 2000).then((r) => r.rows[0]?.now, () => undefined);
  const db = dbTime !== undefined;
  res.json({
    status: db ? 'ok' : 'degraded',
    server_time: new Date().toISOString(),
    db_time: dbTime?.toISOString() ?? null,
    uptime_s: Math.round(process.uptime()),
    db,
    ws_clients: wsClientCount(),
    simulator: simulator.status(),
    version: process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? 'dev',
  });
});
