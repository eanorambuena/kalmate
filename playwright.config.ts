import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.E2E_PORT ?? 3205)
const BASE_URL = `http://localhost:${PORT}`

// Local runs use `nuxi dev`. CI can set E2E_SERVER="pnpm build && pnpm preview" style commands if it wants a built app.
const SERVER_COMMAND = process.env.E2E_SERVER ?? `pnpm dev --port ${PORT}`

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  globalSetup: './e2e/support/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled', caret: 'hide' },
  },
  // Traces are off on purpose: the suite is deterministic and runs offline.
  use: {
    baseURL: BASE_URL,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    locale: 'en-US',
    timezoneId: 'UTC',
    reducedMotion: 'reduce',
    colorScheme: 'dark',
  },
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFileName}/{arg}-{projectName}{ext}',
  projects: [
    {
      name: 'e2e',
      testIgnore: /visual\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'visual',
      testMatch: /visual\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: SERVER_COMMAND,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    stdout: 'ignore',
    stderr: 'pipe',
    // Test-only payment provider (utils/billing/fake.ts). Never set in production.
    // AUTH_RATE_LIMIT_MAX: the suite signs in many accounts from one IP (default limit: 10 per 15 minutes).
    env: { BILLING_ENV: 'test', BILLING_FAKE_PROVIDER: '1', BILLING_FAKE_SECRET: 'e2e-billing-secret', AUTH_RATE_LIMIT_MAX: '1000', TRIAL_DISABLED: '1' },
  },
})
