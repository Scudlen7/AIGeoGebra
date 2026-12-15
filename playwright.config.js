import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  timeout: 90000,
  expect: { timeout: process.env.CI ? 15000 : 10000 },
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:5174',
    actionTimeout: process.env.CI ? 15000 : 10000,
    navigationTimeout: 30000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5174 --strictPort',
    url: 'http://127.0.0.1:5174',
    timeout: 120000,
    reuseExistingServer: !process.env.CI,
  },
})
