import { defineConfig } from 'vite';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/tcp-agent-harness.test.ts'],
  },
  resolve: {
    alias: {
      '@': '/src',
    },
  },
});
