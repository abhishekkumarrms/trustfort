import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  fullyParallel: false,
  workers: 4,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  // the offline check compares pages with the starting content, so it runs before anything changes them
  projects: [
    { name: 'starting content', testMatch: /offline/ },
    { name: 'scenarios', testIgnore: /offline/, dependencies: ['starting content'] },
  ],
  use: {
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    actionTimeout: 10_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node stack/up.mjs',
    url: 'http://127.0.0.1:5299',
    reuseExistingServer: false,
    timeout: 90_000,
    stderr: 'pipe',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 8000 },
  },
})
