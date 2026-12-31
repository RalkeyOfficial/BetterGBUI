import type { Page } from '@playwright/test';
import { record } from '../fixtures/lists.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const tiles = (page: Page) => view(page).getByRole('article');
const open = (page: Page, path: string) => page.goto(`/members/${path}`, { waitUntil: 'commit' });
const asked = (server: FakeSite, path: string) => server.hits.filter((h) => h.path === path).map((h) => Object.fromEntries(new URLSearchParams(h.query)));
const SUBLOG = 'Member/20/Submissions/Sublog';
const down = (page: Page) => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

/** Forty posts of every kind. */
const forty = (server: FakeSite) =>
  server.set(SUBLOG, (query) => {
    const from = (Number(query.get('_nPage')) - 1) * 15;
    const ids = Array.from({ length: Math.min(15, 40 - from) }, (_, i) => from + i + 1);
    return { body: { _aMetadata: { _nRecordCount: 40, _nPerpage: 15, _bIsComplete: from + 15 >= 40 }, _aRecords: ids.map((id) => record(id % 4 ? 'Mod' : 'Sound', id, id === 2 ? { _bIsWithheld: true } : {})) } };
  });

test('all submissions of a member, with the latest changes first', async ({ page, server }) => {
  forty(server);
  await open(page, 'submissions/sublog/20');
  await expect(tiles(page).first()).toBeVisible();
  expect(asked(server, SUBLOG)[0]).toEqual({ _nPage: '1', _sSort: 'udate', _sDirection: 'DESC' });
  await expect(tiles(page).first()).not.toContainText('by Maker');
  await expect(tiles(page).nth(1)).toContainText('Withheld');
  await expect(view(page).getByRole('navigation', { name: 'Section' }).getByRole('link')).toHaveText(['All', 'Mods30', 'Sounds8', 'Questions2']);
  await expect(view(page).getByRole('link', { name: 'All', exact: true })).toHaveAttribute('aria-current', 'page');
});

test('their order, direction and name are in the address', async ({ page, server }) => {
  forty(server);
  await open(page, 'submissions/sublog/20');
  const order = view(page).getByRole('combobox', { name: 'Order' });
  await expect(order.locator('option')).toHaveText(['Last updated', 'Date added', 'Name', 'Views', 'Downloads', 'Likes']);
  await order.selectOption({ label: 'Name' });
  await expect(page).toHaveURL(`${SITE}/members/submissions/sublog/20?_sSort=name`);
  // Names go from A to Z, everything else starts with the most.
  await expect.poll(() => asked(server, SUBLOG).at(-1)).toMatchObject({ _sSort: 'name', _sDirection: 'ASC' });
  await view(page).getByRole('button', { name: 'Turn the order around' }).click();
  await expect(page).toHaveURL(`${SITE}/members/submissions/sublog/20?_sSort=name&_sDirection=DESC`);
  await view(page).getByRole('searchbox', { name: 'Search submissions' }).fill('blue');
  await expect(page).toHaveURL(`${SITE}/members/submissions/sublog/20?_sSort=name&_sDirection=DESC&_sName=blue`);
  await expect.poll(() => asked(server, SUBLOG)).toContainEqual({ _nPage: '1', _sSort: 'name', _sDirection: 'DESC', _sName: 'blue', _sNameOperator: 'contains' });
  await page.reload({ waitUntil: 'commit' });
  await expect(order).toHaveValue('name');
  await expect(view(page).getByRole('searchbox', { name: 'Search submissions' })).toHaveValue('blue');
});

test('more load while scrolling, and are still there after Back', async ({ page, server }) => {
  forty(server);
  await page.setViewportSize({ width: 800, height: 500 });
  await open(page, 'submissions/sublog/20');
  await expect(tiles(page).first()).toBeVisible();
  await expect.poll(async () => (await down(page), tiles(page).count())).toBe(40);
  await view(page).getByRole('link', { name: 'Discussions' }).evaluate((e) => (e as HTMLElement).click());
  await expect(tiles(page)).toHaveCount(0);
  await page.evaluate(() => history.back());
  await expect(tiles(page)).toHaveCount(40);
});

