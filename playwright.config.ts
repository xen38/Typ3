import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for Typ3 agent-driven UI tests.
 *
 * Tests run against the Vite dev server (http://localhost:3000) which serves
 * the React app directly. The Tauri backend is not required to exercise the
 * UI shell (tabs, splits, editor, new-file/save dialogs); Tauri IPC falls
 * back to no-ops outside of Tauri (see src/ipc.ts).
 */
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /.*\.spec\.(ts|tsx)$/,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Run serially: the dev server is a single process shared by all workers and
  // the UI is one user's session — parallel workers caused cold-start
  // contention and flaky 30s timeouts on app load.
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  // Start the Vite dev server before tests and stop it afterwards. The dev
  // server is configured to listen on port 3000 (see vite.config.ts).
  webServer: {
    command: 'npm run dev',
    port: 3000,
    timeout: 120000,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
