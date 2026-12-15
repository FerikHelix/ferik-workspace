import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PREVIEW_PORT ?? 4321);
const basePath = process.env.TEST_BASE_PATH ?? '/repo-preview/';
const origin = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: origin,
    acceptDownloads: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
      },
    },
  ],
  webServer: {
    command: `BASE_PATH=${basePath} SITE_URL=${origin} bun run build && BASE_PATH=${basePath} PORT=${port} bun scripts/serve-preview.mjs`,
    url: `${origin}${basePath}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
