import type { Page } from '@playwright/test';
import { bare, file, FULL, fullMod, installer, issuesOf } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const head = (page: Page) => view(page).locator('.post-head');
const part = (page: Page, name: string) => view(page).locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) });
const button = (page: Page, name: string | RegExp) => head(page).getByRole('button', { name });
const open = (page: Page, path = `/mods/${FULL}`) => page.goto(path, { waitUntil: 'commit' });
const give = (server: FakeSite, more: object) => server.set(`Mod/${FULL}/ProfilePage`, { body: fullMod(FULL, more) });
/** Everything that was changed, as in `POST Mod/7/Like`. */
const changes = (server: FakeSite) => server.hits.filter((h) => h.method !== 'GET').map((h) => `${h.method} ${h.path}${h.body && ` ${h.body}`}`);

test('a like is sent once and can be taken back', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Like`, { body: { _nLikeCount: 441 }, delayMs: 200 });
  await open(page);
  await button(page, /^Like 440/).or(button(page, /^Like/)).first().dblclick();
  await expect(button(page, /^Liked/)).toContainText('441');
  await expect(button(page, /^Liked/)).toHaveAttribute('aria-pressed', 'true');
  expect(changes(server)).toEqual([`POST Mod/${FULL}/Like`]);
  server.set(`Mod/${FULL}/Like`, { body: { _nLikeCount: 440 } });
  await button(page, /^Liked/).click();
  await expect(button(page, /^Like\b/)).toContainText('440');
  expect(changes(server)).toEqual([`POST Mod/${FULL}/Like`, `DELETE Mod/${FULL}/Like`]);
});

test('a refusal says why and changes nothing', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Like`, { status: 403, body: { _sErrorCode: 'NO', _sErrorMessage: 'You are too new to like.' } });
  await open(page);
  await button(page, /^Like/).click();
  await expect(head(page).getByRole('alert')).toHaveText('You are too new to like.');
  await expect(button(page, /^Like/)).toContainText('440');
  await expect(button(page, /^Like/)).toHaveAttribute('aria-pressed', 'false');
});

test('a mod and its author are followed apart', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Subscription/Add`, { body: { _bAccessorIsSubscribed: true, _idAccessorSubscriptionRow: 91, _nSubscriberCount: 35 } });
  server.set('Member/7/Subscription/Add', { body: { _bAccessorIsSubscribed: true, _idAccessorSubscriptionRow: 92, _nSubscriberCount: 193 } });
  await open(page);
  await button(page, /^Subscribe/).click();
  await expect(button(page, /^Subscribed/)).toContainText('35');
  const author = part(page, 'Author');
  await author.getByRole('button', { name: /^Subscribe/ }).click();
  await expect(author.getByRole('button', { name: /^Subscribed/ })).toContainText('193');
  server.set('Subscription/91', { body: { _bAccessorIsSubscribed: false, _nSubscriberCount: 34 } });
  await button(page, /^Subscribed/).click();
  await expect(button(page, /^Subscribe\b/)).toContainText('34');
  expect(changes(server)).toEqual([`POST Mod/${FULL}/Subscription/Add`, 'POST Member/7/Subscription/Add', 'DELETE Subscription/91']);
});

test('thanking asks for the points first', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Thank/Add`, { body: { _nThanksCount: 6 } });
  await open(page);
  const author = part(page, 'Author');
  await author.getByRole('button', { name: 'Thank' }).click();
  expect(changes(server)).toEqual([]);
  await author.getByLabel('Points').selectOption('25');
  await author.getByRole('button', { name: 'Give 25 points' }).click();
  await expect(view(page).getByRole('status')).toHaveText('You thanked Maker 7 with 25 points.');
  await expect(author.getByRole('button', { name: 'Thank' }).first()).toContainText('Thanked6');
  expect(changes(server)).toEqual([`POST Mod/${FULL}/Thank/Add {"_nPointsToDonate":25}`]);
});

