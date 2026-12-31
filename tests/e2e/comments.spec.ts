import type { Page } from '@playwright/test';
import { bare, commentOf, commentsOf, FULL, fullMod } from '../fixtures/posts.ts';
import { asGuest, expect, fixture, SITE, test } from './extension';

const comments = (page: Page) => page.locator('bgbui-view').getByRole('region', { name: 'Comments' });
/** Only the comments themselves, not their replies. */
const top = (page: Page) => comments(page).locator('.thread > li');
const LIST = `Mod/${FULL}/Posts`;

async function open(page: Page, id = FULL) {
  await page.goto(`/mods/${id}`, { waitUntil: 'commit' });
  await page.locator('bgbui-view').getByRole('button', { name: /^\d\S* comments?$/ }).click();
}

test('comments are only asked for when someone comes near them', async ({ page, server }) => {
  await page.goto(`/mods/${FULL}`, { waitUntil: 'commit' });
  await expect(comments(page).getByRole('heading', { name: 'Comments 23' })).toBeAttached();
  expect(server.count(LIST)).toBe(0);
  await comments(page).scrollIntoViewIfNeeded();
  await expect(top(page).first()).toContainText('Comment 1');
  expect(server.count(LIST)).toBe(1);
});

test('the author\'s comment is pinned, with their name picture, signature and stamps', async ({ page }) => {
  await open(page);
  const first = top(page).first();
  await expect(first).toContainText('Author');
  await expect(first).toContainText('Pinned');
  await expect(first.getByRole('link', { name: 'Maker 7' })).toHaveAttribute('href', `${SITE}/members/7`);
  await expect(first.getByRole('img', { name: 'Maker 7' })).toHaveAttribute('src', /name-7/);
  await expect(first.locator('.signature')).toHaveAttribute('title', 'Fast');
  await first.getByRole('button', { name: /Agree 3.*Rude 1/ }).click();
  await expect(first.getByRole('link', { name: 'Maker 3' })).toHaveAttribute('href', `${SITE}/members/3`);
});

test('names stay text for who chose that', async ({ page, server }) => {
  const config = fixture('Member/UiConfig');
  config._aNavOptions = { ...config._aNavOptions, _bEnableUpics: false };
  server.set('Member/UiConfig', { body: config });
  await open(page);
  await expect(top(page).first()).toContainText('Maker 7');
  await expect(top(page).first().locator('.name-picture')).toHaveCount(0);
});

test('titles, edits, pictures and what was removed', async ({ page }) => {
  await open(page);
  await expect(top(page).nth(1)).toContainText('Night owl');
  await expect(top(page).nth(1)).toContainText('edited');
  await expect(top(page).nth(2)).toContainText('This comment was removed');
  await expect(top(page).nth(3)).toContainText('Comment 5');
  await expect(top(page).nth(3)).not.toContainText('Bananite');
  await expect(top(page).nth(3).getByRole('listitem')).toHaveCSS('border-top-width', '0px');
  await expect(top(page).nth(3).locator('a[href$="shown.png"] img')).toHaveAttribute('src', /shown-220/);
});

test('replies open in place, and theirs too', async ({ page, server }) => {
  await open(page);
  const first = top(page).first();
  await first.getByRole('button', { name: '2 replies' }).click();
  await expect(first.getByText('Reply 101')).toBeVisible();
  await first.getByRole('button', { name: 'Show more replies' }).click();
  await expect(first.getByText('Reply 122')).toBeVisible();
  await first.getByRole('button', { name: '1 reply' }).click();
  await expect(first.getByText('Reply 10101')).toBeVisible();
  await first.getByRole('button', { name: 'Hide replies' }).first().click();
  await expect(first.getByText('Reply 101', { exact: true })).toBeHidden();
  await first.getByRole('button', { name: '2 replies' }).click();
  await expect(first.getByText('Reply 101', { exact: true })).toBeVisible();
  expect(server.count('Post/1/Posts')).toBe(2);
});

