import type { Page } from '@playwright/test';
import { gamePage, record } from '../fixtures/lists.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, quiet, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const tiles = (page: Page) => view(page).getByRole('article');
const tabs = (page: Page) => view(page).getByRole('navigation', { name: 'Sonic Frontiers' });
const crumbs = (page: Page) => view(page).getByRole('navigation', { name: 'Breadcrumbs' }).getByRole('link');
const categories = (page: Page) => view(page).getByRole('navigation', { name: 'Categories' });
const order = (page: Page, name: string) => view(page).getByRole('group', { name: 'Order' }).getByRole('button', { name, exact: true });
const best = (page: Page) => view(page).getByRole('region', { name: 'Best of Sonic Frontiers' });
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'commit' });
const asked = (server: FakeSite, path: string) => server.hits.filter((h) => h.path === path).map((h) => Object.fromEntries(new URLSearchParams(h.query)));

test('a game shows its head, tabs and mods', async ({ page, server }) => {
  await open(page, '/games/1');
  await expect(view(page).getByRole('heading', { name: 'Sonic Frontiers' })).toBeVisible();
  await expect(view(page).getByText('1,234 subscribers')).toBeVisible();
  await expect(page).toHaveTitle('Sonic Frontiers - GameBanana');
  await expect(crumbs(page)).toHaveText(['Games', 'Sonic Frontiers', 'Mods']);
  await expect(tabs(page).getByRole('link')).toHaveText(['Mods34', 'Questions100', 'Requests200', 'Sounds300', 'Tutorials400', 'WiPs500', 'Get started', 'About']);
  await expect(tabs(page).getByRole('link', { name: /^Mods/ })).toHaveAttribute('aria-current', 'page');
  await expect(tiles(page).first()).toContainText('Mod 1');
  await expect(tiles(page).first()).toContainText('Skins, by Maker 1');
  expect(asked(server, 'Game/1/Subfeed').slice(0, 1)).toEqual([{ _sSort: 'default', _nPage: '1', _csvModelInclusions: 'Mod' }]);
});

test('"Mods only" can be turned off', async ({ page, server }) => {
  await open(page, '/games/1');
  await expect(tiles(page).nth(1)).toContainText('Mod 2');
  await view(page).getByLabel('Mods only').uncheck();
  await expect(tiles(page).nth(1)).toContainText('Request 2');
  await expect(page).toHaveURL(`${SITE}/games/1?kinds=all`);
  expect(asked(server, 'Game/1/Subfeed').at(-1)).not.toHaveProperty('_csvModelInclusions');
});

test('Trending gives way to New when a filter is on', async ({ page, server }) => {
  await open(page, '/games/1');
  await expect(order(page, 'Trending')).toHaveAttribute('aria-pressed', 'true');
  await view(page).getByRole('button', { name: 'Filters' }).click();
  await view(page).getByLabel('Was featured').check();
  await expect(order(page, 'New')).toHaveAttribute('aria-pressed', 'true');
  await expect(order(page, 'Trending')).toHaveCount(0);
  await expect(best(page)).toHaveCount(0);
  await expect.poll(() => asked(server, 'Mod/Index').at(-1)).toMatchObject({ _sSort: 'Generic_Newest', '_aFilters[Generic_Game]': '1' });
  await view(page).getByRole('button', { name: 'Reset' }).click();
  await expect(order(page, 'Trending')).toHaveAttribute('aria-pressed', 'true');
});

test('a search in the name keeps Trending', async ({ page, server }) => {
  await open(page, '/games/1');
  await view(page).getByRole('searchbox', { name: 'Search mods' }).fill('mod 2');
  await expect(tiles(page)).toHaveCount(11);
  await expect(order(page, 'Trending')).toHaveAttribute('aria-pressed', 'true');
  expect(asked(server, 'Game/1/Subfeed').at(-1)).toMatchObject({ _sName: 'mod 2' });
});

