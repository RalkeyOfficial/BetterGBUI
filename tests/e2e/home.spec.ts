import type { Page } from '@playwright/test';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const feed = (page: Page) => view(page).getByRole('region', { name: 'Mods and more' });
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'commit' });
const FEED = 'Util/Homepage/Submissions';
const asked = (server: FakeSite, path: string) => server.hits.filter((h) => h.path === path).map((h) => Object.fromEntries(new URLSearchParams(h.query)));

test('home has the picks, games, community and the feed', async ({ page }) => {
  await open(page, '/');
  await expect(page).toHaveTitle('GameBanana');
  const picks = view(page).locator('.picks').getByRole('article');
  await expect(picks).toHaveCount(12);
  await expect(picks.first()).toContainText('Today');
  await expect(picks.first()).toContainText('Genshin Impact, by Maker 201');
  await expect(view(page).getByRole('link', { name: 'All featured' })).toHaveAttribute('href', `${SITE}/mods/featured`);
  await expect(view(page).getByRole('link', { name: /^Genshin Impact 100 mods/ })).toHaveAttribute('href', `${SITE}/games/11`);
  await view(page).getByRole('button', { name: 'Classics' }).click();
  await expect(view(page).getByRole('link', { name: /^Game 21 100 mods/ })).toBeVisible();
  await expect(view(page).getByRole('link', { name: /^Question 300/ })).toBeVisible();
  await expect(view(page).getByRole('link', { name: 'All of the community' })).toHaveAttribute('href', `${SITE}/?bgbui=community`);
  await expect(feed(page).getByRole('article').nth(1)).toContainText('Request 2');
  await expect(view(page).getByText('is where people share mods')).toHaveCount(0);
});

test('the feed can be ordered and narrowed to followed games', async ({ page, server }) => {
  await open(page, '/');
  await feed(page).getByRole('button', { name: 'New' }).click();
  await feed(page).getByLabel('Only games I follow').check();
  await expect.poll(() => asked(server, FEED).at(-1)).toMatchObject({ _sSort: 'new', _bFilterBySubscribedGames: 'true' });
  await page.reload({ waitUntil: 'commit' });
  await expect(feed(page).getByLabel('Only games I follow')).toBeChecked();
  await expect(feed(page).getByRole('button', { name: 'New' })).toHaveAttribute('aria-pressed', 'true');
});

test('hidden games stay hidden until they are shown again', async ({ page, server }) => {
  await open(page, '/');
  await feed(page).getByRole('button', { name: 'Hide games' }).click();
  await feed(page).getByRole('combobox', { name: 'Hide everything of this game' }).fill('gens');
  await feed(page).getByRole('option', { name: 'Genshin Impact' }).click();
  await expect.poll(() => asked(server, FEED).at(-1)).toMatchObject({ _csvGameRowIdExclusions: '11' });
  await expect(feed(page).getByRole('combobox')).toHaveValue('');
  await page.reload({ waitUntil: 'commit' });
  await feed(page).getByRole('button', { name: 'Hide games 1' }).click();
  expect(asked(server, FEED).at(-1)).toMatchObject({ _csvGameRowIdExclusions: '11' });
  await feed(page).getByRole('button', { name: 'Show Genshin Impact again' }).click();
  await expect.poll(() => asked(server, FEED).at(-1)).not.toHaveProperty('_csvGameRowIdExclusions');
});

test('a game is found with the keyboard', async ({ page }) => {
  await open(page, '/');
  const find = view(page).getByRole('combobox', { name: 'Search games' });
  await find.focus();
  await expect(view(page).getByText('My games', { exact: true })).toBeVisible();
  await find.press('Escape');
  await expect(view(page).getByRole('option')).toHaveCount(0);
  await find.pressSequentially('e');
  await expect(view(page).getByRole('option')).toHaveText(['Sonic Frontiers', 'Half-Life 2', 'Celeste', 'Genshin Impact', 'Minecraft']);
  await find.press('ArrowDown');
  await expect(view(page).getByRole('option', { name: 'Half-Life 2' })).toHaveAttribute('aria-selected', 'true');
  await find.press('Enter');
  await expect(page).toHaveURL(`${SITE}/games/2`);
  await expect(view(page).getByRole('heading', { name: 'Half-Life 2' })).toBeVisible();
});

test('the artwork is of another game on every visit', async ({ page }) => {
  const seen = [];
  for (let i = 0; i < 3; i++) {
    await open(page, '/');
    seen.push(await view(page).locator('.artwork').getAttribute('src'));
  }
  expect(seen[1]).not.toBe(seen[0]);
  expect(seen[2]).toBe(seen[0]);
});

