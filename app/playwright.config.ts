import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:5317', ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
  projects: [{ name: 'chromium', use: { channel: process.env.PW_CHANNEL } }],
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:5317', reuseExistingServer: !process.env.CI, timeout: 180_000 },
});