test('categories open three levels deep', async ({ page, server }) => {
  await open(page, '/games/1');
  const column = categories(page);
  await column.getByRole('link', { name: 'Skins 25' }).click();
  await expect(page).toHaveURL(`${SITE}/mods/cats/10`);
  await expect(crumbs(page)).toHaveText(['Games', 'Sonic Frontiers', 'Mods', 'Skins']);
  await expect(page).toHaveTitle('Skins - Sonic Frontiers - GameBanana');
  await expect(column.getByRole('link', { name: 'Maps' })).toHaveCount(0);
  await expect(best(page)).toHaveCount(0);
  await column.getByRole('link', { name: 'Sonic 12' }).click();
  await column.getByRole('link', { name: 'Classic Sonic 4' }).click();
  await expect(crumbs(page)).toHaveText(['Games', 'Sonic Frontiers', 'Mods', 'Skins', 'Sonic', 'Classic Sonic']);
  await expect(column.getByRole('link', { name: 'Classic Sonic 4' })).toHaveAttribute('aria-current', 'page');
  await expect(column.getByRole('link', { name: 'Report this category' })).toHaveAttribute('href', `${SITE}/support/add?s=ModCategory.30`);
  await expect.poll(() => asked(server, 'Mod/Index').at(-1)).toMatchObject({ '_aFilters[Generic_Category]': '30' });
  await expect(column.getByRole('link', { name: 'Empty' })).toHaveCount(0);
  await column.getByLabel('Show empty').check();
  await expect(column.getByRole('link', { name: 'Empty' })).toBeVisible();
  await column.getByRole('link', { name: 'Skins', exact: true }).click();
  await expect(page).toHaveURL(`${SITE}/mods/cats/10`);
});

test('a deep category can be opened by its address', async ({ page }) => {
  await open(page, '/mods/cats/30');
  await expect(crumbs(page)).toHaveText(['Games', 'Sonic Frontiers', 'Mods', 'Skins', 'Sonic', 'Classic Sonic']);
  await expect(categories(page).getByRole('link', { name: 'All Sonic 12' })).toBeVisible();
});

test('a category is found on every level', async ({ page }) => {
  await open(page, '/games/1');
  await categories(page).getByRole('searchbox', { name: 'Find a category' }).fill('classic');
  const hit = categories(page).getByRole('link', { name: 'Classic Sonic' });
  await expect(hit).toContainText('Skins, Sonic');
  await categories(page).getByRole('searchbox').fill('zzz');
  await expect(categories(page).getByText('No category with this name.')).toBeVisible();
  await categories(page).getByRole('searchbox').fill('classic');
  await hit.click();
  await expect(page).toHaveURL(`${SITE}/mods/cats/30`);
});

test('categories are select fields on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, '/games/1');
  await expect(categories(page)).toBeHidden();
  await view(page).getByLabel('Category', { exact: true }).selectOption('Skins (25)');
  await view(page).getByLabel('Part of Skins').selectOption('Sonic (12)');
  await expect(page).toHaveURL(`${SITE}/mods/cats/20`);
  await view(page).getByLabel('Category', { exact: true }).selectOption('All categories');
  await expect(page).toHaveURL(`${SITE}/games/1`);
});

test('the carousel turns by itself, waits when paused and can be stepped through', async ({ page }) => {
  test.setTimeout(25_000);
  await open(page, '/games/1');
  const chosen = best(page).locator('[aria-pressed="true"]');
  await expect(best(page).getByRole('link', { name: /^Mod 101/ })).toBeVisible();
  await expect(chosen).toHaveText('Today');
  await page.mouse.move(5, 300);
  await expect(chosen).toHaveText('This week', { timeout: 9000 });
  await best(page).getByRole('button', { name: 'Pause' }).click();
  await best(page).getByRole('button', { name: 'Next' }).click();
  await expect(chosen).toHaveText('This month');
  await expect(best(page).getByRole('link', { name: /^Mod 107/ })).toBeInViewport();
  await page.waitForTimeout(8000);
  await expect(chosen).toHaveText('This month');
  await best(page).getByRole('button', { name: 'All time' }).click();
  await best(page).getByRole('button', { name: 'Next' }).click();
  await expect(chosen).toHaveText('Today');
});

test('the carousel waits under the pointer', async ({ page }) => {
  test.setTimeout(20_000);
  await open(page, '/games/1');
  await best(page).getByRole('link', { name: /^Mod 101/ }).hover();
  await page.waitForTimeout(8000);
  await expect(best(page).locator('[aria-pressed="true"]')).toHaveText('Today');
});

