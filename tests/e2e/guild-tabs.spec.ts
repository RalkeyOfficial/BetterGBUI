import type { Page } from '@playwright/test';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const tabs = (page: Page) => view(page).getByRole('navigation', { name: /^This (studio|club)$/ });
const go = (page: Page, name: string | RegExp) => tabs(page).getByRole('link', { name }).click();
const body = (page: Page) => view(page).locator('.guild > .part');
const open = (page: Page, path: string) => page.goto(path, { waitUntil: 'commit' });
const asked = (server: FakeSite, path: string) => server.hits.filter((h) => h.path === path).map((h) => Object.fromEntries(new URLSearchParams(h.query)));

test('every tab opens with a click, and Back returns without loading the page again', async ({ page, server }) => {
  await open(page, '/studios/20');
  for (const [name, path, title] of [
    [/^Submissions/, '/studios/20?bgbui=submissions', 'Submissions'],
    [/^Featured/, '/studios/featured/20', 'Featured'],
    [/^Members/, '/studios/members/20', 'Members'],
    [/^Open positions/, '/studios/open-positions/20', 'Open positions'],
    [/^Rules/, '/studios/rules/20', 'Rules'],
  ] as const) {
    await go(page, name);
    await expect(page).toHaveURL(SITE + path);
    await expect(page).toHaveTitle(`${title} - Studio 20 - GameBanana`);
    await expect(body(page).getByRole('heading', { name: title, level: 2 })).toBeAttached();
  }
  await page.goBack({ waitUntil: 'commit' });
  await expect(body(page)).toContainText('We need Modelling');
  await go(page, 'Overview');
  await expect(body(page)).toHaveCount(0);
  await expect(view(page).locator('.overview')).toBeVisible();
  expect(server.count('Studio/20/ProfilePage')).toBe(1);
  expect(server.count('Studio/20/Rules')).toBe(1);
});

test('all submissions have one order, and a section has its own orders and search', async ({ page, server }) => {
  await open(page, '/studios/20?bgbui=submissions');
  await expect(body(page).locator('.tiles > *')).toHaveCount(40);
  await expect(body(page).getByRole('searchbox')).toHaveCount(0);
  await expect(body(page).getByRole('navigation', { name: 'Section' }).getByRole('link')).toHaveText(['All', 'Mods30', 'Sounds8', 'WiPs2']);
  await body(page).getByRole('link', { name: /^Mods/ }).first().click();
  await expect(page).toHaveURL(`${SITE}/studios/submissions/mods/20`);
  await expect.poll(() => asked(server, 'Mod/Index').at(-1)).toMatchObject({ '_aFilters[Generic_Studio]': '20', _sSort: 'Generic_Newest' });
  await body(page).getByRole('button', { name: 'Most liked' }).click();
  await expect.poll(() => asked(server, 'Mod/Index').at(-1)).toMatchObject({ '_aFilters[Generic_Studio]': '20', _sSort: 'Generic_MostLiked' });
  await body(page).getByRole('searchbox').fill('12');
  await expect.poll(() => asked(server, 'Mod/Index').at(-1)).toMatchObject({ '_aFilters[Generic_Studio]': '20', '_aFilters[Generic_Name]': 'contains,12' });
  await expect(body(page).locator('.tiles > *').first()).toContainText('by Maker');
});

test('a section without numbers still has its button', async ({ page }) => {
  await open(page, '/studios/submissions/tuts/20');
  await expect(body(page).getByRole('navigation', { name: 'Section' }).locator('[aria-current]')).toHaveText('Tutorials');
});

test('members show what they are, and more load while scrolling', async ({ page, server }) => {
  await open(page, '/clubs/members/20');
  const rows = body(page).locator('.crowd > li');
  await expect(rows.first()).toContainText('Maker 2Owner, joined 2 years ago');
  await expect(rows.nth(1)).toContainText('Leader, joined');
  await expect(rows.nth(2)).toContainText('Good w/ sounds, joined');
  await expect(rows.first().getByRole('link')).toHaveAttribute('href', `${SITE}/members/2`);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(rows).toHaveCount(40);
  expect(asked(server, 'Club/20/Members').map((q) => q._nPage)).toEqual(['1', '2', '3']);
});

test('tabs with nothing on them say so', async ({ page, server }) => {
  server.set('Util/List/Featured', { body: { _aMetadata: { _nRecordCount: 0, _bIsComplete: true }, _aRecords: [] } });
  await open(page, '/studios/featured/7');
  await expect(body(page)).toContainText('Nothing has been featured yet.');
  expect(asked(server, 'Util/List/Featured')[0]).toMatchObject({ _idStudioRow: '7' });
  await go(page, 'Open positions');
  await expect(body(page)).toContainText('They are not looking for anyone right now.');
  await go(page, 'Rules');
  await expect(body(page)).toContainText('This studio has no rules of its own.');
  await expect(body(page).getByRole('link', { name: 'site rules' })).toHaveAttribute('href', `${SITE}/rules`);
  await go(page, 'Submissions');
  await expect(body(page)).toContainText('No submissions yet.');
});

test('rules are shown as they were written', async ({ page }) => {
  await open(page, '/clubs/rules/20');
  await expect(body(page).getByRole('listitem')).toHaveText(['Be <b>kind</b>', 'No stolen mods']);
});

for (const [path, api, what] of [
  ['/studios/rules/20', 'Studio/20/Rules', 'The rules'],
  ['/studios/members/20', 'Studio/20/Members', 'This list'],
  ['/studios/featured/20', 'Util/List/Featured', 'This list'],
  ['/studios/20?bgbui=submissions', 'Studio/20/SubFeed', 'This list'],
] as const)
  test(`${path} says that it failed and can be tried again`, async ({ page, server }) => {
    server.set(api, { status: 500 });
    await open(page, path);
    await expect(body(page)).toContainText(`${what} could not be loaded.`);
    const before = server.count(api);
    await body(page).getByRole('button', { name: 'Try again' }).click();
    await expect.poll(() => server.count(api)).toBe(before + 1);
  });
