import { defineConfig, devices } from '@playwright/test';

// The whole product in a real browser: the API with its database, the built page, and the installed Chrome.
//   docker compose up -d && npx playwright test
const WEB = 'http://localhost:4173';
const API = 'http://localhost:8099';
const MYAUTH = 'http://localhost:9912'; // a stand-in: the real one needs an account and a registered app

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { ...devices['Desktop Chrome'], channel: 'chrome', baseURL: WEB, trace: 'retain-on-failure' },
  webServer: [
    {
      command: 'npx tsx src/server.ts',
      cwd: '../api',
      url: `${API}/api/ready`,
      env: {
        PORT: '8099',
        CORS_ORIGINS: WEB,
        DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/krikbuzz_test',
        JWT_SECRET: 'test-secret-with-at-least-32-characters!!',
        SEED_ADMIN_PASSWORD: 'browser-tests',
        SEED_FAN_PASSWORD: 'browser-tests',
        BCRYPT_COST: '4',
        LOG_LEVEL: 'warn',
        MYAUTH_ISSUER: MYAUTH,
        MYAUTH_CLIENT_ID: 'app_browser_tests',
        MYAUTH_CLIENT_SECRET: 'browser-tests',
        MYAUTH_BASE_URL: API,
        MYAUTH_SECRET: 'browser-tests-secret-of-32-characters',
      },
    },
    {
      command: 'npx tsx test/helpers/fake-myauth.ts 9912 browser-tests',
      cwd: '../api',
      url: `${MYAUTH}/.well-known/openid-configuration`,
    },
    {
      command: 'npm run build && npx vite preview --port 4173 --strictPort',
      url: WEB,
      env: { VITE_API_URL: API, VITE_WS_URL: `${API.replace('http', 'ws')}/ws` },
      timeout: 120_000,
    },
  ],
});
