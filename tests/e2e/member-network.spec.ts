import type { Page } from '@playwright/test';
import { record } from '../fixtures/lists.ts';
import { guild } from '../fixtures/members.ts';
import { maker, ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, SITE, test } from './extension';

const NOW = Math.floor(Date.now() / 1000);
const DAY = 86_400;
const view = (page: Page) => page.locator('bgbui-view');
const rows = (page: Page) => view(page).locator('.row-list li');
const parts = (page: Page) => view(page).getByRole('navigation', { name: 'Lists' });
const button = (page: Page, name: string | RegExp) => view(page).locator('.row-list').getByRole('button', { name });
const open = (page: Page, path: string) => page.goto(`/members/${path}`, { waitUntil: 'commit' });
const list = (records: object[], total = records.length) => ({ body: { _aMetadata: { _nRecordCount: total, _nPerpage: 15, _bIsComplete: total <= records.length }, _aRecords: records } });
const asked = (server: FakeSite, path: string) => server.hits.filter((h) => h.path === path).map((h) => Object.fromEntries(new URLSearchParams(h.query)));
const changes = (server: FakeSite) => server.hits.filter((h) => h.method !== 'GET').map((h) => `${h.method} ${h.path}${h.body && ` ${h.body}`}`);
const subscription = (row: number, model: string, what: object) => ({ _idRow: row, _aSubscription: { _sModelName: model, ...what }, _tsDateAdded: NOW - DAY });

/** Two of everything in every list of this member. */
function fill(server: FakeSite, id: number) {
  const of = (path: string, records: object[]) => server.set(`Member/${id}/${path}`, list(records));
  const buddy = (key: string, n: number, more: object = {}) => ({ [key]: maker(n), _tsDateAdded: NOW - n * 365 * DAY, ...more });
  of('Buddies', [buddy('_aBuddy', 3, { _aOnlineStatus: { _bIsOnline: true } }), buddy('_aBuddy', 4, { _aOnlineStatus: { _bIsOnline: false, _tsLastSeenTime: NOW - 5 * DAY } })]);
  of('IncomingBuddyRequests', [buddy('_aSender', 5), buddy('_aSender', 6)]);
  of('OutgoingBuddyRequests', [buddy('_aRecipient', 7), buddy('_aRecipient', 8)]);
  of('Subscribers', [buddy('_aSubscriber', 9, { _idRow: 901 }), buddy('_aSubscriber', 10, { _idRow: 902 })]);
  server.set(`Member/${id}/BuddiesSummary`, { body: { _nTotalBuddyCount: 2, _nIncomingRequestsCount: 2, _nOutgoingRequestsCount: 2 } });
  server.set(`Member/${id}/Subscriptions`, (query) => {
    const model = query.get('_sModelName')!;
    const what = (n: number) => (model === 'Member' ? maker(n) : record(model === 'Content' ? 'Mod' : model, n));
    return list([11, 12].map((n) => subscription(n * 100, model === 'Content' ? 'Mod' : model, what(n))));
  });
  of('Studios', [7, 8].map((n) => guild(n, { _aGuildMember: { _sRole: 'Leader' }, _nMemberCount: n })));
  of('Clubs', [9, 10].map((n) => guild(n, { _sName: `Club ${n}`, _sProfileUrl: `${SITE}/clubs/${n}` })));
  for (const path of ['LikedSubmissions', 'ThankedSubmissions', 'VotedPolls', 'RatedIdeas', 'ContributedBounties', 'AwardedBounties', 'ParticipatedContests', 'SolvedQuestions']) of(path, [record('Mod', 21), record('Sound', 22)]);
}

