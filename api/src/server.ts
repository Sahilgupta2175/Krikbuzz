import { createServer } from 'node:http';
import { createApp } from './app.js';
import { assertOwnDatabase, env } from './config/env.js';
import { migrate } from './db/migrate.js';
import { ballPool, pool } from './db/pool.js';
import { seed, seedMatches } from './db/seed.js';
import { logger } from './lib/logger.js';
import { commentary } from './modules/ai/commentary.js';
import { startRetention } from './modules/maintenance/retention.js';
import { attachWebSocketServer } from './modules/realtime/ws-server.js';
import { simulator } from './modules/simulator/manager.js';

const onRender = process.env.RENDER === 'true';

// Boot order: schema first, demo accounts second, only then accept traffic.
try {
  assertOwnDatabase(env, onRender);
  const applied = await migrate(pool);
  if (applied.length) logger.info({ applied }, 'migrations applied');
  await seed(pool, { adminPassword: env.SEED_ADMIN_PASSWORD, fanPassword: env.SEED_FAN_PASSWORD, cost: env.BCRYPT_COST });
  await seedMatches(pool);
} catch (err) {
  logger.fatal({ err }, 'startup failed (see err: the wrong database, one that is unreachable, or a migration error)');
  process.exit(1);
}

// One long-running process on purpose: later the ws hub and the simulator attach to this same server.
const server = createServer(createApp());
const wsServer = attachWebSocketServer(server);

const stopRetention = startRetention(pool);

server.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV, trustProxy: env.TRUST_PROXY }, 'api listening');
  // The demo match runs from boot, one ball every SIM_BALL_MIN_MS..SIM_BALL_MAX_MS, and resumes from saved state.
  // During a deploy the old server is still bowling, and Render may stop it without a signal. So the new one takes the
  // matches as soon as it can serve fans. Only on Render: a laptop on the same database must not take the live match.
  const takeOver = onRender;
  simulator.startDemo({ takeOver });
  simulator.resume({ takeOver }).catch((err: unknown) => logger.error({ err }, 'could not resume the matches an admin had started'));
});

// Render sends SIGTERM on every deploy. Let a ball that is mid-write finish, tell every fan to reconnect
// (close 1001: they replay what they missed), then close the pool and exit cleanly.
async function shutdown(signal: string) {
  logger.info({ signal }, 'shutting down');
  setTimeout(() => process.exit(1), 10_000).unref();
  stopRetention();
  // First stop bowling and hand the match over, so the process that replaces this one starts at once
  await simulator.stopAll();
  await Promise.race([commentary.drain(), new Promise((resolve) => setTimeout(resolve, 3000))]); // the lines of the last balls
  await wsServer.close();
  server.close(() => {
    void Promise.all([pool.end(), ballPool.end()]).finally(() => process.exit(0));
  });
  server.closeIdleConnections();
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
