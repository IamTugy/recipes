import { defineConfig, devices } from '@playwright/test'

// Browser checks of the real layout (`pnpm --filter @recipes/app e2e`): the app in preview mode (fake sign-in, sample
// data, see preview/api.ts) in a phone-sized Chromium. CI runs them in Verify.
const port = 47913

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: `http://localhost:${port}`,
    timezoneId: 'UTC',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: `pnpm exec vite --mode preview --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
