import type { Page } from '@playwright/test';
import { bare, commentOf, commentsOf, FULL, fullMod, issuesOf, maker, ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, quiet, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const head = (page: Page) => view(page).locator('.post-head');
const button = (page: Page, name: string | RegExp) => head(page).getByRole('button', { name });
const part = (page: Page, name: string) => view(page).locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) });
const author = (page: Page) => part(page, 'Author');
const comments = (page: Page) => view(page).getByRole('region', { name: 'Comments' });
const top = (page: Page) => comments(page).locator('.thread > li');
const title = (page: Page) => view(page).getByRole('heading', { level: 1 });
const POST = `Mod/${FULL}/ProfilePage`;
const give = (server: FakeSite, more: object, delayMs = 0) => server.set(POST, { body: fullMod(FULL, more), delayMs });

const asked = (server: FakeSite) => server.hits.map((h) => h.path).filter((path) => !path.startsWith('/pictures/'));

const open = async (page: Page, path = `/mods/${FULL}`) => {
  await page.goto(path, { waitUntil: 'commit' });
  await expect(head(page)).toBeVisible();
};
async function leave(page: Page): Promise<void> {
  await view(page).getByRole('navigation', { name: 'Breadcrumbs' }).getByRole('link').first().click();
  await expect(view(page).locator('.post')).toHaveCount(0);
}
/** Following the author makes what is known of a post old, so it is asked for again. */
async function makeOld(page: Page, server: FakeSite): Promise<void> {
  server.set('Member/7/Subscription/Add', { body: { _bAccessorIsSubscribed: true, _idAccessorSubscriptionRow: 92, _nSubscriberCount: 193 } });
  await author(page).getByRole('button', { name: /^Subscribe/ }).click();
  await expect(author(page).getByRole('button', { name: /^Subscribed/ })).toContainText('193');
}

test('a post seen a moment ago is there at once and asks nothing', async ({ page, server }) => {
  await open(page);
  await quiet(server);
  const name = await title(page).textContent();
  await leave(page);
  await quiet(server);
  const before = asked(server).length;
  await page.goBack({ waitUntil: 'commit' });
  await expect(title(page)).toHaveText(name!, { timeout: 300 });
  await expect(page).toHaveTitle(new RegExp(name!.trim()));
  await expect(button(page, /^Like/)).toBeVisible();
  await quiet(server);
  expect(asked(server).slice(before)).toEqual([]);
});

