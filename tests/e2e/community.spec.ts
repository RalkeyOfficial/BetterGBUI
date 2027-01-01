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

const lists = (page: Page) => view(page).getByRole('navigation', { name: 'Studios' });
const rows = (page: Page) => view(page).locator('.studio-ranks tbody tr');
const columns = (page: Page) => view(page).locator('.studio-ranks thead th button:visible');

test('the lists about studios each have an address, and Back returns', async ({ page }) => {
  await open(page, '/clubs');
  await expect(items(page).first()).toBeVisible();
  await expect(lists(page)).toHaveCount(0);
  await tabs(page).getByRole('link', { name: 'Studios' }).click();
  await expect(lists(page).getByRole('link')).toHaveText(['All studios', 'Ranks', 'Awards', 'Open positions']);
  await expect(lists(page).locator('[aria-current]')).toHaveText('All studios');
  for (const [name, path, title] of [['Ranks', '/studios/ranks', 'Studio ranks'], ['Awards', '/studios/logs/awards', 'Studio awards'], ['Open positions', '/studios/all-open-positions', 'Open positions']] as const) {
    await lists(page).getByRole('link', { name }).click();
    await expect(page).toHaveURL(SITE + path);
    await expect(page).toHaveTitle(`${title} - GameBanana`);
    await expect(lists(page).locator('[aria-current]')).toHaveText(name);
    await expect(view(page).getByRole('region', { name })).toBeVisible();
  }
  await page.goBack({ waitUntil: 'commit' });
  await expect(view(page).getByRole('heading', { name: 'November 2026' })).toBeVisible();
});

test('ranks start with what was posted lately, and follow the choices', async ({ page, server }) => {
  await open(page, '/studios/ranks');
  await expect(rows(page).first()).toBeVisible();
  await expect(columns(page)).toHaveText(['Submissions ↓', 'Views', 'Downloads', 'Comments', 'Likes']);
  await expect(rows(page).first()).toContainText('1▲2');
  await expect(rows(page).first().getByRole('link')).toHaveAttribute('href', `${SITE}/studios/1`);
  await expect(rows(page).nth(1)).toContainText('2▼1');
  expect(asked(server, 'Studio/AllRanks')[0]).toMatchObject({ _sSort: 'RecentCount', '_aFilters[Section]': 'all' });
  await view(page).getByRole('button', { name: 'Views' }).click();
  await expect(page).toHaveURL(`${SITE}/studios/ranks?_sSort=RecentViewCount`);
  await expect.poll(() => asked(server, 'Studio/AllRanks').at(-1)).toMatchObject({ _sSort: 'RecentViewCount' });
  await view(page).getByLabel('Section').selectOption('Mods');
  await expect.poll(() => asked(server, 'Studio/AllRanks').at(-1)).toMatchObject({ _sSort: 'RecentViewCount', '_aFilters[Section]': 'Mod' });
  await expect(page).toHaveURL(/Section%5D=Mod/);
  await view(page).getByRole('button', { name: 'All time' }).click();
  await expect.poll(() => asked(server, 'Studio/AllRanks').at(-1)).toMatchObject({ _sSort: 'ViewCount' });
  await view(page).getByRole('button', { name: 'Submissions' }).click();
  await view(page).getByRole('button', { name: 'Average' }).click();
  await expect.poll(() => asked(server, 'Studio/AllRanks').at(-1)).toMatchObject({ _sSort: 'AverageViewCount' });
  await expect(columns(page)).toHaveText(['Views ↓', 'Downloads', 'Comments', 'Likes']);
});

test('on a phone ranks show one column, with a field for the order', async ({ page, server }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, '/studios/ranks');
  await expect(columns(page)).toHaveText(['Submissions ↓']);
  await view(page).getByLabel(/^Order/).selectOption('Likes');
  await expect(columns(page)).toHaveText(['Likes ↓']);
  await expect.poll(() => asked(server, 'Studio/AllRanks').at(-1)).toMatchObject({ _sSort: 'RecentLikeCount' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test('awards stand by month, the latest first', async ({ page }) => {
  await open(page, '/studios/logs/awards');
  const months = view(page).locator('.award-month');
  await expect(months).toHaveCount(8);
  await expect(months.first().getByRole('heading')).toHaveText('November 2026');
  await expect(months.first().getByRole('listitem')).toHaveText(['Studio 1Modder of the Month', 'Studio 2Tutor of the Month', 'Studio 3Sounder of the Month', 'Studio 4Spriter of the Month']);
  await expect(months.first().getByRole('link').first()).toHaveAttribute('href', `${SITE}/studios/1`);
});

test('open positions lead to those of the studio', async ({ page }) => {
  await open(page, '/studios/all-open-positions');
  const first = view(page).locator('.studio-openings > li').first();
  await expect(first.locator('.guild-jobs > li')).toHaveText([/Modelling for Celeste\s*We need Modelling/, /Music for Celeste/]);
  await first.getByRole('link', { name: 'Studio 1' }).click();
  await expect(page).toHaveURL(`${SITE}/studios/open-positions/1`);
  await expect(view(page).getByRole('heading', { level: 1 })).toHaveText('Studio 1');
});

test('a list of studios that fails on the first page gives way to the original', async ({ page, server }) => {
  server.set('Studio/AllRanks', { status: 500 });
  await open(page, '/studios/ranks');
  await expect(page.locator('#MainContent h1')).toHaveText('Original /studios/ranks');
});

test('the chosen list of studios is in sight on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, '/studios/all-open-positions');
  const row = view(page).getByRole('navigation', { name: 'Studios', exact: true });
  const chosen = row.locator('[aria-current]');
  await expect(chosen).toHaveText('Open positions');
  await expect.poll(async () => {
    const [outer, inner] = [(await row.boundingBox())!, (await chosen.boundingBox())!];
    return inner.x >= outer.x && inner.x + inner.width <= outer.x + outer.width;
  }).toBe(true);
});

test('ranks keep every number under its own heading while the next ones load', async ({ page, server }) => {
  await open(page, '/studios/ranks');
  const row = view(page).locator('.studio-ranks tbody tr').first();
  const views = await row.locator('td').nth(3).textContent();
  server.set('Studio/AllRanks', { status: 500, delayMs: 1000 });
  await view(page).getByRole('button', { name: 'Average' }).click();
  await expect(view(page).locator('.studio-ranks th')).toHaveCount(6);
  await expect(row.locator('td')).toHaveCount(6, { timeout: 500 });
  expect(await row.locator('td').nth(2).textContent()).toBe(views);
});