test('a menu at the bottom of the window opens upwards', async ({ page }) => {
  await open(page);
  const thank = part(page, 'Author').getByRole('button', { name: 'Thank' });
  await thank.evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().bottom - window.innerHeight + 20));
  await thank.click();
  await expect(page.locator('bgbui-view').getByRole('group', { name: 'Thank' })).toBeInViewport({ ratio: 1 });
});

test('buddies are asked, and a friendship ends after a second click', async ({ page, server }) => {
  await open(page);
  const author = part(page, 'Author');
  await author.getByRole('button', { name: 'Add buddy' }).click();
  await author.getByRole('button', { name: 'Take request back' }).click();
  await expect(author.getByRole('button', { name: 'Add buddy' })).toBeVisible();
  expect(changes(server)).toEqual(['POST Member/Buddy/7/Request', 'DELETE Member/Buddy/7/Request']);
  give(server, { _aSubmitter: { ...fullMod(1)._aSubmitter, _bAccessorIsBuddy: true } });
  await open(page);
  await author.getByRole('button', { name: 'Buddies' }).click();
  await author.getByRole('button', { name: 'End this friendship?' }).click();
  await expect(author.getByRole('button', { name: 'Add buddy' })).toBeVisible();
  expect(changes(server).at(-1)).toBe('DELETE Member/Buddy/7');
});