test('what you did with a post is still there when you come back', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Like`, { body: { _nLikeCount: 441 } });
  server.set(`Mod/${FULL}/Subscription/Add`, { body: { _bAccessorIsSubscribed: true, _idAccessorSubscriptionRow: 91, _nSubscriberCount: 35 } });
  server.set(`Mod/${FULL}/Thank/Add`, { body: { _nThanksCount: 6 } });
  await open(page);
  await button(page, /^Like/).click();
  await expect(button(page, /^Liked/)).toContainText('441');
  await button(page, /^Subscribe/).click();
  await expect(button(page, /^Subscribed/)).toContainText('35');
  await author(page).getByRole('button', { name: 'Thank' }).click();
  await author(page).getByRole('button', { name: /^Give/ }).click();
  await expect(author(page).getByRole('button', { name: /^Thank/ })).toContainText('6');
  await leave(page);
  await page.goBack({ waitUntil: 'commit' });
  await expect(button(page, /^Liked/)).toContainText('441');
  await expect(button(page, /^Subscribed/)).toContainText('35');
  await expect(author(page).getByRole('button', { name: /^Thank/ })).toContainText('6');
  await quiet(server);
  expect(server.count(POST)).toBe(1);
});

test('a vote is still there when you come back', async ({ page, server }) => {
  server.set('Poll/50/ProfilePage', { body: bare(50, { _nVoteCount: 4, _aResults: [{ _iChoice: 0, _sChoice: 'Yes', _nVotes: 3 }, { _iChoice: 1, _sChoice: 'No', _nVotes: 1 }] }) });
  await open(page, '/polls/50');
  const poll = part(page, 'Vote');
  await poll.getByRole('radio', { name: 'No' }).check();
  await poll.getByRole('button', { name: 'Vote' }).last().click();
  await expect(poll.getByRole('listitem')).toHaveText([/Yes\s*3\s*60%/, /No\s*2\s*40%/]);
  await leave(page);
  await page.goBack({ waitUntil: 'commit' });
  await expect(poll.getByRole('radio', { name: 'No' })).toBeChecked();
  await expect(poll.getByRole('button', { name: 'Take it back' })).toBeVisible();
});

test('your collections with a post stay as you left them', async ({ page, server }) => {
  server.set(`Mod/${FULL}/AccessorCollections`, { body: { _aAllCollections: [{ _idRow: 5, _sName: 'Best' }], _aCollectionInclusions: [] } });
  await open(page);
  await button(page, 'Collect').click();
  await head(page).getByRole('button', { name: 'Best' }).click();
  await expect(head(page).getByRole('button', { name: 'Best' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await leave(page);
  await page.goBack({ waitUntil: 'commit' });
  server.set(`Mod/${FULL}/AccessorCollections`, { status: 500 });
  await button(page, 'Collect').click();
  await expect(head(page).getByRole('button', { name: 'Best' })).toHaveAttribute('aria-pressed', 'true');
});

test('a new comment stays when you come back, and is in the other order too', async ({ page, server }) => {
  const mine = commentOf(900, { _aPoster: maker(ME), _sText: '<p>Lovely work</p>' });
  const list = `Mod/${FULL}/Posts`;
  server.set(`Mod/${FULL}/Post/Add`, { body: { _aPost: mine } });
  await open(page);
  await view(page).getByRole('button', { name: /^\S+ comments$/ }).click();
  await expect(top(page).first()).toBeVisible();
  await comments(page).getByRole('button', { name: 'Add comment' }).click();
  await page.keyboard.type('Lovely work');
  await comments(page).getByRole('button', { name: 'Post comment' }).click();
  await expect(top(page).first()).toContainText('Lovely work');
  const withMine = (query: URLSearchParams) => {
    const { body } = commentsOf(23)(query) as { body: any };
    return { body: { ...body, _aRecords: [mine, ...body._aRecords] }, delayMs: 1200 };
  };
  server.set(list, withMine);
  await comments(page).getByRole('button', { name: 'Newest' }).click();
  await expect(top(page).nth(1)).toContainText('Comment 23');
  await expect(top(page).first()).toContainText('Lovely work');
  await leave(page);
  await page.goBack({ waitUntil: 'commit' });
  await expect(comments(page).getByRole('heading', { name: 'Comments 24' })).toBeAttached();
  await comments(page).scrollIntoViewIfNeeded();
  await expect(top(page).first()).toContainText('Lovely work', { timeout: 600 });
});

test('a reply stays when you come back', async ({ page, server }) => {
  server.set('Post/2', { body: { _aPost: commentOf(901, { _aPoster: maker(ME), _sText: '<p>My answer</p>' }) } });
  await open(page);
  await view(page).getByRole('button', { name: /^\S+ comments$/ }).click();
  const second = top(page).nth(1);
  await second.getByRole('button', { name: 'Reply' }).click();
  await page.keyboard.type('My answer');
  await comments(page).locator('.write').getByRole('button', { name: 'Reply' }).click();
  await expect(second.locator('.replies').getByText('My answer')).toBeVisible();
  await leave(page);
  server.set(`Mod/${FULL}/Posts`, (query) => ({ ...(commentsOf(23)(query) as object), delayMs: 3000 }));
  server.set('Post/2/Posts', { status: 500 });
  await page.goBack({ waitUntil: 'commit' });
  await comments(page).scrollIntoViewIfNeeded();
  await second.getByRole('button', { name: /^\d+ repl/ }).click();
  await expect(second.locator('.replies').getByText('My answer')).toBeVisible();
});

test('a post that is refreshed does not undo what you did meanwhile', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Like`, { body: { _nLikeCount: 441 } });
  await open(page);
  await makeOld(page, server);
  await leave(page);
  give(server, { _nLikeCount: 440 }, 800);
  await page.goBack({ waitUntil: 'commit' });
  await expect.poll(() => server.count(POST)).toBe(2);
  await button(page, /^Like/).click();
  await expect(button(page, /^Liked/)).toContainText('441');
  await page.waitForTimeout(1000);
  await expect(button(page, /^Liked/)).toContainText('441');
});

