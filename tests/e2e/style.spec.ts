import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, fixture, test } from './extension';

const FONT = readFileSync(join(import.meta.dirname, '../../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2'));
const FILES = 'http://files.localhost:47200';
const heading = (page: Page) => page.locator('bgbui-view').getByRole('heading', { level: 1 });
const open = (page: Page, path = '/members/2') => page.goto(path, { waitUntil: 'commit' });

/** Gives one member a style. */
function dress(server: FakeSite, id: number, css: string, more: object = {}): void {
  server.set('Member/UiConfig', (query) =>
    query.get('_sUrl') === `/members/${id}` ? { body: { ...fixture('Member/UiConfig'), _sUberstyleUrl: `${FILES}/style-${id}.css` } } : undefined,
  );
  server.set(`/style-${id}.css`, { body: css, ...more });
}

test('a style is read as the browser applies it, with its fonts', async ({ page, server }) => {
  server.set('/css/Profile.css', { body: 'h1 { color: white } #PageTitle { font-family: serif }' });
  server.set('/more.css', { body: '@font-face { font-family: Halo; src: url(http://cache1.localhost:47200/halo.woff2) }' });
  server.set('/halo.woff2', { body: FONT });
  dress(server, 2, `@import url(more.css); #Headline h1 { color: rgb(120, 230, 90); font-family: "Halo" }`);
  await open(page);
  await expect(heading(page)).toHaveCSS('color', 'rgb(120, 230, 90)');
  await expect(heading(page)).toHaveCSS('font-family', /^"Their Halo", Halo, Geist/);
  await expect.poll(() => server.count('cache1.localhost/halo.woff2')).toBeGreaterThan(0);
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('the name does not wait for a style that never answers', async ({ page, server }) => {
  dress(server, 2, 'h1 { color: red }', { delayMs: 20_000 });
  await open(page);
  await expect(heading(page)).toHaveText('Maker 2', { timeout: 2000 });
  await expect(page.locator('iframe')).toHaveCount(1);
  await expect(page.locator('iframe')).toHaveCount(0, { timeout: 8000 });
});

test('a member without a style has nothing read', async ({ page, server }) => {
  await open(page);
  await expect(heading(page)).toHaveText('Maker 2');
  await page.waitForTimeout(300);
  expect(server.hits.filter((hit) => hit.path.startsWith('files.localhost'))).toEqual([]);
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('the copy cannot run scripts or be reached with the keyboard', async ({ page, server }) => {
  dress(server, 2, 'h1 { color: red }', { delayMs: 1500 });
  await open(page);
  const frame = page.locator('iframe');
  await expect(frame).toHaveAttribute('sandbox', 'allow-same-origin');
  await expect(frame).toHaveAttribute('aria-hidden', 'true');
  expect(await frame.evaluate((e: HTMLElement) => e.inert)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