test('guests are told what this is', async ({ page, server }) => {
  asGuest(server);
  await open(page, '/');
  await expect(view(page).getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', `${SITE}/members/account/signup`);
  await expect(feed(page).getByLabel('Only games I follow')).toHaveCount(0);
});

test('a part that fails does not take the rest with it', async ({ page, server }) => {
  server.set('Util/Homepage/Features', { status: 500 });
  server.set(FEED, { status: 500 });
  await open(page, '/');
  await expect(view(page).getByText('The best of today could not be loaded.')).toBeVisible();
  await expect(feed(page).getByText('This list could not be loaded.')).toBeVisible();
  await expect(view(page).getByRole('link', { name: /^Genshin Impact 100 mods/ })).toBeVisible();
  server.set('Util/Homepage/Features', {});
  await view(page).getByRole('button', { name: 'Try again' }).first().click();
  await expect(view(page).locator('.picks').getByRole('article')).toHaveCount(12);
});

test('home opens the original when nothing works', async ({ page, server }) => {
  for (const path of ['Util/Homepage/Features', 'Util/Homepage/TopGames', 'Util/Homepage/CommunitySpotlight', FEED]) server.set(path, { status: 500 });
  await open(page, '/');
  await expect(page.locator('bgbui-original').getByText('BetterGBUI could not show this page')).toBeVisible();
});

test('all games can be ordered, searched and shown per set', async ({ page, server }) => {
  await open(page, '/games');
  const links = view(page).locator('main').getByRole('link', { name: /^Game / });
  await expect(links.first()).toHaveText('Game 1');
  expect(asked(server, 'Game/Index')[0]).toMatchObject({ _sSort: 'Game_MostSubmissions' });
  await view(page).getByLabel('Order').selectOption('Oldest');
  await expect.poll(() => asked(server, 'Game/Index').at(-1)).toMatchObject({ _sSort: 'Generic_Oldest' });
  await view(page).getByRole('searchbox', { name: 'Search games' }).fill('game 12');
  await expect(links).toHaveCount(1);
  await view(page).getByRole('button', { name: 'Trending' }).click();
  await expect(view(page).getByRole('searchbox', { name: 'Search games' })).toHaveValue('');
  await expect(view(page).getByRole('link', { name: 'Genshin Impact 100 mods' })).toBeVisible();
  await expect(page).toHaveURL(/set=Trending/);
  await expect(view(page).getByRole('link', { name: 'Add a game' })).toHaveAttribute('href', `${SITE}/games/add`);
});

test('games are found by their short name', async ({ page, server }) => {
  server.set('Util/Game/NameMatch', { body: { _aRecords: [{ _idRow: 9, _sName: "Friday Night Funkin'", _sProfileUrl: `${SITE}/games/9`, _sIconUrl: '' }] } });
  await open(page, '/games?_aFilters[Generic_Name]=contains,fnf');
  await expect(view(page).getByRole('link', { name: "Friday Night Funkin'" })).toBeVisible();
});

test('featured per section', async ({ page, server }) => {
  await open(page, '/mods/featured');
  await expect(view(page).getByRole('heading', { name: 'Best of GameBanana' })).toBeVisible();
  await expect(view(page).locator('.picks').getByRole('article')).toHaveCount(12);
  await view(page).getByRole('navigation', { name: 'Featured' }).getByRole('link', { name: 'Sounds' }).click();
  await expect(page).toHaveURL(`${SITE}/sounds/featured`);
  await expect(view(page).getByRole('button', { name: 'Play Sound 1', exact: true })).toBeVisible();
  expect(asked(server, 'Util/List/Featured').at(-1)).toMatchObject({ _sModelName: 'Sound' });
  await view(page).getByRole('button', { name: 'Most liked' }).click();
  await expect.poll(() => asked(server, 'Sound/Index').at(-1)).toMatchObject({ _sSort: 'Generic_MostLiked', '_aFilters[Generic_WasFeatured]': 'true' });
});

for (const width of [1440, 900, 360]) {
  test(`home, games and featured fit at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/', '/games', '/mods/featured']) {
      await open(page, path);
      await expect(view(page).getByRole('heading').first()).toBeVisible();
      await page.waitForTimeout(400);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
}

test('a sensitive game is covered', async ({ page, server }) => {
  await open(page, '/games');
  const show = view(page).getByRole('button', { name: 'Sensitive content, show the picture of Game 3' });
  await expect(show).toBeVisible();
  expect(server.count('/pictures/banner-Game-3.png')).toBe(0);
  await show.click();
  await expect.poll(() => server.count('/pictures/banner-Game-3.png')).toBe(1);
});

test('nothing moves down when the artwork arrives', async ({ page, server }) => {
  server.set('Member/UiConfig', (query) => (query.get('_sUrl')?.startsWith('/games/') ? { delayMs: 800 } : undefined));
  await open(page, '/');
  const title = view(page).getByRole('heading', { name: 'Best of GameBanana' });
  await expect(title).toBeVisible();
  const before = (await title.boundingBox())!.y;
  await expect(view(page).locator('.artwork')).toBeVisible();
  expect((await title.boundingBox())!.y).toBe(before);
});

test('featured can be filtered', async ({ page, server }) => {
  await open(page, '/mods/featured');
  await expect(view(page).getByRole('button', { name: 'Latest featured' })).toHaveAttribute('aria-pressed', 'true');
  await view(page).getByRole('button', { name: 'Filters' }).click();
  await expect(view(page).getByLabel('Was featured')).toHaveCount(0);
  await view(page).getByRole('searchbox', { name: 'Search featured mods' }).fill('mod 1');
  await expect.poll(() => asked(server, 'Mod/Index').at(-1)).toMatchObject({
    _sSort: 'Generic_Newest',
    '_aFilters[Generic_Name]': 'contains,mod 1',
    '_aFilters[Generic_WasFeatured]': 'true',
  });
  await expect(view(page).getByRole('button', { name: 'New', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await view(page).getByRole('button', { name: 'Reset' }).click();
  await expect(view(page).getByRole('button', { name: 'Latest featured' })).toHaveAttribute('aria-pressed', 'true');
});