test('a post known from before shows when GameBanana stops answering', async ({ page, server }) => {
  await open(page);
  const name = await title(page).textContent();
  await makeOld(page, server);
  await leave(page);
  server.set(POST, { status: 500 });
  await page.goBack({ waitUntil: 'commit' });
  await expect(title(page)).toHaveText(name!);
  await quiet(server);
  expect(server.count(POST)).toBe(2);
  await expect(title(page)).toHaveText(name!);
  await expect(view(page).getByText('This page could not be loaded.')).toHaveCount(0);
});

test('a refresh shows what is new and leaves a text you are writing', async ({ page, server }) => {
  await open(page);
  await makeOld(page, server);
  await leave(page);
  give(server, { _sName: 'A better name', _bIsLiked: false }, 1200);
  await page.goBack({ waitUntil: 'commit' });
  await comments(page).getByRole('button', { name: 'Add comment' }).click();
  const box = comments(page).getByRole('textbox', { name: 'Add a comment' });
  await box.pressSequentially('Half a tho');
  await expect(title(page)).toHaveText('A better name');
  await box.pressSequentially('ught');
  await expect(box).toHaveText('Half a thought');
  await expect(page).toHaveTitle(/^A better name/);
});

test('after no clear answer, coming back asks how things are', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Like`, { status: 500 });
  await open(page);
  await button(page, /^Like/).click();
  await expect(head(page).getByRole('alert')).toContainText('it may have worked');
  await leave(page);
  give(server, { _nLikeCount: 441, _bAccessorHasLiked: true });
  await page.goBack({ waitUntil: 'commit' });
  await expect.poll(() => server.count(POST)).toBe(2);
});

test('another post is not mixed up with the one before it', async ({ page, server }) => {
  await open(page);
  const first = await title(page).textContent();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const other = view(page).locator(`.tile a[href*="/mods/"]:not([href*="/${FULL}"], [href*="/cats/"])`).first();
  const { pathname } = new URL((await other.getAttribute('href'))!);
  server.set(`Mod${pathname.slice(pathname.lastIndexOf('/'))}/Issues`, issuesOf(0));
  await other.click();
  await expect(title(page)).toHaveText(`Mod ${pathname.split('/').pop()}`);
  await expect(button(page, /^Like\b/)).not.toContainText('440');
  await quiet(server);
  const before = asked(server).length;
  await page.goBack({ waitUntil: 'commit' });
  await expect(title(page)).toHaveText(first!);
  await expect(button(page, /^Like\b/)).toContainText('440');
  await page.goForward({ waitUntil: 'commit' });
  await expect(title(page)).not.toHaveText(first!);
  await quiet(server);
  expect(asked(server).slice(before)).toEqual([]);
});

test('following a post counts, also when you leave before the answer', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Subscription/Add`, { body: { _bAccessorIsSubscribed: true, _idAccessorSubscriptionRow: 91, _nSubscriberCount: 35 }, delayMs: 700 });
  await open(page);
  await button(page, /^Subscribe/).click();
  await leave(page);
  await page.waitForTimeout(900);
  await page.goBack({ waitUntil: 'commit' });
  await expect(button(page, /^Subscribed/)).toContainText('35');
});

test('a comment counts, also when you leave before the answer', async ({ page, server }) => {
  const mine = commentOf(900, { _aPoster: maker(ME), _sText: '<p>Lovely work</p>' });
  server.set(`Mod/${FULL}/Post/Add`, { body: { _aPost: mine }, delayMs: 700 });
  await open(page);
  await view(page).getByRole('button', { name: /^\S+ comments$/ }).click();
  await expect(top(page).first()).toBeVisible();
  await comments(page).getByRole('button', { name: 'Add comment' }).click();
  await page.keyboard.type('Lovely work');
  await comments(page).getByRole('button', { name: 'Post comment' }).click();
  await leave(page);
  await page.waitForTimeout(900);
  server.set(`Mod/${FULL}/Posts`, (query) => {
    const { body } = commentsOf(23)(query) as { body: any };
    return { body: { ...body, _aRecords: [mine, ...body._aRecords] } };
  });
  await page.goBack({ waitUntil: 'commit' });
  await comments(page).scrollIntoViewIfNeeded();
  await expect(top(page).first()).toContainText('Lovely work');
});
