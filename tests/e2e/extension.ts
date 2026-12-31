import { test as base, chromium, type BrowserContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PORT, SITE, startServer, type FakeSite } from '../fixtures/server.ts';

export { expect } from '@playwright/test';
export { SITE };

// The extension is built for one address. Behind it, every worker has a fake site of its own.
const portOf = (worker: number) => PORT + 1 + worker;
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
    async ({}, use, { parallelIndex }) => {
      const site = await startServer(portOf(parallelIndex));
      await use(site);
      await site.close();
    },
    { scope: 'worker' },
  ],
  browserWithExtension: [
    async ({}, use, { parallelIndex }) => {
      const context = await chromium.launchPersistentContext('', {
        channel: 'chromium',
        baseURL: SITE,
        viewport: { width: 1440, height: 900 },
        args: [
          `--host-resolver-rules=MAP localhost:${PORT} 127.0.0.1:${portOf(parallelIndex)}, MAP *.localhost:${PORT} 127.0.0.1:${portOf(parallelIndex)}, MAP gamebanana.com ~NOTFOUND, MAP *.gamebanana.com ~NOTFOUND`,
          `--disable-extensions-except=${EXTENSION}`,
          `--load-extension=${EXTENSION}`,
        ],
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

/** A copy of a made-up answer, to change before giving it to `server.set`. */
export const fixture = (path: string): any =>
  JSON.parse(readFileSync(join(import.meta.dirname, `../fixtures/api/${path}.json`), 'utf8'));

export const asGuest = (server: FakeSite): void => server.set('Member/UiConfig', { body: fixture('Member/UiConfig.guest') });

/** Waits until nothing has been asked for a moment. */
export async function quiet(server: FakeSite): Promise<void> {
  for (let before = -1; before !== server.hits.length; ) {
    before = server.hits.length;
    await new Promise((done) => setTimeout(done, 300));
  }
}

/** Texts with less than 4.5 to 1 between them and what is behind them. */
export function faint(root: Element): string[] {
  const read = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
  const light = (color: number[]) => {
    const [r, g, b] = color.map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  return [...root.querySelectorAll('*')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).flatMap((e) => {
    let behind: Element | null = e;
    while (behind && (read(getComputedStyle(behind).backgroundColor)[3] ?? 1) < 1) behind = behind.parentElement ?? ((behind.getRootNode() as ShadowRoot).host || null);
    const [a, b] = [read(getComputedStyle(e).color), behind ? read(getComputedStyle(behind).backgroundColor) : [26, 26, 26]].map((c) => light(c.slice(0, 3)));
    const ratio = (Math.max(a!, b!) + 0.05) / (Math.min(a!, b!) + 0.05);
    return ratio < 4.5 ? [`${e.textContent!.trim()}: ${ratio.toFixed(1)}`] : [];
  });
}
