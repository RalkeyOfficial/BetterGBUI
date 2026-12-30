import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 15_000,
  expect: { timeout: 4_000 },
  reporter: 'line',
});