test('the network of a member, list by list', async ({ page, server }) => {
  fill(server, 20);
  await open(page, '20');
  await view(page).getByRole('link', { name: 'Network' }).click();
  await expect(page).toHaveURL(`${SITE}/members/network/buddies/20`);
  await expect(parts(page).getByRole('link')).toHaveText(['Buddies', 'Subscribers', 'Subscriptions', 'Studios', 'Clubs']);
  await expect(parts(page).getByRole('link', { name: 'Buddies' })).toHaveAttribute('aria-current', 'page');
  await expect(view(page).locator('.row-list')).toContainText('2 buddies');
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).first()).toContainText('Maker 3Online, buddies for 3 years');
  await expect(rows(page).last()).toContainText('Maker 4Seen 5 days ago, buddies for 4 years');
  await expect(rows(page).first().getByRole('link')).toHaveAttribute('href', `${SITE}/members/3`);

  await parts(page).getByRole('link', { name: 'Subscribers' }).click();
  await expect(page).toHaveURL(`${SITE}/members/network/subscribers/20`);
  await expect(rows(page).first()).toContainText('Maker 9Since ');

  await parts(page).getByRole('link', { name: 'Studios' }).click();
  await expect(rows(page).first()).toContainText('Studio 7Leader, 7 members');
  await expect(rows(page).first().getByRole('link')).toHaveAttribute('href', `${SITE}/studios/7`);

  await parts(page).getByRole('link', { name: 'Clubs' }).click();
  await expect(page).toHaveURL(`${SITE}/members/network/clubs/20`);
  await expect(rows(page).first()).toContainText('Club 9');
});

test('what a member follows, by kind and by address', async ({ page, server }) => {
  fill(server, 20);
  await open(page, 'network/subscriptions/20');
  const kinds = view(page).getByRole('group', { name: 'Kind' });
  await expect(rows(page).first()).toContainText('Mod 11');
  expect(asked(server, 'Member/20/Subscriptions')[0]).toEqual({ _nPage: '1', _sModelName: 'Content' });
  await expect(kinds.getByRole('button')).toHaveText(['Submissions', 'Members', 'Studios', 'Games']);
  await kinds.getByRole('button', { name: 'Members' }).click();
  await expect(rows(page).first()).toContainText('Maker 11');
  await expect(page).toHaveURL(`${SITE}/members/network/subscriptions/20?selectedTab=1`);
  for (const [tab, model] of [[1, 'Member'], [2, 'Studio'], [3, 'Game']] as const) {
    await open(page, `network/subscriptions/20?selectedTab=${tab}`);
    await expect(kinds.getByRole('button').nth(tab)).toHaveAttribute('aria-pressed', 'true');
    await expect(rows(page).first()).toContainText(model === 'Member' ? 'Maker 11' : `${model} 11`);
    expect(asked(server, 'Member/20/Subscriptions').at(-1)).toEqual({ _nPage: '1', _sModelName: model });
  }
});

test('the lists of a member', async ({ page, server }) => {
  fill(server, 20);
  await open(page, '20');
  await view(page).getByRole('link', { name: 'Lists', exact: true }).click();
  await expect(page).toHaveURL(`${SITE}/members/lists/likes/20`);
  const names = ['Liked', 'Thanked', 'Voted polls', 'Rated ideas', 'Contributed bounties', 'Awarded bounties', 'Contests', 'Solved questions'];
  await expect(parts(page).getByRole('link')).toHaveText(names);
  for (const [i, path] of ['LikedSubmissions', 'ThankedSubmissions', 'VotedPolls', 'RatedIdeas', 'ContributedBounties', 'AwardedBounties', 'ParticipatedContests', 'SolvedQuestions'].entries()) {
    await parts(page).getByRole('link', { name: names[i] }).click();
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).first()).toContainText('Mod 21');
    await expect.poll(() => server.count(`Member/20/${path}`)).toBe(1);
  }
});

test('nobody can change the lists of someone else, or see their requests', async ({ page, server }) => {
  fill(server, 20);
  for (const path of ['network/buddies/20?selectedTab=1', 'network/buddies/20?selectedTab=2', 'network/subscribers/20', 'network/subscriptions/20', 'network/studios/20', 'network/clubs/20', 'lists/likes/20']) {
    await open(page, path);
    await expect(rows(page)).toHaveCount(2);
    await expect(view(page).locator('.row-act'), path).toHaveCount(0);
    await expect(view(page).getByRole('group', { name: 'Buddies' })).toHaveCount(0);
    if (path.includes('buddies')) await expect(rows(page).first()).toContainText('Maker 3');
  }
  expect(server.hits.filter((h) => /BuddyRequests|BuddiesSummary/.test(h.path))).toEqual([]);
});

