import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { myauth } from '../auth/myauth.routes.js';
import { wsClientCount } from '../realtime/ws-server.js';
import { simulator } from '../simulator/manager.js';

export const statusRouter = Router();

const withTimeout = <T>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms).unref())]);

/** The database's clock, or undefined if it does not answer in time */
const databaseTime = () => withTimeout(pool.query<{ now: Date }>('select now()'), 2000).then((r) => r.rows[0]?.now, () => undefined);

// GET /api/ready: for the uptime monitor. 503 when the database does not answer or the demo match gets no balls. Not for the
// host's own health check: restarting the server does not repair a database.
const STALE_MS = 15_000; // a ball comes every 2 to 3 s, and a deploy or a short fault may take a few of them
statusRouter.get('/ready', async (_req, res) => {
  const db = (await databaseTime()) !== undefined;
  const age = simulator.status().demo?.last_ball_age_ms ?? null;
  const ready = db && age !== null && age < STALE_MS;
  res.status(ready ? 200 : 503).json({ ready, db, last_ball_age_ms: age });
});

// GET /api/status: for monitoring and the load test (server_time lets a client estimate its clock offset).
// /api/health stays a bare liveness check with no database call.
statusRouter.get('/status', async (_req, res) => {
  // db_time is the clock that stamps every ball: the load test measures latency against it
  const dbTime = await databaseTime();
  const db = dbTime !== undefined;
  res.json({
    status: db ? 'ok' : 'degraded',
    server_time: new Date().toISOString(),
    db_time: dbTime?.toISOString() ?? null,
    uptime_s: Math.round(process.uptime()),
    db,
    ws_clients: wsClientCount(),
    simulator: simulator.status(),
    myauth: myauth !== null, // is "Sign in with MyAuth" set up here? The page shows its button only then
    version: process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? 'dev',
  });
});
