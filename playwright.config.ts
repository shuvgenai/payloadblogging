import { defineConfig, devices } from '@playwright/test'

/**
 * Read environment variables from file. This project only ships `.env.local`
 * (Next.js convention), not a plain `.env`, so `dotenv/config`'s default path
 * finds nothing — point it at `.env.local` explicitly.
 * https://github.com/motdotla/dotenv
 */
import { config as loadEnv } from 'dotenv'

loadEnv({ path: '.env.local' })

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests/e2e',
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: 'html',
  /* Default per-test/hook timeout. Payload's Postgres schema-pull on init is
     slow on this environment's disk, so the stock 30s default trips
     `beforeAll` hooks that seed a user before the test even starts. */
  timeout: 120 * 1000,
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    // baseURL: 'http://localhost:3000',

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: 'chromium' },
    },
  ],
  webServer: {
    command: 'pnpm dev',
    reuseExistingServer: true,
    timeout: 180 * 1000,
    url: 'http://localhost:3000/blog',
  },
})