for (const [what, path, counted, click, sure, sent] of [
  ['a friendship ends', 'network/buddies', '1 buddy', 'Unbuddy', 'End this friendship?', 'DELETE Member/Buddy/3'],
  ['a request is accepted', 'network/buddies/?selectedTab=1', '1 request', 'Accept', '', 'PATCH Member/Buddy/5/Accept'],
  ['a request is declined', 'network/buddies/?selectedTab=1', '1 request', 'Decline', '', 'PATCH Member/Buddy/5/Decline'],
  ['a request is taken back', 'network/buddies/?selectedTab=2', '1 request', 'Withdraw', '', 'DELETE Member/Buddy/7/Request'],
  ['a subscriber is removed', 'network/subscribers', '1 subscriber', 'Remove', 'Remove this subscriber?', 'DELETE Subscription/901/Revoke'],
  ['a subscription to a post ends', 'network/subscriptions', '1 subscription', 'Unsubscribe', '', 'DELETE Subscription/1100'],
  ['a subscription to a member ends', 'network/subscriptions/?selectedTab=1', '1 subscription', 'Unsubscribe', '', 'DELETE Subscription/1100'],
  ['a subscription to a studio ends', 'network/subscriptions/?selectedTab=2', '1 subscription', 'Unsubscribe', '', 'DELETE Subscription/1100'],
  ['a subscription to a game ends', 'network/subscriptions/?selectedTab=3', '1 subscription', 'Unsubscribe', '', 'DELETE Subscription/1100'],
  ['a studio is left', 'network/studios', '1 studio', 'Leave', 'Leave this studio?', `PATCH Member/${ME}/LeaveGuild {"_sGuildType":"Studio","_idGuildRow":7}`],
  ['a club is left', 'network/clubs', '1 club', 'Leave', 'Leave this club?', `PATCH Member/${ME}/LeaveGuild {"_sGuildType":"Club","_idGuildRow":9}`],
  ['a like is removed', 'lists/likes', '1 submission', 'Remove like', '', 'DELETE Mod/21/Like'],
] as const) {
  test(`on your own profile ${what}`, async ({ page, server }) => {
    fill(server, ME);
    server.set(/^\w+ (\S+)/.exec(sent)![1]!, { delayMs: 200, body: {} });
    await open(page, path.includes('?') ? path.replace('/?', `/${ME}?`) : `${path}/${ME}`);
    await expect(rows(page)).toHaveCount(2);
    const one = rows(page).first().getByRole('button', { name: click, exact: true });
    if (sure) {
      await one.click();
      expect(changes(server)).toEqual([]);
      await rows(page).first().getByRole('button', { name: sure }).click();
    } else await one.dblclick();
    await expect(rows(page)).toHaveCount(1);
    await expect(view(page).locator('.row-list')).toContainText(counted);
    expect(changes(server)).toEqual([sent]);
  });
}

test('what you no longer follow is gone from your list after Back', async ({ page, server }) => {
  const mod = subscription(700, 'Mod', { ...record('Mod', 11), _bAccessorIsSubscribed: true });
  server.set(`Member/${ME}/Subscriptions`, list([mod]));
  server.set('Mod/11/ProfilePage', { body: { _idRow: 11, _sName: 'Mod 11', _bIsPrivate: false, _tsDateAdded: NOW, _bAccessorIsSubscribed: true, _idAccessorSubscriptionRow: 700, _nSubscriberCount: 1, _aSubmitter: maker(7) } });
  server.set('Subscription/700', { body: { _bAccessorIsSubscribed: false, _nSubscriberCount: 0 } });
  await open(page, `network/subscriptions/${ME}`);
  await rows(page).first().getByRole('link').first().click();
  await view(page).locator('.post-head').getByRole('button', { name: /^Subscribed/ }).click();
  await expect(view(page).locator('.post-head').getByRole('button', { name: /^Subscribe\b/ })).toBeVisible();
  server.set(`Member/${ME}/Subscriptions`, list([]));
  await page.goBack({ waitUntil: 'commit' });
  await expect(parts(page)).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
});