test('Subscribe asks once and can be undone', async ({ page, server }) => {
  await open(page, '/games/1');
  await view(page).getByRole('button', { name: 'Subscribe', exact: true }).click();
  await expect(view(page).getByRole('button', { name: 'Subscribed' })).toHaveAttribute('aria-pressed', 'true');
  await expect(view(page).getByText('1,235 subscribers')).toBeVisible();
  expect(server.count('Game/1/Subscription/Add', 'POST')).toBe(1);
  await view(page).getByRole('button', { name: 'Subscribed' }).click();
  await expect(view(page).getByRole('button', { name: 'Subscribe', exact: true })).toBeVisible();
  expect(server.count('Subscription/99', 'DELETE')).toBe(1);
});

test('a failed Subscribe says so', async ({ page, server }) => {
  server.set('Game/1/Subscription/Add', { status: 500 });
  await open(page, '/games/1');
  await view(page).getByRole('button', { name: 'Subscribe', exact: true }).click();
  await expect(view(page).getByText('GameBanana gave no answer, so it may have worked')).toBeVisible();
  await expect(view(page).getByRole('button', { name: 'Subscribe', exact: true })).toBeEnabled();
});

test('Subscribe sends guests to the login page', async ({ page, server }) => {
  asGuest(server);
  await open(page, '/games/1');
  await view(page).getByRole('button', { name: 'Subscribe', exact: true }).click();
  await expect(page).toHaveURL(`${SITE}/members/account/login`);
  expect(server.count('Game/1/Subscription/Add', 'POST')).toBe(0);
});

test('the upload menu has every section', async ({ page }) => {
  await open(page, '/games/1');
  await view(page).getByRole('button', { name: 'Upload for this game' }).click();
  const menu = view(page).getByRole('group', { name: 'Upload for this game' });
  await expect(menu.getByRole('link')).toHaveCount(19);
  await expect(menu.getByRole('link', { name: 'Tutorial' })).toHaveAttribute('href', `${SITE}/tuts/add?gameid=1`);
  await expect(menu.getByRole('link', { name: 'Category missing? Add one' })).toHaveAttribute('href', `${SITE}/modcats/add?gameid=1`);
});

test('More holds the other sections', async ({ page }) => {
  await open(page, '/games/1');
  await tabs(page).getByRole('button', { name: 'More' }).click();
  const more = tabs(page).getByRole('group', { name: 'More' });
  await expect(more.getByRole('link')).toHaveText(['Latest replies', 'Collections', 'Featured', 'Blogs700', 'Threads600', 'Exchange points for games']);
  await more.getByRole('link', { name: 'Threads' }).click();
  await expect(page).toHaveURL(`${SITE}/threads/games/1`);
  await expect(tabs(page).getByRole('button', { name: 'Threads, more sections' })).toBeVisible();
  await expect(view(page).getByRole('listitem').first()).toContainText('Thread 1');
  await expect(categories(page)).toHaveCount(0);
});

test('Get started has the welcome, guides, mod manager and rules', async ({ page }) => {
  await open(page, '/games/rules/1');
  await expect(tabs(page).getByRole('link', { name: 'Get started' })).toHaveAttribute('aria-current', 'page');
  await expect(view(page).getByText('Welcome to the hedgehog!')).toBeVisible();
  await expect(view(page).getByRole('link', { name: /^Tutorial 1/ })).toBeVisible();
  await expect(view(page).getByRole('link', { name: 'HedgeModManager' })).toHaveAttribute('href', `${SITE}/tools/1`);
  await view(page).getByText('No stolen mods').click();
  await expect(view(page).getByText('Ask the maker first.')).toBeVisible();
  await expect(page).toHaveTitle('Get started - Sonic Frontiers - GameBanana');
});

test('About has the details, managers and what is going on', async ({ page, server }) => {
  server.set('Game/1/CommunitySpotlight', { status: 500 });
  await open(page, '/?bgbui=game/1/about');
  await expect(view(page).getByText('8 November 2022')).toBeVisible();
  await expect(view(page).getByRole('link', { name: 'example.com' })).toHaveAttribute('href', 'https://example.com/sonic');
  await expect(view(page).getByRole('link', { name: /^Maker 7/ })).toContainText('Senior');
  await expect(view(page).getByText('This part could not be loaded.')).toBeVisible();
  server.set('Game/1/CommunitySpotlight', {});
  await view(page).getByRole('button', { name: 'Try again' }).click();
  await expect(view(page).getByRole('link', { name: /^Question 300/ })).toBeVisible();
  await expect(view(page).getByRole('link', { name: /^Studio 50/ })).toContainText('New studio');
});

