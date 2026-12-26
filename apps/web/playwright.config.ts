import { defineConfig, devices } from '@playwright/test';

/** Uses the app if it is already running, and starts it if not. */
export default defineConfig({
  testDir: 'e2e',
  // The tests share one database, so they must run one after another.
  workers: 1,
  use: { baseURL: 'http://localhost:3000', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
  webServer: {
    command: 'npm run dev --prefix ../..',
    url: 'http://127.0.0.1:4000/status',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
