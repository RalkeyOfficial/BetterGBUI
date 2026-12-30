import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  // All tests share one fake GameBanana on a fixed port.
  workers: 1,
  timeout: 20_000,
  expect: { timeout: 4_000 },
  reporter: 'line',
});
