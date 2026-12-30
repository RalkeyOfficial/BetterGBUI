import type { Page } from '@playwright/test';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const tabs = (page: Page) => view(page).getByRole('navigation', { name: 'Community' });
const items = (page: Page) => view(page).locator('main > div > ul, main .listing').getByRole('listitem');
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'commit' });
const asked = (server: FakeSite, path: string) => server.hits.filter((h) => h.path === path).map((h) => Object.fromEntries(new URLSearchParams(h.query)));

test('the spotlight has everything, with studios and clubs', async ({ page }) => {
  await open(page, '/?bgbui=community');
  await expect(page).toHaveTitle('Community - GameBanana');
  await expect(items(page)).toHaveCount(11);
  await expect(items(page).first()).toContainText('Question 300');
  const groups = view(page).getByRole('region', { name: 'Studios and clubs' });
  await expect(groups.getByRole('link', { name: 'Studio 50 New studio' })).toHaveAttribute('href', `${SITE}/studios/50`);
  await expect(groups.getByRole('link', { name: 'Club 60 Busy club' })).toBeVisible();
});

test('the menu leads to Community and its tabs', async ({ page, server }) => {
  await page.goto('/apps/123');
  const bar = page.locator('bgbui-bar');
  await bar.getByRole('button', { name: 'Browse' }).click();
  await expect(bar.getByRole('group', { name: 'Browse' }).getByRole('link')).toHaveText(['Mods', 'Games', 'Best of GameBanana', 'Community', 'All pages']);
  await bar.getByRole('link', { name: 'Community' }).click();
  await tabs(page).getByRole('link', { name: 'Threads' }).click();
  await expect(page).toHaveURL(`${SITE}/threads`);
  await expect(page).toHaveTitle('Threads - GameBanana');
  await expect(items(page).first()).toContainText('Thread 1');
  await expect(items(page).first()).toContainText('by Maker 1');
  await expect(view(page).getByRole('link', { name: 'Add a thread' })).toHaveAttribute('href', `${SITE}/threads/add`);
  await view(page).getByRole('button', { name: 'Most liked' }).click();
  await expect.poll(() => asked(server, 'Thread/Index').at(-1)).toMatchObject({ _sSort: 'Generic_MostLiked' });
  await tabs(page).getByRole('button', { name: 'More' }).click();
  await tabs(page).getByRole('link', { name: 'Ideas' }).click();
  await expect(page).toHaveURL(`${SITE}/ideas`);
  await expect(tabs(page).getByRole('button', { name: 'Ideas, more sections' })).toBeVisible();
  await expect(items(page).first()).toContainText('Idea 1');
  await expect(view(page).getByRole('link', { name: 'Add an idea' })).toBeVisible();
});

test('latest replies can be narrowed down and grow', async ({ page, server }) => {
  await page.setViewportSize({ width: 900, height: 300 });
  await open(page, '/discussions');
  await expect(items(page)).toHaveCount(20);
  await expect(items(page).first()).toContainText('Mod 1Maker 1 Reply 1 & more');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(items(page)).toHaveCount(25);
  await view(page).getByRole('navigation', { name: 'Section' }).getByRole('link', { name: 'Bugs' }).click();
  await expect(page).toHaveURL(`${SITE}/discussions?_sModelName=Bug`);
  await expect(items(page).first()).toContainText('Bug 1');
  await expect.poll(() => asked(server, 'Util/Generic/Discussions').at(-1)).toMatchObject({ _sModelName: 'Bug' });
});

test('studios and clubs show their banners', async ({ page }) => {
  await open(page, '/studios');
  await expect(items(page).first().getByRole('link')).toHaveAttribute('href', `${SITE}/studios/1`);
  await expect(items(page).first()).toContainText('by Maker 1');
});

test('sensitive pictures are covered here too', async ({ page, server }) => {
  await open(page, '/questions');
  const show = view(page).getByRole('button', { name: 'Sensitive content, show the picture of Question 3' });
  await show.click();
  await expect(show).toHaveCount(0);
  await expect.poll(() => server.count('/pictures/Question-3-530.png')).toBe(1);
});

test('a spotlight that fails opens the original', async ({ page, server }) => {
  server.set('Util/Homepage/CommunitySpotlight', { status: 500 });
  await open(page, '/?bgbui=community');
  await expect(page.locator('bgbui-original').getByText('BetterGBUI could not show this page')).toBeVisible();
});

for (const width of [1440, 900, 360]) {
  test(`community fits at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/?bgbui=community', '/discussions', '/jams', '/clubs']) {
      await open(page, path);
      await expect(items(page).first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
}

test('a sensitive banner is only shown after a click', async ({ page, server }) => {
  await open(page, '/studios');
  await expect.poll(() => server.count('/pictures/banner-Studio-2.png')).toBe(1);
  const show = view(page).getByRole('button', { name: 'Sensitive content, show the picture of Studio 3' });
  await expect(show).toBeVisible();
  await expect(view(page).getByRole('link', { name: /Studio 3/ }).first()).toHaveAttribute('href', `${SITE}/studios/3`);
  expect(server.count('/pictures/banner-Studio-3.png')).toBe(0);
  await show.click();
  await expect.poll(() => server.count('/pictures/banner-Studio-3.png')).toBe(1);
  await expect(show).toHaveCount(0);
});

test('studios and clubs in the spotlight, which GameBanana does not mark, are not covered', async ({ page, server }) => {
  await open(page, '/?bgbui=community');
  await expect(view(page).getByRole('link', { name: /Studio 50/ })).toBeVisible();
  await view(page).getByRole('link', { name: /Studio 50/ }).scrollIntoViewIfNeeded();
  await expect.poll(() => server.count('/pictures/banner-Studio-50.png')).toBe(1);
});

test('narrowed down replies keep their title', async ({ page }) => {
  await open(page, '/discussions');
  await expect(page).toHaveTitle('Latest replies - GameBanana');
  await view(page).getByRole('navigation', { name: 'Section' }).getByRole('link', { name: 'Bugs' }).click();
  await expect(items(page).first()).toContainText('Bug 1');
  await expect(page).toHaveTitle('Latest replies - GameBanana');
});

test('a reply without a date says nothing about it', async ({ page, server }) => {
  server.set('Util/Generic/Discussions', {
    body: { _aRecords: [{ _aPost: { _idRow: 1, _sText: 'Hi' }, _aSubmission: { _idRow: 1, _sModelName: 'Mod', _sName: 'Old', _sProfileUrl: `${SITE}/mods/1`, _sInitialVisibility: 'show' } }] },
  });
  await open(page, '/discussions');
  await expect(items(page).first()).toContainText('Old');
  await expect(items(page).first()).not.toContainText('ago');
});

test('a jam in the spotlight, which GameBanana does not mark, is not covered', async ({ page, server }) => {
  await open(page, '/?bgbui=community');
  await expect(view(page).getByRole('link', { name: /Jam 310/ })).toBeVisible();
  await expect(view(page).getByRole('button', { name: /Jam 310/ })).toHaveCount(0);
  await view(page).getByRole('link', { name: /Jam 310/ }).scrollIntoViewIfNeeded();
  await expect.poll(() => server.hits.some((h) => h.path.startsWith('/pictures/Jam-310-'))).toBe(true);
});

test('a kind of post in the address is always one of the choices', async ({ page }) => {
  const chosen = view(page).getByRole('navigation', { name: 'Section' }).locator('[aria-current]');
  await open(page, '/discussions?_sModelName=Script');
  await expect(chosen).toHaveText('Scripts');
  await open(page, '/discussions?_sModelName=Review');
  await expect(chosen).toHaveText('Reviews');
});
