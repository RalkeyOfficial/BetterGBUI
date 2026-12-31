import type { Page } from '@playwright/test';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, fixture, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const tiles = (page: Page) => view(page).getByRole('article');
const order = (page: Page, name: string) => view(page).getByRole('group', { name: 'Order' }).getByRole('button', { name, exact: true });
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'commit' });
const asked = (server: FakeSite, path: string) => server.hits.filter((h) => h.path === path).map((h) => new URLSearchParams(h.query));
const toEnd = (page: Page) => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

test('a section shows tiles and grows while scrolling', async ({ page, server }) => {
  await open(page, '/mods');
  await expect(view(page).getByRole('heading', { name: 'All mods' })).toBeVisible();
  await expect(page).toHaveTitle('Mods - GameBanana');
  await expect(tiles(page).first()).toContainText('Mod 1');
  await expect(tiles(page).first()).toContainText('Sonic Frontiers, by Maker 1');
  await expect(tiles(page).first().getByRole('link', { name: /Mod 1/ })).toHaveAttribute('href', `${SITE}/mods/1`);
  await expect(async () => {
    await toEnd(page);
    await expect(view(page).getByText('That is everything.')).toBeVisible({ timeout: 300 });
  }).toPass();
  await expect(tiles(page)).toHaveCount(40);
  expect(asked(server, 'Mod/Index').map((q) => q.get('_nPage'))).toEqual(['1', '2', '3']);
});

test('order and filters are in the address and survive a reload', async ({ page, server }) => {
  await open(page, '/mods');
  await order(page, 'Most liked').click();
  await expect(page).toHaveURL(`${SITE}/mods?_sSort=Generic_MostLiked`);
  await view(page).getByRole('button', { name: 'Filters' }).click();
  await view(page).getByLabel('Content ratings').selectOption('Unrated');
  await view(page).getByLabel('Was featured').check();
  await view(page).getByRole('searchbox', { name: 'Search mods' }).fill('mod 1');
  await expect(tiles(page)).toHaveCount(11);
  await expect(view(page).getByRole('button', { name: 'Filters 3' })).toBeVisible();
  await page.reload({ waitUntil: 'commit' });
  await expect(tiles(page)).toHaveCount(11);
  await expect(order(page, 'Most liked')).toHaveAttribute('aria-pressed', 'true');
  await expect(view(page).getByRole('searchbox', { name: 'Search mods' })).toHaveValue('mod 1');
  const last = asked(server, 'Mod/Index').at(-1)!;
  expect(Object.fromEntries(last)).toEqual({
    _nPage: '1',
    _nPerpage: '15',
    _sSort: 'Generic_MostLiked',
    '_aFilters[Generic_ContentRatings]': '-',
    '_aFilters[Generic_WasFeatured]': 'true',
    '_aFilters[Generic_Name]': 'contains,mod 1',
  });
});

test('a search without results can be undone', async ({ page }) => {
  await open(page, '/mods?_aFilters[Generic_Name]=contains,zzz');
  await expect(view(page).getByText('Nothing matches what you searched or filtered for.')).toBeVisible();
  await view(page).getByRole('button', { name: 'Show everything' }).click();
  await expect(tiles(page).first()).toBeVisible();
  await expect(page).toHaveURL(`${SITE}/mods`);
  await expect(view(page).getByRole('searchbox')).toHaveValue('');
});

test('a sensitive picture is not requested before it is wanted', async ({ page, server }) => {
  await open(page, '/mods');
  const tile = tiles(page).nth(2);
  const show = tile.getByRole('button', { name: 'Sensitive content, show the picture of Mod 3' });
  await expect(show).toBeVisible();
  await expect.poll(() => server.count('/pictures/Mod-3-sfw.png')).toBe(1);
  expect(server.count('/pictures/Mod-3-530.png')).toBe(0);
  await show.click();
  await expect(show).toHaveCount(0);
  await expect.poll(() => server.count('/pictures/Mod-3-530.png')).toBe(1);
});

test('a page that fails keeps the ones before it', async ({ page, server }) => {
  server.set('Mod/Index', (query) => (query.get('_nPage') === '2' ? { status: 500 } : undefined));
  await open(page, '/mods');
  await expect(tiles(page)).toHaveCount(15);
  await toEnd(page);
  await expect(view(page).getByText('The rest could not be loaded.')).toBeVisible();
  await expect(tiles(page)).toHaveCount(15);
  server.set('Mod/Index', {});
  await view(page).getByRole('button', { name: 'Try again' }).click();
  await expect(tiles(page).nth(29)).toBeAttached();
});

test('a list that fails at once opens the original', async ({ page, server }) => {
  server.set('Mod/Index', { status: 500 });
  await open(page, '/mods');
  await expect(page.locator('bgbui-original').getByText('BetterGBUI could not show this page')).toBeVisible();
  await expect(page.locator('#PrimaryNav')).toBeVisible();
});

