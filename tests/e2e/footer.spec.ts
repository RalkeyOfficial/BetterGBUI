import type { Page } from '@playwright/test';
import { record } from '../fixtures/lists.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const tiles = (page: Page) => view(page).getByRole('article');
const footer = (page: Page) => view(page).getByRole('contentinfo');
const more = (page: Page) => view(page).getByRole('button', { name: 'Show more' });
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'commit' });
const toEnd = (page: Page) => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

/** A list of ten pages. */
const long = (server: FakeSite) =>
  server.set('Mod/Index', (query) => ({
    body: {
      _aMetadata: { _nRecordCount: 150, _nPerpage: 15, _bIsComplete: query.get('_nPage') === '10' },
      _aRecords: Array.from({ length: 15 }, (_, i) => record('Mod', (Number(query.get('_nPage')) - 1) * 15 + i + 100)),
    },
  }));
const scrollUntil = (page: Page, count: number) =>
  expect(async () => {
    await toEnd(page);
    await expect(tiles(page)).toHaveCount(count, { timeout: 200 });
    await expect(more(page)).toBeVisible({ timeout: 200 });
  }).toPass();

test('a long list stops after three pages, so the footer can be reached', async ({ page, server }) => {
  long(server);
  await open(page, '/mods');
  await scrollUntil(page, 45);
  await expect(view(page).getByText('45 of 150 mods')).toBeVisible();
  await toEnd(page);
  await expect(footer(page).getByRole('link', { name: 'Privacy policy' })).toBeInViewport();
  await page.waitForTimeout(400);
  await expect(tiles(page)).toHaveCount(45);
  await more(page).click();
  await scrollUntil(page, 90);
});

test('Show more keeps the keyboard at the first new item', async ({ page, server }) => {
  long(server);
  await open(page, '/mods');
  await scrollUntil(page, 45);
  await more(page).focus();
  await page.keyboard.press('Enter');
  await expect(tiles(page).nth(45).getByRole('link', { name: /Mod 145/ })).toBeFocused();
});

for (const path of ['/', '/games/1', '/?bgbui=settings/account', '/?bgbui=community', '/search'])
  test(`the footer is below ${path}`, async ({ page }) => {
    await open(page, path);
    await expect(footer(page).getByRole('link', { name: 'Site rules' })).toHaveAttribute('href', `${SITE}/rules`);
    await expect(footer(page).getByRole('link', { name: 'Discord' })).toHaveAttribute('rel', 'noreferrer');
    await expect(footer(page).getByRole('link', { name: 'Site rules' })).not.toBeInViewport();
  });

test('All pages has the links itself', async ({ page }) => {
  await open(page, '/?bgbui=all');
  await expect(view(page).getByRole('link', { name: 'Site rules' })).toHaveCount(1);
  await expect(footer(page)).toHaveCount(0);
});

test('the privacy choice opens on the original homepage, also from home', async ({ page }) => {
  await open(page, '/');
  await footer(page).getByRole('link', { name: 'Do not sell my personal information' }).click();
  await expect(page.locator('#PrimaryNav')).toBeAttached();
  await expect(page).toHaveURL(`${SITE}/#ccpa-optout`);
});

for (const width of [360, 900, 1440])
  test(`the footer fits at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page, '/search');
    await expect(footer(page).getByRole('link').first()).toBeAttached();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
