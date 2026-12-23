import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/integration/**/*.test.ts', 'tests/concurrency/**/*.test.ts'],
    testTimeout: 30000,
    fileParallelism: false,
  },
});
