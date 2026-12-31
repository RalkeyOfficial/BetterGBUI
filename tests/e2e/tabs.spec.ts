import type { Page } from '@playwright/test';
import { FULL, fullMod } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, fixture, quiet, SITE, test as base } from './extension';

/** Another tab of the same browser. */
const test = base.extend<{ other: Page }>({
  other: async ({ browserWithExtension }, use) => {
    const other = await browserWithExtension.newPage();
    await use(other);
    await other.close();
  },
});
const view = (page: Page) => page.locator('bgbui-view');
const bar = (page: Page) => page.locator('bgbui-bar');
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'commit' });
const games = (server: FakeSite, ...names: string[]) => {
  const config = fixture('Member/UiConfig');
  server.set('Member/UiConfig', { body: { ...config, _aSubscribedGames: names.map((name, i) => ({ ...config._aSubscribedGames[0], _idRow: i + 1, _sName: name })) } });
};

for (const [kind, path] of [['one of our pages', '/games'], ["a page of GameBanana's", '/apps/123']] as const) {
  test(`a game you follow stands among your games in another tab, on ${kind}`, async ({ page, other, server }) => {
    games(server, 'Celeste');
    await open(other, path);
    await open(page, '/games/1');
    await expect(view(page).getByRole('button', { name: 'Subscribe', exact: true })).toBeVisible();
    await quiet(server);
    games(server, 'Celeste', 'Sonic');
    await view(page).getByRole('button', { name: 'Subscribe', exact: true }).click();
    await expect(view(page).getByRole('button', { name: 'Subscribed' })).toBeVisible();
    await bar(other).getByRole('button', { name: 'My games' }).click();
    await expect(bar(other).getByRole('link', { name: 'Sonic' }).first()).toBeVisible();
  });
}

test('a like shows on the same post in another tab', async ({ page, other, server }) => {
  const like = (tab: Page) => view(tab).locator('.post-head').getByRole('button', { name: /^Like/ });
  await open(page, `/mods/${FULL}`);
  await open(other, `/mods/${FULL}`);
  await expect(like(other)).toContainText('440');
  await expect(like(page)).toContainText('440');
  await quiet(server);
  server.set(`Mod/${FULL}/Like`, { body: { _nLikeCount: 441 } });
  server.set(`Mod/${FULL}/ProfilePage`, { body: fullMod(FULL, { _nLikeCount: 441, _bAccessorHasLiked: true }) });
  await like(page).click();
  await expect(like(other)).toContainText('441');
  await expect(like(other)).toHaveAttribute('aria-pressed', 'true');
  expect(server.count(`Mod/${FULL}/ProfilePage`)).toBe(3);
  await quiet(server);
  expect(await page.evaluate(() => localStorage.getItem('bgbui:old'))).toBeNull();
});

test('after another login elsewhere nothing of the one before shows on the next page', async ({ page, other, server }) => {
  await open(other, '/games');
  await expect(bar(other).getByRole('button', { name: /^Your account/ })).toBeVisible();
  await open(page, '/games');
  await quiet(server);
  asGuest(server);
  await page.reload({ waitUntil: 'commit' });
  await expect(bar(other).getByRole('button', { name: /^Your account/ })).toHaveCount(0);
  await expect(bar(other).getByRole('link', { name: 'Log in' })).toHaveAttribute('href', `${SITE}/members/account/login`);
  await quiet(server);
  const before = server.hits.length;
  await quiet(server);
  expect(server.hits.length).toBe(before);
});

test('Log out in one tab is seen in the other', async ({ page, other, server }) => {
  await open(other, '/games');
  await expect(bar(other).getByRole('button', { name: /^Your account/ })).toBeVisible();
  await open(page, '/games');
  await quiet(server);
  await bar(page).getByRole('button', { name: /^Your account/ }).click();
  asGuest(server);
  await bar(page).getByRole('link', { name: 'Log out' }).click();
  await expect(bar(page).getByRole('link', { name: 'Log in' })).toBeVisible();
  await expect(bar(other).getByRole('link', { name: 'Log in' })).toBeVisible();
});
