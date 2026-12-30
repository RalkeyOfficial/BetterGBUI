import { test as base, chromium, type BrowserContext, type Page } from '@playwright/test';
import { join } from 'node:path';
import { SITE, startServer, type FakeSite } from '../fixtures/server.ts';

export { expect } from '@playwright/test';
export { SITE };

const EXTENSION = join(import.meta.dirname, '../../.output/chrome-mv3-test');

interface PerTest {
  page: Page;
  server: FakeSite;
}
interface PerWorker {
  browserWithExtension: BrowserContext;
  site: FakeSite;
}

export const test = base.extend<PerTest, PerWorker>({
  site: [
    async ({}, use) => {
      const site = await startServer();
      await use(site);
      await site.close();
    },
    { scope: 'worker' },
  ],
  browserWithExtension: [
    async ({}, use) => {
      const context = await chromium.launchPersistentContext('', {
        channel: 'chromium',
        baseURL: SITE,
        viewport: { width: 1440, height: 900 },
        args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
      });
      context.setDefaultTimeout(5_000);
      await use(context);
      await context.close();
    },
    { scope: 'worker' },
  ],
  server: async ({ site }, use) => {
    site.reset();
    await use(site);
  },
  page: async ({ browserWithExtension, server: _ }, use) => {
    const page = await browserWithExtension.newPage();
    await use(page);
    await page.close();
  },
});