test('latest replies, collections and featured', async ({ page, server }) => {
  await open(page, '/games/discussions/1');
  await expect(view(page).getByRole('listitem').first()).toContainText('Maker 1 Reply 1 & more');
  await view(page).getByRole('navigation', { name: 'Section' }).getByRole('link', { name: 'Questions' }).click();
  await expect(view(page).getByRole('link', { name: /^Question 1 / })).toBeVisible();
  expect(asked(server, 'Util/Generic/Discussions').at(-1)).toMatchObject({ _idGameRow: '1', _sModelName: 'Question' });
  await open(page, '/collections/games/1');
  await expect(tiles(page).first()).toContainText('Collection 1');
  await open(page, '/games/featured/1');
  await expect(tiles(page).first()).toContainText('Mod 1');
  expect(asked(server, 'Util/List/Featured').at(-1)).toMatchObject({ _idGameRow: '1' });
});

test('the artwork is optional', async ({ page }) => {
  await open(page, '/games/1');
  await expect(view(page).locator('.artwork')).toHaveAttribute('src', `${SITE}/pictures/art-1.png`);
  await open(page, '/games/2');
  await expect(tiles(page).first()).toBeVisible();
  await expect(view(page).locator('.artwork')).toHaveCount(0);
});

test('a small game without anything still has a page', async ({ page, server }) => {
  server.set('Game/3/ProfilePage', { body: gamePage(3, { _aSections: [], _aModRootCategories: [], _aManagers: null, _aModInstallers: null, _sWelcomeMessage: null, _aPreviewContent: {} }) });
  server.set('Game/3/TopSubs', { body: [] });
  server.set('Game/3/Subfeed', { body: { _aMetadata: { _nRecordCount: 0, _bIsComplete: true }, _aRecords: [] } });
  server.set('Game/3/GetStartedPage', { body: {} });
  server.set('Game/3/Rules', { body: [] });
  await open(page, '/games/3');
  await expect(view(page).getByText('There is nothing here yet.')).toBeVisible();
  await expect(view(page).getByRole('region')).toHaveCount(0);
  await view(page).getByRole('link', { name: 'Get started' }).click();
  await expect(view(page).getByText('have not written anything to get started with')).toBeVisible();
});

test('a game that does not exist opens the original once', async ({ page, server }) => {
  await open(page, '/games/404');
  await expect(page.locator('bgbui-original').getByText('BetterGBUI could not show this page')).toBeVisible();
  await page.waitForTimeout(400);
  expect(server.count('/games/404')).toBe(2);
});

