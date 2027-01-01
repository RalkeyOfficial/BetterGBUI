import type { Page } from '@playwright/test';
import { FULL, fullMod, maker } from '../fixtures/posts.ts';
import { expect, quiet, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const tabs = (page: Page) => view(page).getByRole('navigation', { name: 'This mod' });
const part = (page: Page, name: string) => view(page).locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) });
const rows = (page: Page) => view(page).locator('main').getByRole('listitem');
const open = (page: Page, tab = '') => page.goto(`/mods${tab && `/${tab}`}/${FULL}`, { waitUntil: 'commit' });

test('the overview has the latest update and what is planned', async ({ page }) => {
  await open(page);
  const latest = part(page, 'Latest update');
  await expect(latest).toContainText('Update 1');
  await expect(latest).toContainText('Fixed 1');
  await expect(latest).not.toContainText('Update 2');
  await expect(latest.getByRole('link', { name: 'All 7 updates' })).toHaveAttribute('href', `${SITE}/mods/updates/${FULL}`);
  const planned = part(page, 'Still to do');
  await expect(planned.getByRole('listitem')).toHaveText([/Todo 1\s*Urgent/, /Todo 2/]);
  await expect(planned.getByRole('img', { name: '40%' })).toBeVisible();
  await expect(planned.getByRole('link', { name: 'All 3 todos' })).toHaveAttribute('href', `${SITE}/mods/todos/${FULL}`);
});

test('tabs open in place, and Back returns without asking for the mod again', async ({ page, server }) => {
  await open(page);
  await tabs(page).getByRole('link', { name: 'Updates' }).click();
  await expect(page).toHaveURL(`${SITE}/mods/updates/${FULL}`);
  await expect(page).toHaveTitle('Updates - Green Hill & Friends - Sonic Frontiers - GameBanana');
  await expect(tabs(page).getByRole('link', { name: 'Updates' })).toHaveAttribute('aria-current', 'page');
  await expect(view(page).getByText('Update 7')).toBeVisible();
  await expect(view(page).getByText('With update_7.zip')).toBeVisible();
  await expect(view(page).getByRole('region', { name: 'Files' })).toBeHidden();
  await page.goBack({ waitUntil: 'commit' });
  await expect(view(page).getByRole('region', { name: 'Files' })).toBeVisible();
  await expect(page).toHaveTitle('Green Hill & Friends - Sonic Frontiers - GameBanana');
  expect(server.count(`Mod/${FULL}/ProfilePage`)).toBe(1);
});

test('todos put what is open first', async ({ page }) => {
  await open(page, 'todos');
  await expect(rows(page)).toHaveText([/Todo 1\s*Urgent/, /Todo 2/, /Todo 3/]);
  await expect(view(page).getByRole('heading', { name: 'Done', exact: true })).toBeVisible();
});

test('issues say whether they are open, and nobody\'s address', async ({ page }) => {
  await open(page, 'issues');
  await expect(rows(page)).toHaveCount(12);
  await expect(rows(page).nth(0)).toContainText('Issue 1');
  await expect(rows(page).nth(0)).toContainText('Open');
  await expect(rows(page).nth(2)).toContainText('Closed');
  await expect(view(page)).not.toContainText('example.com');
});

test('the people of a mod each have a list', async ({ page }) => {
  await open(page, 'likes');
  await expect(rows(page)).toHaveCount(20);
  await expect(rows(page).first().getByRole('link', { name: 'Maker 1' })).toHaveAttribute('href', `${SITE}/members/1`);
  await expect(tabs(page).getByRole('button', { name: 'People' })).toContainText('Likes');
  await tabs(page).getByRole('button', { name: 'People' }).click();
  await tabs(page).getByRole('link', { name: 'Thankers' }).click();
  await expect(rows(page)).toHaveText([/Maker 1\s*5 points/, /Maker 2\s*10 points/]);
});

test('private collections are only counted', async ({ page }) => {
  await open(page, 'collections');
  await expect(view(page).getByRole('article')).toHaveCount(3);
  await expect(view(page).getByText('2 private collections also have it.')).toBeVisible();
});

test('the license says what is allowed', async ({ page }) => {
  await open(page, 'license');
  await expect(part(page, 'You are free to').getByRole('listitem')).toHaveText(['Download this mod']);
  await expect(part(page, 'Ask first if you want to').getByRole('listitem')).toHaveText(['Share it elsewhere']);
  await expect(part(page, 'You may not').getByRole('listitem')).toHaveText(['Sell it']);
  await expect(part(page, 'License')).toContainText('By downloading you agree to these terms.');
});

