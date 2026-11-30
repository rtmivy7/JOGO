import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 120000,
  expect: { timeout: 60000 },
  workers: 1,
  use: {
    channel: 'chromium',
    baseURL: 'http://localhost:5173',
    viewport: { width: 1024, height: 720 },
    launchOptions: { args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] },
  },
  webServer: { command: 'npm run dev -- --host 0.0.0.0 --port 5173', port: 5173, reuseExistingServer: true },
});