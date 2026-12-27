import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Serve on a fixed port so E2E tests (Playwright webServer) can connect
  // deterministically. Matches tauri.conf.json devUrl.
  server: {
    port: 3000,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './tests/setup.ts',
    // tests/e2e are Playwright specs (@playwright/test), not vitest tests.
    exclude: ['tests/e2e/**'],
  },
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
});
