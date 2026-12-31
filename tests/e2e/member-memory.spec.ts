import type { Page } from '@playwright/test';
import { bareMember, FULL_MEMBER } from '../fixtures/members.ts';
import { maker, ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, fixture, quiet, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const heading = (page: Page) => view(page).getByRole('heading', { level: 1 });
const button = (page: Page, name: string | RegExp) => view(page).locator('.member-head').getByRole('button', { name });
const figures = (page: Page) => view(page).locator('.figures');
const tab = (page: Page, name: RegExp) => view(page).getByRole('navigation', { name: /^(This member|Your profile)$/ }).getByRole('link', { name });
const asked = (server: FakeSite) => server.hits.map((h) => h.path).filter((path) => !path.startsWith('/pictures/'));
const give = (server: FakeSite, more: object, delayMs = 0) => server.set('Member/2/ProfilePage', { body: bareMember(2, { _nSubscriberCount: 3, _nBuddyCount: 12, ...more }), delayMs });
const back = (page: Page) => page.goBack({ waitUntil: 'commit' });

/** The made-up site does not know these, and what failed is rightly asked again. */
function complete(server: FakeSite, id: number): void {
  const nothing = { body: { _aMetadata: { _nRecordCount: 0, _nPerpage: 15, _bIsComplete: true }, _aRecords: [] } };
  for (const part of ['SubFeed', 'Posts', 'StatsOverview', 'Medals', 'Submissions/Sublog']) server.set(`Member/${id}/${part}`, nothing);
  server.set(`Member/${id}/Config`, { body: { _aAccess: { Post_Add: true } } });
}
async function open(page: Page, id = 2): Promise<void> {
  await page.goto(`/members/${id}`, { waitUntil: 'commit' });
  await expect(heading(page)).not.toHaveText('');
}
/** Goes on to another page of ours without loading a new one. */
async function goTo(page: Page, path: string): Promise<void> {
  await page.locator('bgbui-view main').evaluate((main, href) => {
    const a = Object.assign(document.createElement('a'), { href });
    main.append(a);
    a.click();
    a.remove();
  }, SITE + path);
  await expect(page).toHaveURL(SITE + path);
}
async function follow(page: Page, server: FakeSite): Promise<void> {
  server.set('Member/2/Subscription/Add', { body: { _bAccessorIsSubscribed: true, _idAccessorSubscriptionRow: 92, _nSubscriberCount: 4 } });
  await button(page, 'Subscribe').click();
  await expect(figures(page)).toContainText('4Subscribers');
}

test('a profile and its tab ask for the submissions once', async ({ page, server }) => {
  await open(page, FULL_MEMBER);
  await tab(page, /^Submissions/).click();
  await expect(tab(page, /^Submissions/)).toHaveAttribute('aria-current', 'page');
  await quiet(server);
  expect(server.count(`Member/${FULL_MEMBER}/Submissions/Sublog`)).toBe(1);
});

test('a profile seen a moment ago is there at once and asks nothing', async ({ page, server }) => {
  complete(server, FULL_MEMBER);
  await open(page, FULL_MEMBER);
  await quiet(server);
  const numbers = await figures(page).textContent();
  const tabs = await tab(page, /./).allTextContents();
  await goTo(page, '/games');
  await quiet(server);
  const before = asked(server).length;
  await back(page);
  await expect(heading(page)).toHaveText('Maker 20', { timeout: 300 });
  await expect(figures(page)).toHaveText(numbers!, { timeout: 100 });
  await expect(page).toHaveTitle('Maker 20 - GameBanana');
  await quiet(server);
  expect(await tab(page, /./).allTextContents()).toEqual(tabs);
  expect(asked(server).slice(before)).toEqual([]);
});

test('who you follow is still followed when you come back, also while it is asked again', async ({ page, server }) => {
  give(server, {});
  await open(page);
  await follow(page, server);
  await goTo(page, '/games');
  give(server, { _bAccessorIsSubscribed: true, _idAccessorSubscriptionRow: 92, _nSubscriberCount: 5 }, 700);
  await back(page);
  await expect(button(page, 'Subscribed')).toBeVisible({ timeout: 500 });
  await expect(figures(page)).toContainText('4Subscribers', { timeout: 100 });
  await expect(figures(page)).toContainText('5Subscribers');
});

test('an answer from before you followed someone does not undo it', async ({ page, server }) => {
  give(server, {});
  server.set('Member/Buddy/2/Request', { body: {} });
  await open(page);
  await button(page, /^Add buddy/).click();
  await expect(button(page, 'Request sent')).toBeVisible();
  await goTo(page, '/games');
  give(server, { _bBuddyRequestExistsWithAccessor: true }, 800);
  await back(page);
  await expect.poll(() => server.count('Member/2/ProfilePage')).toBe(2);
  await follow(page, server);
  await page.waitForTimeout(1000);
  await expect(button(page, 'Subscribed')).toBeVisible();
  await expect(figures(page)).toContainText('4Subscribers');
});

test('a buddy you ended it with is gone from the overview too, and stays gone', async ({ page, server }) => {
  const friends = [3, 4].map((id) => ({ _aBuddy: maker(id) }));
  server.set(`Member/${ME}/ProfilePage`, { body: bareMember(ME, { _sName: 'Sam', _bAccessorIsSubmitter: true, _nBuddyCount: 2, _aProfileModules: ['Buddies'], _aBuddies: friends }) });
  server.set(`Member/${ME}/Buddies`, { body: { _aMetadata: { _nRecordCount: 2, _nPerpage: 15, _bIsComplete: true }, _aRecords: friends } });
  server.set('Member/Buddy/3/Unbuddy', { body: {} });
  await page.goto(`/members/network/buddies/${ME}`, { waitUntil: 'commit' });
  const row = view(page).locator('.row-list li').filter({ hasText: 'Maker 3' });
  await row.getByRole('button', { name: 'Unbuddy' }).click();
  await row.getByRole('button', { name: 'End this friendship?' }).click();
  await expect(row).toHaveCount(0);
  await goTo(page, '/games');
  server.set(`Member/${ME}/ProfilePage`, { status: 500 });
  await goTo(page, `/members/${ME}`);
  await expect(heading(page)).toHaveText('Sam');
  const buddies = view(page).locator('.part', { has: page.getByRole('heading', { name: /^Buddies/ }) });
  await expect(buddies.locator('li')).toHaveCount(1);
  await expect(buddies.getByRole('heading')).toContainText('1');
});

test('a profile known from before shows when GameBanana stops answering', async ({ page, server }) => {
  give(server, {});
  await open(page);
  await follow(page, server);
  await goTo(page, '/games');
  server.set('Member/2/ProfilePage', { status: 500 });
  await back(page);
  await expect(heading(page)).toHaveText('Maker 2');
  await quiet(server);
  expect(server.count('Member/2/ProfilePage')).toBe(2);
  await expect(heading(page)).toHaveText('Maker 2');
});

test('from one member to the next nothing of the first is left', async ({ page, server }) => {
  give(server, { _sUserTitle: 'The second', _aProfileModules: ['Bio'], _aBio: [{ _sTitle: 'Song', _sValue: 'Two', _sInputType: 'text' }] });
  await open(page);
  await expect(figures(page)).toContainText('3Subscribers');
  await quiet(server);
  server.set('Member/3/StatsOverview', { status: 500 });
  await goTo(page, '/members/3');
  await expect(heading(page)).toHaveText('Maker 3');
  await quiet(server);
  await expect(view(page).locator('main')).not.toContainText(/The second|Song|Maker 2/);
  await expect(figures(page)).not.toContainText('3Subscribers');
  await back(page);
  await expect(heading(page)).toHaveText('Maker 2', { timeout: 300 });
  await expect(view(page).locator('main')).toContainText('Song');
});

test('a style is there at once when you come back, and asked for once', async ({ page, server }) => {
  server.set('Member/UiConfig', (query) => (query.get('_sUrl') === '/members/2' ? { body: { ...fixture('Member/UiConfig'), _sUberstyleUrl: 'http://files.localhost:47200/style-2.css' } } : undefined));
  complete(server, 2);
  server.set('/style-2.css', { body: 'h1 { color: rgb(255, 120, 120) } p { color: white }' });
  await open(page);
  await expect(heading(page)).toHaveCSS('color', 'rgb(255, 120, 120)');
  await goTo(page, '/games');
  await quiet(server);
  const before = asked(server).length;
  await back(page);
  await expect(heading(page)).toHaveCSS('color', 'rgb(255, 120, 120)', { timeout: 300 });
  await quiet(server);
  expect(asked(server).slice(before)).toEqual([]);
});

test('after declining a request and sending one, Back shows the one that was sent', async ({ page, server }) => {
  const requests = (way: 'Incoming' | 'Outgoing', ids: number[], delayMs = 0) =>
    server.set(`Member/${ME}/${way}BuddyRequests`, { delayMs, body: { _aMetadata: { _nRecordCount: ids.length, _nPerpage: 15, _bIsComplete: true }, _aRecords: ids.map((id) => ({ [way === 'Incoming' ? '_aSender' : '_aRecipient']: maker(id) })) } });
  give(server, { _bBuddyRequestExistsWithAccessor: true });
  requests('Incoming', [2]);
  requests('Outgoing', []);
  server.set('Member/Buddy/2/Decline', { body: {} });
  server.set('Member/Buddy/2/Request', { body: {} });
  await open(page);
  await button(page, 'Decline').click();
  await button(page, /^Add buddy/).click();
  await expect(button(page, 'Request sent')).toBeVisible();
  requests('Incoming', [], 1500);
  requests('Outgoing', [2], 1500);
  await goTo(page, '/games');
  await back(page);
  await expect(button(page, 'Request sent')).toBeVisible({ timeout: 700 });
  await expect(button(page, 'Accept')).toHaveCount(0);
});

test('a profile asks for the settings of the page once, for the account and for the style', async ({ page, server }) => {
  const config = () => server.hits.filter((h) => h.path === 'Member/UiConfig').length;
  server.set('Member/UiConfig', { delayMs: 300 });
  await open(page);
  await quiet(server);
  expect(config()).toBe(1);
  await goTo(page, '/members/20');
  await expect(heading(page)).toHaveText('Maker 20');
  await quiet(server);
  expect(config()).toBe(2);
});