test('a mod goes in and out of collections, also a new one', async ({ page, server }) => {
  server.set(`Mod/${FULL}/AccessorCollections`, { body: { _aAllCollections: [{ _idRow: 1, _sName: 'Best' }, { _idRow: 2, _sName: 'Later', _bIsPrivate: true }], _aCollectionInclusions: [2] } });
  server.set('Collection/Add', { body: { _idRow: 3 } });
  await open(page);
  expect(server.count(`Mod/${FULL}/AccessorCollections`)).toBe(0);
  await button(page, 'Collect').click();
  await expect(button(page, 'Later')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Best').click();
  await expect(button(page, 'Best')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Later').click();
  await expect(button(page, 'Later')).toHaveAttribute('aria-pressed', 'false');
  await button(page, 'New collection').click();
  await head(page).getByLabel('Name').fill('Maps');
  await head(page).getByLabel('Private').check();
  await head(page).getByLabel('Password').fill('pw');
  await head(page).getByRole('button', { name: 'Add it' }).click();
  await expect(button(page, 'Maps')).toHaveAttribute('aria-pressed', 'true');
  expect(changes(server)).toEqual([
    `POST Mod/${FULL}/AddToCollection {"_idCollectionRow":1}`,
    `DELETE Mod/${FULL}/RemoveFromCollection {"_idCollectionRow":2}`,
    'POST Collection/Add {"_sName":"Maps","_bIsPrivate":true,"_sPassword":"pw"}',
    `POST Mod/${FULL}/AddToCollection {"_idCollectionRow":3}`,
  ]);
});

test('guests are sent to the login page and nothing is sent', async ({ page, server }) => {
  asGuest(server);
  await open(page);
  for (const name of ['Collect', /^Subscribe/, /^Like/]) await expect(button(page, name)).toBeVisible();
  await button(page, /^Like/).click();
  await expect(page).toHaveURL(`${SITE}/members/account/login`);
  expect(changes(server)).toEqual([]);
});

test('members can do nothing of this to their own mods', async ({ page, server }) => {
  give(server, { _bAccessorIsSubmitter: true });
  await open(page);
  await expect(button(page, 'Collect')).toBeVisible();
  for (const name of [/^Like/, /^Subscribe/]) await expect(button(page, name)).toHaveCount(0);
  await expect(part(page, 'Author').getByRole('button')).toHaveCount(0);
  await button(page, 'More').click();
  await expect(head(page).getByRole('link', { name: 'Edit' })).toHaveAttribute('href', `${SITE}/mods/edit/${FULL}`);
  await expect(button(page, 'Request ownership')).toHaveCount(0);
});

test('what GameBanana does not allow is not offered', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Config`, { body: { _aAccess: { Like_Add: false, Thank_Add: false } } });
  await open(page);
  await expect(button(page, /^Subscribe/)).toBeVisible();
  await expect(button(page, /^Like/)).toHaveCount(0);
  await expect(part(page, 'Author').getByRole('button', { name: 'Thank' })).toHaveCount(0);
});

test('ownership is asked for with a reason', async ({ page, server }) => {
  await open(page);
  await button(page, 'More').click();
  await button(page, 'Request ownership').click();
  const form = view(page).getByRole('dialog', { name: 'Request ownership' });
  await expect(form.getByRole('button', { name: 'Send the request' })).toBeDisabled();
  await form.getByLabel('Why it should be yours').fill('I made it');
  await form.getByRole('button', { name: 'Send the request' }).click();
  await expect(form).toHaveCount(0);
  expect(changes(server)).toEqual([`POST Mod/${FULL}/OwnershipRequest {"_sReason":"I made it"}`]);
});

test('a vote is placed, changed and taken back', async ({ page, server }) => {
  server.set('Poll/50/ProfilePage', { body: bare(50, { _nVoteCount: 4, _aResults: [{ _iChoice: 0, _sChoice: 'Yes', _nVotes: 3 }, { _iChoice: 1, _sChoice: 'No', _nVotes: 1 }] }) });
  await open(page, '/polls/50');
  const poll = part(page, 'Vote');
  await expect(poll.getByRole('button', { name: 'Vote' }).last()).toBeDisabled();
  await poll.getByRole('radio', { name: 'No' }).check();
  await poll.getByLabel('Anonymously').check();
  await poll.getByRole('button', { name: 'Vote' }).last().click();
  await expect(poll.getByRole('listitem')).toHaveText([/Yes\s*3\s*60%/, /No\s*2\s*40%/]);
  await poll.getByRole('button', { name: 'Vote', exact: true }).click();
  await poll.getByRole('radio', { name: 'Yes' }).check();
  await poll.getByRole('button', { name: 'Change it' }).click();
  await expect(poll.getByRole('listitem')).toHaveText([/Yes\s*4\s*80%/, /No\s*1\s*20%/]);
  await poll.getByRole('button', { name: 'Vote', exact: true }).click();
  await poll.getByRole('button', { name: 'Take it back' }).click();
  await expect(poll.getByRole('button', { name: 'Take it back' })).toHaveCount(0);
  await expect(poll.getByRole('radio', { name: 'Yes' })).not.toBeChecked();
  expect(changes(server)).toEqual(['POST Poll/50/Vote {"_iChoice":1,"_bIsAnonymous":true}', 'PATCH Poll/50/Vote {"_iChoice":0,"_bIsAnonymous":true}', 'DELETE Poll/50/Vote']);
});

test('a poll that has ended only shows its results', async ({ page, server }) => {
  server.set('Poll/50/ProfilePage', { body: bare(50, { _bVotingPeriodHasEnded: true, _aResults: [{ _iChoice: 0, _sChoice: 'Yes', _nVotes: 3 }] }) });
  await open(page, '/polls/50');
  await expect(part(page, 'Vote').getByRole('listitem')).toHaveText([/Yes\s*3\s*100%/]);
  await expect(part(page, 'Vote').getByRole('radio')).toHaveCount(0);
});

test('issues can be added, and closed by who may', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Issues`, issuesOf(2, { _aAccess: { Issue_Edit: true } }));
  await open(page, `/mods/issues/${FULL}`);
  await view(page).getByRole('button', { name: 'Add issue' }).click();
  await view(page).getByLabel('What goes wrong, and when').fill('It crashes');
  await view(page).getByRole('button', { name: 'Add issue' }).click();
  await expect(view(page).getByLabel('What goes wrong, and when')).toHaveCount(0);
  await expect.poll(() => server.count(`Mod/${FULL}/Issues`)).toBe(2);
  const first = view(page).locator('main').getByRole('listitem').first();
  await first.getByRole('button', { name: 'Close it' }).click();
  await expect(first).toContainText('Closed');
  await expect(first.getByRole('button', { name: 'Open it again' })).toBeVisible();
  expect(changes(server)[0]).toBe(`POST Mod/${FULL}/Issue/Add {"_sText":"It crashes"}`);
  expect(JSON.parse(changes(server)[1]!.replace('PATCH Issue/1 ', ''))).toMatchObject({ _idRow: 1, _sText: '<p>Issue 1</p>', _sState: 'closed' });
});