for (const width of [1440, 900, 360]) {
  test(`a game fits at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page, '/games/1');
    await expect(tiles(page).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await view(page).getByRole('button', { name: 'Upload for this game' }).click();
    const box = (await view(page).getByRole('group', { name: 'Upload for this game' }).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    await page.keyboard.press('Escape');
    const more = tabs(page).getByRole('button', { name: 'More' });
    await more.scrollIntoViewIfNeeded();
    await more.click();
    const panel = (await tabs(page).getByRole('group', { name: 'More' }).boundingBox())!;
    expect(panel.x + panel.width).toBeLessThanOrEqual(width);
    expect(panel.y).toBeGreaterThan(56);
  });
}

test('a category below many others shows its mods before its way is known', async ({ page, server }) => {
  const sibling = (id: number) => ({ _idRow: id, _sName: `Group ${id}`, _nItemCount: 5, _nCategoryCount: 2, _sIconUrl: '' });
  server.set('Mod/Categories', (query) =>
    query.has('_idGameRow') ? {} : { delayMs: 700, body: query.get('_idCategoryRow') === '20' ? [{ ...sibling(30), _sName: 'Classic Sonic' }] : [] },
  );
  server.set('Game/1/ProfilePage', { body: gamePage(1, { _aModRootCategories: [...Array.from({ length: 20 }, (_, i) => sibling(100 + i)), sibling(20)] }) });
  await open(page, '/mods/cats/30');
  await expect(tiles(page).first()).toBeVisible({ timeout: 3500 });
  await expect(view(page).getByRole('navigation', { name: 'Breadcrumbs' })).toContainText('Group 20', { timeout: 6000 });
});

test('a category that was clicked is there at once', async ({ page, server }) => {
  await open(page, '/mods/cats/20');
  await expect(view(page).getByRole('link', { name: /Classic Sonic/ })).toBeVisible();
  const before = server.count('Mod/Categories');
  await view(page).getByRole('link', { name: /Classic Sonic/ }).click();
  await expect(view(page).getByRole('navigation', { name: 'Breadcrumbs' })).toContainText('Classic Sonic');
  await page.waitForTimeout(300);
  expect(server.count('Mod/Categories')).toBe(before);
});

test('opening a game says that it loads and keeps the keyboard in place', async ({ page, server }) => {
  server.set('Game/2/ProfilePage', { delayMs: 700, body: gamePage(2) });
  await open(page, '/games/1');
  await expect(tiles(page).first()).toBeVisible();
  await crumbs(page).first().click();
  await view(page).getByRole('link', { name: 'Game 2', exact: true }).first().click();
  await expect(view(page).getByRole('status').getByText('Loading')).toBeVisible();
  await expect(view(page).getByRole('heading', { name: 'Half-Life 2' })).toBeFocused();
});

test('a game that was left behind does not name the next page', async ({ page, server }) => {
  server.set('Game/1/ProfilePage', { delayMs: 800, body: gamePage(1) });
  await open(page, '/games');
  await view(page).getByRole('link', { name: 'Game 1', exact: true }).first().click();
  await expect(page).toHaveURL(`${SITE}/games/1`);
  await page.goBack({ waitUntil: 'commit' });
  await expect(page).toHaveTitle('Games - GameBanana');
  await page.waitForTimeout(1000);
  await expect(page).toHaveTitle('Games - GameBanana');
});

test('slow artwork still comes after another tab was opened', async ({ page, server }) => {
  server.set('Member/UiConfig', (query) => (query.get('_sUrl') === '/games/1' ? { delayMs: 900 } : {}));
  await open(page, '/games/1');
  await tabs(page).getByRole('link', { name: 'Questions' }).click();
  await expect(page).toHaveURL(`${SITE}/questions/games/1`);
  await expect(view(page).locator('.artwork')).toBeVisible();
});

test('a winner without a category or maker says nothing about them', async ({ page, server }) => {
  server.set('Game/1/TopSubs', {
    body: [record('Mod', 1, { _sPeriod: 'today', _aSubmitter: null, _aRootCategory: null }), record('Mod', 2, { _sPeriod: 'today', _aRootCategory: null })],
  });
  await open(page, '/games/1');
  await expect(best(page).getByRole('link', { name: /Mod 2/ })).toContainText('by Maker 2');
  await expect(best(page)).not.toContainText(', by');
  await expect(best(page).getByRole('link', { name: /Mod 1/ })).not.toContainText('by');
});

test('categories are only looked up after a pause', async ({ page, server }) => {
  await open(page, '/games/1');
  const field = view(page).getByRole('searchbox', { name: 'Find a category' });
  await expect(field).toBeVisible();
  const before = server.count('Mod/Categories');
  await field.pressSequentially('c');
  await page.waitForTimeout(500);
  expect(server.count('Mod/Categories')).toBe(before);
  await field.pressSequentially('lassic');
  await expect(view(page).getByRole('link', { name: /Classic Sonic/ })).toBeVisible();
});

test('collections start with the newest, because GameBanana does not rank them', async ({ page, server }) => {
  server.set('Game/1/Subfeed', { body: { _aMetadata: { _nRecordCount: 0, _bIsComplete: true }, _aRecords: [] } });
  await open(page, '/collections/games/1');
  await expect(tiles(page).first()).toContainText('Collection 1');
  await expect(order(page, 'New')).toHaveAttribute('aria-pressed', 'true');
  await expect(order(page, 'Trending')).toHaveCount(0);
});

test('on a phone the name of a game stands next to its picture', async ({ page, server }) => {
  server.set('Game/1/ProfilePage', { body: gamePage(1, { _sName: 'Super Smash Bros. Ultimate' }) });
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, '/games/1');
  const banner = (await view(page).locator('.game-head .banner').boundingBox())!;
  const name = (await view(page).getByRole('heading', { name: 'Super Smash Bros. Ultimate' }).boundingBox())!;
  expect(name.x).toBeGreaterThan(banner.x + banner.width);
  expect(name.y).toBeLessThan(banner.y + banner.height);
});

test('a game has as many mods here as on the home page', async ({ page, server }) => {
  server.set('Util/Homepage/TopGames', { body: { Trending: [{ _idRow: 1, _sName: 'Sonic Frontiers', _sProfileUrl: `${SITE}/games/1`, _aModCounts: { Mod: 33285 } }], Classics: [], New: [] } });
  await open(page, '/games/1');
  await expect(tabs(page).getByRole('link', { name: /^Mods/ })).toHaveText('Mods33k');
  await expect(categories(page).getByRole('link', { name: /^All mods/ })).toContainText('33k');
  server.set('Util/Homepage/TopGames', { status: 500 });
  await open(page, '/games/1');
  await expect(tabs(page).getByRole('link', { name: /^Mods/ })).toHaveText('Mods34');
});

test('a guide says what counts, and not which game it is for', async ({ page, server }) => {
  server.set('Game/1/GetStartedPage', { body: { _aEssentialSubmissions: [record('Tutorial', 1, { _nViewCount: 2581921, _nLikeCount: 171, _nPostCount: 1023 })] } });
  await open(page, '/games/start/1');
  const guide = view(page).getByRole('link', { name: /^Tutorial 1/ });
  await expect(guide).toContainText('2.6M views');
  await expect(guide).toContainText('171 likes');
  await expect(guide).toContainText('1.0k comments');
  await expect(guide).not.toContainText('Sonic Frontiers');
});

test('About shows the icon of the mod manager', async ({ page, server }) => {
  server.set('Game/1/ProfilePage', { body: gamePage(1, { _aModInstallers: [{ _sInstallerName: 'HedgeModManager', _sInstallerUrl: `${SITE}/tools/1`, _sIconUrl: `${SITE}/pictures/hedge.png` }] }) });
  await open(page, '/?bgbui=game/1/about');
  await expect(view(page).getByRole('link', { name: 'HedgeModManager' }).locator('img')).toHaveAttribute('src', `${SITE}/pictures/hedge.png`);
});

test('a game shows at once when you come back to it, and asks nothing', async ({ page, server }) => {
  await open(page, '/games/1');
  await expect(tiles(page).first()).toContainText('Mod 1');
  await expect(best(page)).toBeVisible();
  await expect.poll(() => categories(page).getByRole('link').count()).toBeGreaterThan(1);
  await tiles(page).first().getByRole('link', { name: /Mod 1/ }).click();
  await expect(page).toHaveURL(`${SITE}/mods/1`);
  await expect(view(page).getByRole('heading', { level: 1 })).toContainText('Mod 1');
  await quiet(server);
  const before = server.hits.length;
  const known = await page.evaluate(async () => {
    history.back();
    await new Promise((done) => setTimeout(done, 150));
    const root = document.querySelector('bgbui-view')!.shadowRoot!;
    return [root.querySelector('h1')?.textContent, root.querySelectorAll('article').length > 5];
  });
  expect(known).toEqual(['Sonic Frontiers', true]);
  await quiet(server);
  expect(server.hits.slice(before).filter((h) => !/\.(jpg|png|webp)$/.test(h.path)).map((h) => h.path)).toEqual([]);
});

test('a game keeps your subscription while you look around', async ({ page, server }) => {
  await open(page, '/games/1');
  await view(page).getByRole('button', { name: 'Subscribe', exact: true }).click();
  await expect(view(page).getByRole('button', { name: 'Subscribed' })).toBeVisible();
  await tabs(page).getByRole('link', { name: 'About' }).click();
  await expect(view(page).getByRole('button', { name: 'Subscribed' })).toBeVisible();
  await tabs(page).getByRole('link', { name: /^Mods/ }).click();
  await expect(view(page).getByRole('button', { name: 'Subscribed' })).toBeVisible();
  expect(server.count('Game/1/ProfilePage')).toBe(1);
});
