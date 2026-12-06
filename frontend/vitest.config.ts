import { defineConfig } from 'vitest/config';

// Unit tests for pure frontend logic (utils, services, hooks). UI flows stay in Playwright (e2e/).
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'jsdom',
    restoreMocks: true,
  },
});
