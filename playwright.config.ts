import { defineConfig, devices } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3100';
const useDevServer = process.env.PLAYWRIGHT_USE_DEV === '1';

const localStorePath =
  process.env.CIVICLENS_LOCAL_STORE_PATH ??
  path.join(os.tmpdir(), 'civiclens-playwright-store.json');

const configuredSecret = process.env.SESSION_SECRET?.trim();
const sessionSecret =
  configuredSecret && configuredSecret.length >= 32
    ? configuredSecret
    : randomBytes(32).toString('hex');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: useDevServer
      ? 'npm run dev -- --port 3100'
      : 'npm run start -- --port 3100',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      NODE_ENV: useDevServer ? 'development' : 'production',
      DATA_SOURCE: 'local',
      AI_MODE: 'mock',
      STORAGE_MODE: 'local',
      AUTH_MODE: 'local',
      ALLOW_DEMO_FALLBACK: 'true',
      SESSION_SECRET: sessionSecret,
      CIVICLENS_LOCAL_STORE_PATH: localStorePath,
    },
  },
});
