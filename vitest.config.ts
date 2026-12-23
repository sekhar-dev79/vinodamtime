import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: [
      'packages/**/*.test.ts',
      'packages/**/*.test.tsx',
      'tests/unit/**/*.test.ts',
      'tests/statistical/**/*.test.ts',
    ],
    exclude: ['**/node_modules/**', '**/dist/**', 'tests/integration/**', 'tests/e2e/**'],
    testTimeout: 30000,
  },
});
