import type { Page } from '@playwright/test';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const bar = (page: Page) => page.locator('bgbui-bar');
const tiles = (page: Page) => view(page).getByRole('article');
const term = (page: Page) => view(page).getByRole('searchbox', { name: 'Search term' });
const chip = (page: Page, name: string | RegExp) => view(page).getByRole('navigation', { name: 'Section' }).getByRole('link', { name });
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'commit' });
const RESULTS = 'Util/Search/Results';
const asked = (server: FakeSite) => server.hits.filter((h) => h.path === RESULTS).map((h) => Object.fromEntries(new URLSearchParams(h.query)));

test('the bar has a button that searches', async ({ page }) => {
  await page.goto('/apps/123');
  await bar(page).getByRole('searchbox').fill('sonic');
  await bar(page).getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(`${SITE}/search?_sSearchString=sonic`);
  await expect(term(page)).toHaveValue('sonic');
  await bar(page).getByRole('searchbox').fill('tails');
  await bar(page).getByRole('searchbox').press('Enter');
  await expect(term(page)).toHaveValue('tails');
  await page.goBack({ waitUntil: 'commit' });
  await expect(term(page)).toHaveValue('sonic');
});

test('results per section, with matching games first', async ({ page, server }) => {
  await open(page, '/search?_sSearchString=sonic');
  await expect(view(page).getByText('45 results for "sonic"')).toBeVisible();
  await expect(chip(page, 'Any')).toHaveAttribute('aria-current', 'page');
  await expect(view(page).getByRole('navigation', { name: 'Section' }).getByRole('link')).toHaveText(['Any', 'Games2', 'Members3', 'Mods40']);
  await expect(view(page).getByRole('region', { name: 'Games' }).getByRole('link', { name: 'Game 1' })).toBeVisible();
  await expect(tiles(page).first()).toContainText('Mod 1');
  await chip(page, /^Members/).click();
  await expect(page).toHaveURL(`${SITE}/search?_sSearchString=sonic&_sModelName=Member`);
  await expect(view(page).getByRole('link', { name: 'Member 1', exact: true })).toBeVisible();
  await expect(view(page).getByRole('region', { name: 'Games' })).toHaveCount(0);
  await expect(chip(page, /^Mods/)).toBeVisible();
  await page.reload({ waitUntil: 'commit' });
  await expect(chip(page, /^Mods 40|^Mods40/)).toBeVisible();
  expect(asked(server)[0]).toEqual({
    _sSearchString: 'sonic', _sOrder: 'best_match', _csvFields: 'name,description,article,attribs,studio,owner,credits', _nPage: '1',
  });
});

test('search within one game', async ({ page, server }) => {
  await open(page, '/search?_sSearchString=sonic');
  await view(page).getByRole('combobox', { name: 'Game', exact: true }).fill('fron');
  await view(page).getByRole('option', { name: 'Sonic Frontiers' }).click();
  await view(page).getByRole('combobox', { name: 'Section' }).selectOption('Mods');
  await view(page).getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(`${SITE}/search?_sSearchString=sonic&_sModelName=Mod&_idGameRow=1`);
  await expect(view(page).getByText('in Mods, only for Sonic Frontiers')).toBeVisible();
  expect(asked(server).filter((q) => q._sModelName === 'Mod').at(-1)).toMatchObject({ _idGameRow: '1' });
  await expect(view(page).locator('.artwork')).toBeVisible();
  await page.reload({ waitUntil: 'commit' });
  await expect(view(page).getByRole('combobox', { name: 'Game', exact: true })).toHaveValue('Sonic Frontiers');
  await view(page).getByRole('link', { name: 'Search in all games' }).click();
  await expect(view(page).getByRole('combobox', { name: 'Game', exact: true })).toHaveValue('');
  await expect(view(page).locator('.artwork')).toHaveCount(0);
});

test('a chosen game can be taken away', async ({ page }) => {
  await open(page, '/search?_sSearchString=sonic&_idGameRow=1');
  await view(page).getByRole('button', { name: 'Any game' }).click();
  await view(page).getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(`${SITE}/search?_sSearchString=sonic`);
});