test('a file goes to a mod manager elsewhere, once that is paired', async ({ page, server }) => {
  give(server, { _aFiles: [file(1, { _aModManagerIntegrations: [installer('Hedge', 1, { _bSupportsRemoteInstall: true })] })] });
  server.set('RemoteInstall/Enroll/Hedge', { body: { _sPairingCommand: 'hedge:pair:abc' } });
  await open(page);
  const files = view(page).getByRole('region', { name: 'Files' });
  await files.getByRole('button', { name: 'Install with' }).click();
  await files.getByRole('button', { name: 'Pair Hedge Mod Manager' }).click();
  const form = view(page).getByRole('dialog', { name: 'Pair Hedge Mod Manager' });
  await form.getByRole('button', { name: 'Make a key' }).click();
  await expect(form.getByRole('link', { name: 'Pair with Hedge Mod Manager' })).toHaveAttribute('href', 'hedge:pair:abc');
  await page.keyboard.press('Escape');
  await expect(form).toHaveCount(0);
  await files.getByRole('button', { name: 'Install with' }).click();
  await files.getByRole('button', { name: 'Send to Hedge Mod Manager on another computer' }).click();
  await expect(view(page).getByRole('status')).toHaveText('Sent to Hedge Mod Manager.');
  expect(changes(server)).toEqual(['POST RemoteInstall/Enroll/Hedge', 'POST RemoteInstall/1/Hedge']);
});

test('a quick second click does not thank again', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Thank/Add`, { body: { _nThanksCount: 6 } });
  await open(page);
  const author = part(page, 'Author');
  await author.getByRole('button', { name: 'Thank' }).click();
  await author.getByRole('button', { name: 'Give 10 points' }).dblclick();
  await expect(author.getByRole('group', { name: 'Thank' })).toContainText('You gave 10 points.');
  expect(changes(server)).toHaveLength(1);
  await page.keyboard.press('Escape');
  await author.getByRole('button', { name: /^Thank/ }).click();
  await expect(author.getByRole('button', { name: 'Give 10 points' })).toBeVisible();
});

test('without an answer it says that it may have worked', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Thank/Add`, { status: 502 });
  await open(page);
  const author = part(page, 'Author');
  await author.getByRole('button', { name: 'Thank' }).click();
  await author.getByRole('button', { name: 'Give 10 points' }).click();
  await expect(author.getByRole('alert')).toContainText('it may have worked');
});

test('an issue being written survives a look at another tab', async ({ page }) => {
  await open(page, `/mods/issues/${FULL}`);
  const tabs = view(page).getByRole('navigation', { name: 'This mod' });
  await view(page).getByRole('button', { name: 'Add issue' }).click();
  await view(page).getByLabel('What goes wrong, and when').fill('It crashes');
  await tabs.getByRole('link', { name: 'Overview' }).click();
  await tabs.getByRole('link', { name: 'Issues' }).click();
  await view(page).getByRole('button', { name: 'Go on with your issue' }).click();
  await expect(view(page).getByLabel('What goes wrong, and when')).toHaveValue('It crashes');
  await view(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(view(page).getByRole('button', { name: 'Add issue' })).toBeVisible();
});