test('Back returns to the same place in the list', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await open(page, '/mods');
  await expect(tiles(page)).toHaveCount(15);
  await toEnd(page);
  await expect(tiles(page).nth(20)).toBeAttached();
  await tiles(page).nth(20).scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => window.scrollY);
  expect(y).toBeGreaterThan(200);
  await tiles(page).nth(20).getByRole('link', { name: /Mod 21/ }).click();
  await expect(page).toHaveURL(`${SITE}/mods/21`);
  await page.goBack({ waitUntil: 'commit' });
  await expect(tiles(page).nth(20)).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
});

test('Back brings a long list at once and asks nothing, a link starts it at its first page', async ({ page, server }) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await open(page, '/mods');
  for (const count of [15, 30, 40]) {
    await expect.poll(() => tiles(page).count()).toBeGreaterThanOrEqual(count);
    await toEnd(page);
  }
  await tiles(page).nth(38).scrollIntoViewIfNeeded();
  const [y, count, before] = [await page.evaluate(() => window.scrollY), await tiles(page).count(), server.count('Mod/Index')];
  await tiles(page).nth(38).getByRole('link', { name: /Mod 39/ }).click();
  await expect(page).toHaveURL(`${SITE}/mods/39`);
  server.set('Mod/Index', { delayMs: 3000 });
  await page.evaluate(() => history.back());
  await expect(tiles(page)).toHaveCount(count, { timeout: 1000 });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
  expect(server.count('Mod/Index')).toBe(before);
  await tiles(page).nth(38).getByRole('link', { name: /Mod 39/ }).click();
  await view(page).getByRole('link', { name: 'Mods', exact: true }).first().click();
  await expect(page).toHaveURL(`${SITE}/mods`);
  await expect(tiles(page)).toHaveCount(15, { timeout: 1000 });
});

test('sections of text are lines', async ({ page }) => {
  await open(page, '/articles');
  const line = view(page).getByRole('listitem').first();
  await expect(line).toContainText('Article 1');
  await expect(line).toContainText('Sonic Frontiers, Skins, by Maker 1');
  await expect(tiles(page)).toHaveCount(0);
});

test('one sound plays at a time', async ({ page }) => {
  await open(page, '/sounds');
  const play = (n: number) => view(page).getByRole('button', { name: new RegExp(`^(Play|Pause) Sound ${n}$`) });
  await play(1).click();
  await expect(play(1)).toHaveAccessibleName('Pause Sound 1');
  await expect(view(page).getByRole('slider', { name: 'Position' })).toBeVisible();
  await expect(view(page).getByText('/ 0:10')).toBeVisible();
  await play(2).click();
  await expect(play(2)).toHaveAccessibleName('Pause Sound 2');
  await expect(play(1)).toHaveAccessibleName('Play Sound 1');
  await expect(view(page).getByRole('slider', { name: 'Position' })).toHaveCount(1);
  await play(2).click();
  await expect(play(2)).toHaveAccessibleName('Play Sound 2');
});

test('the list works without its filters', async ({ page, server }) => {
  server.set('Mod/ListFilterConfig', { status: 500 });
  await open(page, '/mods');
  await expect(tiles(page).first()).toBeVisible();
  await view(page).getByRole('button', { name: 'Filters' }).click();
  await expect(view(page).getByText('The other filters could not be loaded.')).toBeVisible();
});

test('how a name has to match can be chosen before typing', async ({ page, server }) => {
  await open(page, '/mods');
  await view(page).getByRole('button', { name: 'Filters' }).click();
  await view(page).getByRole('combobox', { name: 'Name' }).selectOption('Starts with');
  const field = view(page).getByRole('searchbox', { name: 'Search mods' });
  await field.fill('mod 1');
  await expect(tiles(page)).toHaveCount(11);
  expect(asked(server, 'Mod/Index').at(-1)!.get('_aFilters[Generic_Name]')).toBe('starts_with,mod 1');
  await field.fill('mod 2');
  await field.press('Enter');
  await expect.poll(() => asked(server, 'Mod/Index').at(-1)!.get('_aFilters[Generic_Name]')).toBe('starts_with,mod 2');
});

test('a name with a comma finds only that name', async ({ page }) => {
  await open(page, '/mods');
  await view(page).getByRole('searchbox', { name: 'Search mods' }).fill('2, but blue');
  await expect(tiles(page)).toHaveCount(1);
  await expect(page).toHaveURL(/contains%2C2%2C\+but\+blue/);
  await page.reload({ waitUntil: 'commit' });
  await expect(tiles(page)).toHaveCount(1);
  await expect(view(page).getByRole('searchbox', { name: 'Search mods' })).toHaveValue('2, but blue');
});

