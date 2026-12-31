import type { Page } from '@playwright/test';
import { bareMember } from '../fixtures/members.ts';
import { maker, ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const head = (page: Page) => view(page).locator('.member-head');
const button = (page: Page, name: string | RegExp) => head(page).getByRole('button', { name });
const open = (page: Page, id = 2) => page.goto(`/members/${id}`, { waitUntil: 'commit' });
const give = (server: FakeSite, more: object) => server.set('Member/2/ProfilePage', { body: bareMember(2, { _nSubscriberCount: 3, _nBuddyCount: 12, ...more }) });
const changes = (server: FakeSite) => server.hits.filter((h) => h.method !== 'GET').map((h) => `${h.method} ${h.path}${h.body && ` ${h.body}`}`);
const asked = (server: FakeSite, way: 'Incoming' | 'Outgoing', ids: number[]) =>
  server.set(`Member/${ME}/${way}BuddyRequests`, { body: { _aMetadata: { _nRecordCount: ids.length, _nPerpage: 15, _bIsComplete: true }, _aRecords: ids.map((id) => ({ [way === 'Incoming' ? '_aSender' : '_aRecipient']: maker(id) })) } });
const openDonate = async (page: Page) => {
  await button(page, 'More').click();
  await button(page, 'Donate points').click();
  return view(page).getByRole('dialog', { name: 'Donate points to Maker 2' });
};

test('a member is followed, and the number of subscribers follows', async ({ page, server }) => {
  give(server, {});
  server.set('Member/2/Subscription/Add', { delayMs: 200, body: { _bAccessorIsSubscribed: true, _idAccessorSubscriptionRow: 92, _nSubscriberCount: 4 } });
  server.set('Subscription/92', { body: { _bAccessorIsSubscribed: false, _nSubscriberCount: 3 } });
  await open(page);
  await button(page, 'Subscribe').dblclick();
  await expect(button(page, 'Subscribed')).toHaveAttribute('aria-pressed', 'true');
  await expect(view(page).locator('.figures')).toContainText('4Subscribers');
  await button(page, 'Subscribed').click();
  await expect(view(page).locator('.figures')).toContainText('3Subscribers');
  expect(changes(server)).toEqual(['POST Member/2/Subscription/Add', 'DELETE Subscription/92']);
});

test('a buddy request is sent and taken back', async ({ page, server }) => {
  give(server, {});
  server.set('Member/Buddy/2/Request', { body: {} });
  await open(page);
  await expect(button(page, /^Add buddy/)).toContainText('12');
  await button(page, /^Add buddy/).click();
  await button(page, 'Request sent').click();
  await expect(button(page, /^Add buddy/)).toBeVisible();
  expect(changes(server)).toEqual(['POST Member/Buddy/2/Request', 'DELETE Member/Buddy/2/Request']);
});

test('a request this visitor sent earlier can be taken back', async ({ page, server }) => {
  give(server, { _bBuddyRequestExistsWithAccessor: true });
  asked(server, 'Incoming', []);
  asked(server, 'Outgoing', [2]);
  await open(page);
  await expect(button(page, 'Request sent')).toBeVisible();
});

for (const accept of [true, false]) {
  test(`a request from this member can be ${accept ? 'accepted' : 'declined'}`, async ({ page, server }) => {
    give(server, { _bBuddyRequestExistsWithAccessor: true });
    asked(server, 'Incoming', [2]);
    asked(server, 'Outgoing', []);
    server.set(`Member/Buddy/2/${accept ? 'Accept' : 'Decline'}`, { body: {} });
    await open(page);
    await expect(head(page)).toContainText('Wants to be your buddy');
    await button(page, accept ? 'Accept' : 'Decline').click();
    await expect(button(page, accept ? /^Buddies/ : /^Add buddy/)).toContainText(accept ? '13' : '12');
    expect(changes(server)).toEqual([`PATCH Member/Buddy/2/${accept ? 'Accept' : 'Decline'}`]);
  });
}

test('a request in neither list leads to the requests', async ({ page, server }) => {
  give(server, { _bBuddyRequestExistsWithAccessor: true });
  asked(server, 'Incoming', []);
  asked(server, 'Outgoing', []);
  await open(page);
  await expect(head(page).getByRole('link', { name: 'Buddy request' })).toHaveAttribute('href', `${SITE}/members/network/buddies/${ME}?selectedTab=1`);
});

test('a friendship ends after a second click', async ({ page, server }) => {
  give(server, { _bAccessorIsBuddy: true });
  server.set('Member/Buddy/2', { body: {} });
  await open(page);
  await button(page, /^Buddies/).click();
  expect(changes(server)).toEqual([]);
  await button(page, 'End this friendship?').click();
  await expect(button(page, /^Add buddy/)).toContainText('11');
  expect(changes(server)).toEqual(['DELETE Member/Buddy/2']);
});

test('points are donated once, and GameBanana says so', async ({ page, server }) => {
  server.set('Member/2/DonatePoints', { delayMs: 200, body: { _sSuccessMessage: 'You donated <b>50</b> points!' } });
  await open(page);
  const form = await openDonate(page);
  await form.getByLabel('How many').fill('50');
  await form.getByLabel('Message').fill('Thanks');
  await form.getByRole('button', { name: 'Donate 50 points to Maker 2' }).dblclick();
  await expect(view(page).getByRole('status')).toHaveText('You donated 50 points!');
  await expect(form).toHaveCount(0);
  expect(changes(server)).toEqual(['POST Member/2/DonatePoints {"_nAmount":50,"_sMessage":"Thanks"}']);
});

test('an amount that cannot be given cannot be sent', async ({ page, server }) => {
  await open(page);
  const form = await openDonate(page);
  await form.getByLabel('Message').fill('Thanks');
  const send = form.getByRole('button', { name: /^Donate/ });
  await form.getByLabel('How many').fill('1');
  await expect(send).toHaveText('Donate 1 point to Maker 2');
  await expect(send).toBeEnabled();
  for (const wrong of ['', '0', '-5', '1.5', '99999999']) {
    await form.getByLabel('How many').fill(wrong);
    await expect(send, wrong).toBeDisabled();
  }
  expect(changes(server)).toEqual([]);
});

test('a refused donation keeps what was written', async ({ page, server }) => {
  server.set('Member/2/DonatePoints', { status: 403, body: { _sErrorCode: 'NO', _sErrorMessage: 'You are too new to donate.' } });
  await open(page);
  const form = await openDonate(page);
  await form.getByLabel('How many').fill('5');
  await form.getByLabel('Message').fill('Thanks');
  await form.getByRole('button', { name: /^Donate/ }).click();
  await expect(form.getByRole('alert')).toHaveText('You are too new to donate.');
  await expect(form.getByLabel('How many')).toHaveValue('5');
  await expect(form.getByLabel('Message')).toHaveValue('Thanks');
});

for (const act of ['Subscribe', 'Add buddy', 'Donate points']) {
  test(`guests who click ${act} go to the login page and nothing is sent`, async ({ page, server }) => {
    asGuest(server);
    await open(page);
    if (act === 'Donate points') await button(page, 'More').click();
    await button(page, new RegExp(`^${act}`)).click();
    await expect(page).toHaveURL(/\/members\/account\/login/);
    expect(changes(server)).toEqual([]);
  });
}

test('members can do nothing of this to themselves', async ({ page }) => {
  await open(page, ME);
  await button(page, 'More').click();
  await expect(head(page).getByRole('button', { name: 'Copy link' })).toBeVisible();
  await expect(head(page).getByRole('button', { name: /Subscribe|buddy|Donate/i })).toHaveCount(0);
});