test('the numbers elsewhere on your profile follow', async ({ page, server }) => {
  fill(server, ME);
  await open(page, `${ME}`);
  const buddies = view(page).locator('.part', { has: page.getByRole('heading', { name: /^Buddies/ }) });
  await expect(buddies).toContainText('12');
  await expect(buddies.locator('li')).toHaveCount(2);
  await view(page).getByRole('link', { name: 'Network' }).click();
  await button(page, 'Unbuddy').first().click();
  await button(page, 'End this friendship?').click();
  await expect(rows(page)).toHaveCount(1);
  const which = view(page).getByRole('group', { name: 'Buddies' });
  await expect(which.getByRole('button')).toHaveText(['Your buddies', 'Requests to you2', 'Your requests2']);
  await which.getByRole('button', { name: /^Requests to you/ }).click();
  await expect(page).toHaveURL(`${SITE}/members/network/buddies/${ME}?selectedTab=1`);
  await button(page, 'Decline').first().click();
  await expect(which.getByRole('button', { name: /^Requests to you/ })).toContainText('1');
  await parts(page).getByRole('link', { name: 'Subscribers' }).click();
  await button(page, 'Remove').first().click();
  await button(page, 'Remove this subscriber?').click();
  await expect(view(page).locator('.figures')).toContainText('339Subscribers');
  await view(page).getByRole('link', { name: 'Overview' }).click();
  await expect(buddies).toContainText('11');
  await expect(buddies.locator('li')).toHaveCount(1);
});

test('what GameBanana refuses stays, with the reason', async ({ page, server }) => {
  fill(server, ME);
  server.set(`Member/${ME}/LeaveGuild`, { status: 403, body: { _sErrorCode: 'NO', _sErrorMessage: 'You are the only leader.' } });
  await open(page, `network/studios/${ME}`);
  await button(page, 'Leave').first().click();
  await button(page, 'Leave this studio?').click();
  await expect(rows(page).first().getByRole('alert')).toHaveText('You are the only leader.');
  await expect(rows(page)).toHaveCount(2);
});