test('a search without a result can be undone', async ({ page, server }) => {
  server.set(SUBLOG, (query) => ({ body: { _aMetadata: { _nRecordCount: query.has('_sName') ? 0 : 1, _bIsComplete: true }, _aRecords: query.has('_sName') ? [] : [record('Mod', 1)] } }));
  await open(page, 'submissions/sublog/20?_sName=zzz');
  await view(page).getByRole('button', { name: 'Show everything' }).click();
  await expect(tiles(page)).toHaveCount(1);
  await expect(page).toHaveURL(`${SITE}/members/submissions/sublog/20`);
});

test('one section has its own orders and filters', async ({ page, server }) => {
  forty(server);
  await open(page, 'submissions/sublog/20');
  await view(page).getByRole('navigation', { name: 'Section' }).getByRole('link', { name: 'Mods' }).click();
  await expect(page).toHaveURL(`${SITE}/members/submissions/mods/20`);
  await expect(tiles(page).first()).toBeVisible();
  await expect(tiles(page).first()).not.toContainText('by Maker');
  expect(asked(server, 'Mod/Index')[0]).toMatchObject({ '_aFilters[Generic_Submitter]': '20', _sSort: 'Generic_Newest', _nPage: '1' });
  await view(page).getByRole('button', { name: 'Most liked' }).click();
  await expect.poll(() => asked(server, 'Mod/Index').at(-1)).toMatchObject({ '_aFilters[Generic_Submitter]': '20', _sSort: 'Generic_MostLiked' });
  await expect(view(page).getByRole('button', { name: 'Filters' })).toBeVisible();
  await expect(view(page).getByRole('navigation', { name: 'Section' }).getByRole('link', { name: 'Mods' })).toHaveAttribute('aria-current', 'page');
});

test('featured posts of a member', async ({ page, server }) => {
  await open(page, 'featured/20');
  await expect(tiles(page).first()).toBeVisible();
  expect(asked(server, 'Util/List/Featured')[0]).toEqual({ _nPage: '1', _idMemberRow: '20' });
});

test('a member who was never featured', async ({ page, server }) => {
  server.set('Util/List/Featured', { body: { _aMetadata: { _nRecordCount: 0, _bIsComplete: true }, _aRecords: [] } });
  await open(page, 'featured/20');
  await expect(view(page).getByText('Nothing of Maker 20 has been featured yet.')).toBeVisible();
});

test('the latest comments on what a member posted, for one section too', async ({ page, server }) => {
  await open(page, 'discussions/20');
  await expect(view(page).locator('.story').first().getByRole('link')).toHaveAttribute('href', /\/\w+\/\d+$/);
  await expect(view(page).locator('.story').first()).toHaveCSS('text-align', 'start');
  expect(asked(server, 'Util/Generic/Discussions')[0]).toMatchObject({ _nPage: '1', _idMemberRow: '20' });
  const chips = view(page).getByRole('navigation', { name: 'Section' });
  await expect(chips.getByRole('link')).toHaveText(['All', 'Mods', 'Questions', 'Sounds']);
  await chips.getByRole('link', { name: 'Sounds' }).click();
  await expect(page).toHaveURL(`${SITE}/members/discussions/20?_sModelName=Sound`);
  await expect.poll(() => asked(server, 'Util/Generic/Discussions').at(-1)).toMatchObject({ _idMemberRow: '20', _sModelName: 'Sound' });
});

test('titles have the font of the member', async ({ page, server }) => {
  server.set(SUBLOG, { body: { _aMetadata: { _nRecordCount: 1, _bIsComplete: true }, _aRecords: [record('Mod', 2)] } });
  await open(page, 'submissions/sublog/20');
  await expect(tiles(page).locator('strong')).toHaveCSS('font-family', /Courier New/);
});

test('a list that does not load can be tried again', async ({ page, server }) => {
  server.set(SUBLOG, { status: 500 });
  await open(page, 'submissions/sublog/20');
  await expect(view(page).getByRole('heading', { level: 1 })).toHaveText('Maker 20');
  await expect(view(page).getByText('This list could not be loaded.')).toBeVisible();
  forty(server);
  await view(page).getByRole('button', { name: 'Try again' }).click();
  await expect(tiles(page).first()).toBeVisible();
});