test('order and where to look', async ({ page, server }) => {
  await open(page, '/search?_sSearchString=sonic');
  await view(page).getByRole('button', { name: 'Options' }).click();
  await view(page).getByLabel('Order').selectOption('Newest');
  await view(page).getByLabel('Credits').uncheck();
  await expect.poll(() => asked(server).filter((q) => !q._sModelName).at(-1)).toMatchObject({ _sOrder: 'date', _csvFields: 'name,description,article,attribs,studio,owner' });
  await expect(page).toHaveURL(/_sOrder=date/);
});

test('nothing found, nothing asked and too short', async ({ page, server }) => {
  await open(page, '/search?_sSearchString=nothing&_idGameRow=1');
  await expect(view(page).getByText('Nothing found. Try another word, or search in all games.')).toBeVisible();
  await expect(view(page).getByText('0 results for "nothing"')).toBeVisible();
  await open(page, '/search');
  await expect(view(page).getByText('Search for mods, games, members')).toBeVisible();
  server.hits.length = 0;
  await open(page, '/search?_sSearchString=x');
  await expect(view(page).getByText('Type at least two letters.')).toBeVisible();
  expect(server.count(RESULTS)).toBe(0);
});

test('a term is only ever text', async ({ page }) => {
  await open(page, `/search?_sSearchString=${encodeURIComponent('<img src=x onerror=alert(1)>&_sOrder=date')}`);
  await expect(view(page).getByText('results for "<img src=x onerror=alert(1)>&_sOrder=date"')).toBeVisible();
});

test('a search that fails opens the original', async ({ page, server }) => {
  server.set(RESULTS, { status: 500 });
  await open(page, '/search?_sSearchString=sonic');
  await expect(page.locator('bgbui-original').getByText('BetterGBUI could not show this page')).toBeVisible();
});

for (const width of [1440, 900, 360]) {
  test(`search fits at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page, '/search?_sSearchString=sonic');
    await view(page).getByRole('button', { name: 'Options' }).click();
    await view(page).getByRole('combobox', { name: 'Game', exact: true }).click();
    await expect(view(page).getByRole('listbox', { name: 'Game' }).getByRole('option').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('options keep what was typed but not searched for yet', async ({ page }) => {
  await open(page, '/search');
  const term = view(page).getByRole('searchbox', { name: 'Search term' });
  await term.fill('sonic');
  await view(page).getByLabel('Section', { exact: true }).selectOption('Sound');
  await view(page).getByRole('button', { name: 'Options' }).click();
  await view(page).getByLabel('Order').selectOption('Newest');
  await view(page).getByLabel('Credits').uncheck();
  await expect(page).toHaveURL(/_sOrder=date/);
  await expect(page).toHaveURL(/_csvFields/);
  await expect(term).toHaveValue('sonic');
  await expect(view(page).getByLabel('Section', { exact: true })).toHaveValue('Sound');
});

test('a member between other results has their picture', async ({ page, server }) => {
  server.set('Util/Search/Results', {
    body: { _aRecords: [{ _idRow: 7, _sModelName: 'Member', _sName: 'Ann', _sProfileUrl: `${SITE}/members/7`, _sInitialVisibility: 'show', _aPreviewContent: { identity: { _sBannerUrl: '', _sIconUrl: `${SITE}/pictures/ann.png` } } }] },
  });
  await open(page, '/search?_sSearchString=ann');
  await expect(view(page).getByRole('article').locator('img')).toHaveAttribute('src', `${SITE}/pictures/ann.png`);
});

test('every section GameBanana can search is a choice', async ({ page }) => {
  await page.goto('/search', { waitUntil: 'commit' });
  const section = page.locator('bgbui-view').getByRole('combobox', { name: 'Section' });
  for (const name of ['Apps', 'Articles', 'Initiatives']) await expect(section.getByRole('option', { name, exact: true })).toHaveCount(1);
});