test('with the keyboard the next row is ready after one is gone', async ({ page, server }) => {
  fill(server, ME);
  await open(page, `lists/likes/${ME}`);
  await button(page, 'Remove like').first().focus();
  await page.keyboard.press('Enter');
  await expect(rows(page)).toHaveCount(1);
  await expect(button(page, 'Remove like')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(view(page).getByText('You have not liked anything yet.')).toBeVisible();
  await expect(parts(page).getByRole('link', { name: 'Liked' })).toBeFocused();
});

for (const [path, api, said] of [
  ['network/buddies', 'Buddies', 'No buddies yet.'],
  ['network/subscribers', 'Subscribers', 'No subscribers yet.'],
  ['network/subscriptions', 'Subscriptions', 'Nothing here yet.'],
  ['network/studios', 'Studios', 'Not in a studio.'],
  ['network/clubs', 'Clubs', 'Not in a club.'],
  ['lists/votedpolls', 'VotedPolls', 'Nothing here yet.'],
] as const) {
  test(`${path} without anything, and when it does not load`, async ({ page, server }) => {
    server.set(`Member/20/${api}`, { status: 500 });
    await open(page, `${path}/20`);
    await expect(view(page).getByText('This list could not be loaded.')).toBeVisible();
    server.set(`Member/20/${api}`, list([]));
    await view(page).getByRole('button', { name: 'Try again' }).click();
    await expect(view(page).getByText(said)).toBeVisible();
  });
}

test('guests see the lists too', async ({ page, server }) => {
  asGuest(server);
  fill(server, 20);
  await open(page, 'network/buddies/20');
  await expect(rows(page)).toHaveCount(2);
});

const medal = (n: number, name: string, grade: string) => ({ _idRow: n, _sName: name, _sImage: `${SITE}/pictures/medals/m_${n}.png`, _sGrade: grade, _tsDateAdded: NOW - n * DAY });

test('medals by grade, with their names and dates', async ({ page, server }) => {
  server.set('Member/20/Medals', { body: { _aRecords: [medal(1, 'First', 'normal'), medal(2, 'Second', 'legendary'), medal(3, 'Third', 'normal'), medal(4, 'Odd', 'unheard')] } });
  await open(page, '20');
  await view(page).getByRole('navigation', { name: 'This member' }).getByRole('link', { name: 'Medals' }).click();
  await expect(page).toHaveURL(`${SITE}/members/stats/medals/20`);
  await expect(parts(page).getByRole('link')).toHaveText(['Medals', 'Progress']);
  await expect(view(page).locator('.medal-list').locator('xpath=preceding-sibling::h3[1]')).toHaveText(['Legendary 1', 'Normal 2', 'Other 1']);
  await expect(view(page).locator('.medal-list li')).toHaveText(['Second2 days ago', 'First1 day ago', 'Third3 days ago', 'Odd4 days ago']);
});

test('how far someone is with the medals they do not have', async ({ page, server }) => {
  const about = (file: string, name: string) => ({ _aMedal: [file, name, 'normal'] });
  server.set('Member/20/MedalProgress', { body: { _aFlattenedAllMedals: [about('a_1.png', 'Few'), about('b_1.png', 'Many')], _aMedalProgress: { 'a_1.png': 0.25, 'b_1.png': 0.755 } } });
  await open(page, 'stats/medalprogress/20');
  const all = view(page).locator('.medal-list li');
  await expect(all).toHaveText(['Many75%', 'Few25%']);
  const [bar, filled] = await all.first().locator('.meter').evaluate((e) => [e.clientWidth, e.firstElementChild!.getBoundingClientRect().width]);
  expect(filled! / bar!).toBeCloseTo(0.755, 1);
});

for (const [path, api, what] of [['medals', 'Medals', 'The medals'], ['medalprogress', 'MedalProgress', 'The progress']] as const) {
  test(`${what.toLowerCase()} can be tried again`, async ({ page, server }) => {
    server.set(`Member/20/${api}`, { status: 500 });
    await open(page, `stats/${path}/20`);
    await expect(view(page).getByRole('alert')).toContainText(`${what} could not be loaded.`);
    server.set(`Member/20/${api}`, { body: { _aRecords: [] } });
    await view(page).getByRole('button', { name: 'Try again' }).click();
    await expect(view(page).getByText(path === 'medals' ? 'No medals yet.' : 'Nothing here yet.')).toBeVisible();
  });
}

for (const width of [1440, 360]) {
  test(`nothing scrolls sideways at ${width} pixels`, async ({ page, server }) => {
    fill(server, ME);
    await page.setViewportSize({ width, height: 800 });
    for (const path of [`network/buddies/${ME}?selectedTab=1`, `network/subscriptions/${ME}`, `network/subscriptions/${ME}?selectedTab=1`, `network/subscriptions/${ME}?selectedTab=3`, `network/studios/${ME}`, `lists/likes/${ME}`]) {
      await open(page, path);
      await expect(rows(page)).toHaveCount(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
    }
  });
}

test('on a phone the chosen tab and list are in view', async ({ page, server }) => {
  fill(server, 20);
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, 'network/clubs/20');
  await expect(rows(page)).toHaveCount(2);
  await expect(parts(page).getByRole('link', { name: 'Clubs' })).toBeInViewport({ ratio: 0.9 });
  await expect(view(page).getByRole('navigation', { name: 'This member' }).getByRole('link', { name: 'Network' })).toBeInViewport({ ratio: 0.9 });
});
