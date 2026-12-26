import { defineConfig } from 'vitest/config';

// Tests run against a real Postgres: the unique-email rule and the roles are part of what is tested.
// Locally: `docker compose up -d` (creates krikbuzz_test). In CI the workflow provides DATABASE_URL.
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['test/global-setup.ts'],
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/krikbuzz_test',
      JWT_SECRET: 'test-secret-with-at-least-32-characters!!',
      BCRYPT_COST: '4', // fast hashing in tests; production uses 12
      COMMENTARY: 'off', // commentary has its own tests; elsewhere it would add messages to every ball stream
      SEED_ADMIN_PASSWORD: 'test-admin-password',
      SEED_FAN_PASSWORD: 'test-fan-password',
      // test/helpers/fake-myauth.ts listens here while a test needs it
      MYAUTH_ISSUER: 'http://localhost:9911',
      MYAUTH_CLIENT_ID: 'app_test',
      MYAUTH_CLIENT_SECRET: 'test-client-secret',
      MYAUTH_BASE_URL: 'http://localhost:8080',
      MYAUTH_SECRET: 'test-myauth-secret-of-32-characters!',
    },
    // test files share one database
    fileParallelism: false,
  },
});
