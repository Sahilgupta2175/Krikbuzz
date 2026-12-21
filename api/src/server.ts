import { createServer } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { migrate } from './db/migrate.js';
import { pool } from './db/pool.js';
import { seed } from './db/seed.js';
import { logger } from './lib/logger.js';

// Boot order: schema first, demo accounts second, only then accept traffic.
try {
  const applied = await migrate(pool);
  if (applied.length) logger.info({ applied }, 'migrations applied');
  await seed(pool, { adminPassword: env.SEED_ADMIN_PASSWORD, fanPassword: env.SEED_FAN_PASSWORD, cost: env.BCRYPT_COST });
} catch (err) {
  logger.fatal({ err }, 'startup failed (database unreachable or migration error)');
  process.exit(1);
}

// One long-running process on purpose: later the ws hub and the simulator attach to this same server.
const server = createServer(createApp());

server.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV, trustProxy: env.TRUST_PROXY }, 'api listening');
});

// Render sends SIGTERM on every deploy. Stop accepting new connections, close the pool and exit cleanly.
function shutdown(signal: string) {
  logger.info({ signal }, 'shutting down');
  server.close(() => {
    void pool.end().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