test('an empty list says so', async ({ page, server }) => {
  const none = { body: { _aMetadata: { _nRecordCount: 0, _nPerpage: 15, _bIsComplete: true }, _aRecords: [] } };
  for (const list of ['Issues', 'Subscribers']) server.set(`Mod/${FULL}/${list}`, none);
  await open(page, 'issues');
  await expect(view(page).getByText('No issues have been reported.')).toBeVisible();
  await open(page, 'subscribers');
  await expect(view(page).getByText('Nobody yet.')).toBeVisible();
});

test('a list that fails can be tried again', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Updates`, { status: 500 });
  await open(page, 'updates');
  await expect(view(page).getByText('This list could not be loaded.')).toBeVisible();
  server.set(`Mod/${FULL}/Updates`, {});
  await view(page).getByRole('button', { name: 'Try again' }).click();
  await expect(view(page).getByText('Update 1', { exact: true })).toBeVisible();
});

test('a covered mod keeps its tabs closed too', async ({ page, server }) => {
  server.set(`Mod/${FULL}/ProfilePage`, { body: fullMod(FULL, { _sInitialVisibility: 'warn' }) });
  await open(page, 'updates');
  await expect(view(page).getByRole('button', { name: 'Show it' })).toBeVisible();
  expect(server.count(`Mod/${FULL}/Updates`)).toBe(0);
});

test('a name picture is shown whole', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Likes`, { body: { _aMetadata: { _nRecordCount: 1, _bIsComplete: true }, _aRecords: [{ _tsDateAdded: 1, _aSubmitter: maker(7, { _sUpicUrl: `${SITE}/pictures/name-7.png` }) }] } });
  await open(page, 'likes');
  const name = rows(page).getByRole('img', { name: 'Maker 7' });
  // The picture is 320 by 180.
  await expect.poll(async () => { const box = (await name.boundingBox())!; return (box.width / box.height).toFixed(1); }).toBe('1.8');
});

test('each kind of change has its colour', async ({ page, server }) => {
  const kinds = ['Bugfix', 'Addition', 'Improvement', 'Removal'];
  server.set(`Mod/${FULL}/Updates`, { body: { _aMetadata: { _nRecordCount: 1, _bIsComplete: true }, _aRecords: [{ _idRow: 1, _sName: 'One', _tsDateAdded: 1, _aChangeLog: kinds.map((cat) => ({ cat, text: 'x' })) }] } });
  await open(page, 'updates');
  await expect(view(page).getByText('Bugfix')).toBeVisible();
  const colors = await Promise.all(kinds.map((kind) => view(page).getByText(kind, { exact: true }).evaluate((e) => getComputedStyle(e).color)));
  expect(new Set(colors).size).toBe(4);
});

test('on a phone a menu in the page still looks like one', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page);
  await expect(tabs(page).getByRole('button', { name: 'People' }).locator('.chevron')).toBeVisible();
});

test('a mod with issues turned off has no tab for them, and is asked about it once', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Issues`, { status: 400, body: { _sErrorCode: 'ISSUES_DISABLED', _sErrorMessage: 'Issues are not enabled for this Mod' } });
  await open(page);
  await expect(tabs(page).getByRole('link', { name: 'Updates' })).toBeVisible();
  await expect(tabs(page).getByRole('link', { name: /^Issues/ })).toHaveCount(0);
  await tabs(page).getByRole('link', { name: 'Updates' }).click();
  await expect(view(page).getByText('Update 7')).toBeVisible();
  await page.goBack({ waitUntil: 'commit' });
  await expect(view(page).getByRole('region', { name: 'Files' })).toBeVisible();
  await quiet(server);
  expect(server.count(`Mod/${FULL}/Issues`)).toBe(1);
  await open(page, 'issues');
  await expect(view(page).getByText('Issues are turned off for this mod.')).toBeVisible();
  await expect(tabs(page).getByRole('link', { name: /^Issues/ })).toHaveAttribute('aria-current', 'page');
  await expect(view(page).getByRole('button', { name: 'Add issue' })).toHaveCount(0);
  await expect(view(page).getByText('No issues have been reported.')).toHaveCount(0);
});