test('Back twice does not scroll the wrong page', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await open(page, '/games');
  await view(page).getByRole('link', { name: 'Sonic Frontiers' }).or(view(page).getByRole('link', { name: 'Game 1', exact: true })).first().click();
  await expect(tiles(page).first()).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 900));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(900);
  await view(page).getByRole('link', { name: /^Questions/ }).first().evaluate((a: HTMLElement) => a.click());
  await expect(page).toHaveURL(/questions/);
  await page.goBack({ waitUntil: 'commit' });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(900);
  await page.goBack({ waitUntil: 'commit' });
  await expect(page).toHaveURL(`${SITE}/games`);
  await expect(view(page).getByRole('heading', { name: 'Games' })).toBeVisible();
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('Back also finds the place when answers are slow', async ({ page, server }) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await open(page, '/mods');
  await expect(tiles(page)).toHaveCount(15);
  await toEnd(page);
  await expect(tiles(page).nth(20)).toBeAttached();
  await tiles(page).nth(20).scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => window.scrollY);
  await tiles(page).nth(20).getByRole('link', { name: /Mod 21/ }).click();
  await expect(page).toHaveURL(`${SITE}/mods/21`);
  server.set('Mod/Index', { delayMs: 4500 });
  await page.goBack({ waitUntil: 'commit' });
  await expect(tiles(page).nth(20)).toBeVisible({ timeout: 8000 });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
});

test('a sound stops when the list no longer has it', async ({ page }) => {
  await open(page, '/sounds');
  await view(page).getByRole('button', { name: 'Play Sound 1', exact: true }).click();
  await expect(view(page).getByRole('slider', { name: 'Position' })).toBeVisible();
  await view(page).getByRole('searchbox').fill('sound 20');
  await expect(view(page).locator('.lines').getByRole('listitem')).toHaveCount(1);
  await view(page).getByRole('searchbox').fill('');
  await expect(view(page).getByRole('button', { name: 'Play Sound 1', exact: true })).toBeVisible();
  await expect(view(page).getByRole('slider', { name: 'Position' })).toHaveCount(0);
});

test('what is written on a picture is also said', async ({ page }) => {
  await open(page, '/');
  await expect(view(page).getByRole('link', { name: /Mod 201.*Today/ })).toBeVisible();
});

test('a sound between other things can be played on its tile', async ({ page }) => {
  await open(page, '/');
  const tile = tiles(page).filter({ hasText: 'Sound 6' }).first();
  await tile.getByRole('button', { name: 'Play Sound 6' }).click();
  await expect(tile.getByRole('button', { name: 'Pause Sound 6' })).toBeVisible();
  await expect(tile.getByRole('slider', { name: 'Position' })).toBeVisible();
  await expect(tile.getByText('/ 0:10')).toBeVisible();
  await expect(page).toHaveURL(`${SITE}/`);
  const other = tiles(page).filter({ hasText: 'Sound 9' }).first();
  await other.getByRole('button', { name: 'Play Sound 9' }).click();
  await expect(tile.getByRole('button', { name: 'Play Sound 6' })).toBeVisible();
  await expect(view(page).getByRole('slider', { name: 'Position' })).toHaveCount(1);
});

test('titles have the font and colours their makers chose, unless the visitor turned those off', async ({ page, server }) => {
  const title = (n: number) => page.locator('bgbui-view').getByText(`Mod ${n}`, { exact: true }).first();
  await page.goto('/mods', { waitUntil: 'commit' });
  await expect(title(2)).toHaveCSS('color', 'rgb(255, 136, 0)');
  await expect(title(2)).toHaveCSS('font-family', /^"Courier New", Geist/);
  await expect(title(2)).toHaveCSS('text-shadow', /-1px -1px 0px/);
  await title(2).hover();
  await expect(title(2)).toHaveCSS('color', 'rgb(0, 255, 136)');
  await expect(title(1)).toHaveCSS('color', 'rgb(237, 237, 237)');

  const config = fixture('Member/UiConfig');
  server.set('Member/UiConfig', { body: { ...config, _aNavOptions: { ...config._aNavOptions, _bEnableSubjectShaper: false } } });
  await page.reload({ waitUntil: 'commit' });
  await page.mouse.move(0, 0);
  await expect(title(2)).toHaveCSS('color', 'rgb(237, 237, 237)');
});

test('the name can be typed next to how it has to match', async ({ page, server }) => {
  await open(page, '/mods');
  await view(page).getByRole('button', { name: 'Filters' }).click();
  const top = async (name: string) => (await view(page).getByRole('combobox', { name, exact: true }).boundingBox())!.y;
  expect(await top('Name')).toBe(await top('Order'));
  await view(page).getByRole('combobox', { name: 'Name' }).selectOption('Is exactly');
  await view(page).getByRole('textbox', { name: 'Text in the name' }).fill('mod 1');
  await expect.poll(() => asked(server, 'Mod/Index').at(-1)!.get('_aFilters[Generic_Name]')).toBe('equals,mod 1');
  await expect(view(page).getByRole('searchbox', { name: 'Search mods' })).toHaveValue('mod 1');
});