test('newest first, and more', async ({ page }) => {
  await open(page);
  await expect(top(page)).toHaveCount(14);
  await comments(page).getByRole('button', { name: 'Show more comments' }).click();
  await expect(top(page)).toHaveCount(22);
  await expect(comments(page).getByRole('button', { name: 'Show more comments' })).toHaveCount(0);
  await comments(page).getByRole('button', { name: 'Newest' }).click();
  await expect(top(page).first()).toContainText('Comment 23');
  await expect(comments(page).getByRole('button', { name: 'Newest' })).toHaveAttribute('aria-pressed', 'true');
});

test('a comment in another language can be translated and back', async ({ page, server }) => {
  server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _sLangPref: 'en', _aTranslationLabels: ['Translate', 'Show Original'] } });
  await open(page);
  await expect(top(page).first().getByRole('button', { name: 'Translate' })).toHaveCount(0);
  const spanish = top(page).nth(1);
  await spanish.getByRole('button', { name: 'Translate' }).click();
  await expect(spanish).toContainText('Hello everyone');
  await spanish.getByRole('button', { name: 'Show Original' }).click();
  await expect(spanish).toContainText('Hola a todos');
});

test('the address of a comment can be copied', async ({ page, browserWithExtension }) => {
  await browserWithExtension.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: SITE });
  await open(page);
  await top(page).first().getByRole('button', { name: 'Copy link' }).click();
  await expect(page.locator('bgbui-view').getByRole('status')).toHaveText('Link copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${SITE}/posts/1`);
});

test('locked, hidden and empty comments', async ({ page, server }) => {
  server.set(`Mod/${FULL}/ProfilePage`, { body: fullMod(FULL, { _sCommentsMode: 'locked' }) });
  await open(page);
  await expect(comments(page)).toContainText('Comments are locked. You can read them, but not add any.');
  await expect(top(page).first()).toBeVisible();

  server.set('Mod/12/ProfilePage', { body: fullMod(12, { _sCommentsMode: 'hidden' }) });
  await page.goto('/mods/12', { waitUntil: 'commit' });
  await expect(page.locator('bgbui-view').getByRole('region', { name: 'Files' })).toBeVisible();
  await expect(comments(page)).toHaveCount(0);

  server.set('Question/13/ProfilePage', { body: bare(13, { _nPostCount: 0 }) });
  server.set('Question/13/Posts', commentsOf(0)(new URLSearchParams()));
  await page.goto('/questions/13', { waitUntil: 'commit' });
  await expect(comments(page)).toContainText('No answers yet.');
});

test('guests can read, and are told where to log in', async ({ page, server }) => {
  asGuest(server);
  await open(page);
  await expect(top(page).first()).toContainText('Comment 1');
  await expect(comments(page).getByRole('link', { name: 'Log in' })).toHaveAttribute('href', `${SITE}/members/account/login`);
  await expect(comments(page).getByRole('link', { name: 'Report' })).toHaveCount(0);
});

test('a list that fails can be asked for again', async ({ page, server }) => {
  server.set(LIST, { status: 500, body: {} });
  await open(page);
  await expect(comments(page).getByRole('alert')).toContainText('could not be loaded');
  server.set(LIST, commentsOf(3)(new URLSearchParams()));
  await comments(page).getByRole('button', { name: 'Try again' }).click();
  await expect(top(page).first()).toContainText('Comment 1');
});

test('a heading in a comment stays smaller than those of the page', async ({ page, server }) => {
  server.set(LIST, { body: { _aMetadata: { _nRecordCount: 1, _bIsComplete: true }, _aRecords: [commentOf(1, { _sText: '<h1>LOUD</h1>' })] } });
  await open(page);
  await expect(top(page).getByRole('heading', { name: 'LOUD' })).toHaveCSS('font-size', '17px');
});
