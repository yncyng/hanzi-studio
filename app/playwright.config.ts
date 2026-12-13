import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // A slow shared runner once timed out onboarding (not reproducible locally); a retry still reports it as flaky.
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://localhost:5317', ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
  projects: [{ name: 'chromium', use: { channel: process.env.PW_CHANNEL } }],
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:5317', reuseExistingServer: !process.env.CI, timeout: 180_000 },
});
