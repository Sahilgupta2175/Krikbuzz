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
  const db = await withTimeout(pool.query('select 1'), 2000).then(() => true, () => false);
  res.json({
    status: db ? 'ok' : 'degraded',
    server_time: new Date().toISOString(),
    uptime_s: Math.round(process.uptime()),
    db,
    ws_clients: wsClientCount(),
    simulator: simulator.status(),
    version: process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? 'dev',
  });
});
