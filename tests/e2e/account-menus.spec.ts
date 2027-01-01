import type { Page } from '@playwright/test';
import { asGuest, expect, fixture, SITE, test } from './extension';

const bar = (page: Page) => page.locator('bgbui-bar');
const button = (page: Page, name: string | RegExp) => bar(page).getByRole('button', { name });
const link = (page: Page, name: string | RegExp) => bar(page).getByRole('link', { name });
const own = (path: string) => `${SITE}${path}/1000001`;

test('the bell lists notifications', async ({ page }) => {
  await page.goto('/apps/123');
  await button(page, 'Notifications, new').click();
  const list = bar(page).getByRole('list', { name: 'Latest notifications' }).getByRole('listitem');
  await expect(list).toHaveCount(2);
  await expect(list.first()).toContainText('Chao Garden Pack');
  await expect(list.first()).toContainText('Robin commented');
  await expect(list.first()).toContainText('New');
  await expect(list.last()).not.toContainText('New');
  await expect(list.first().getByRole('link')).toHaveAttribute('href', 'https://gamebanana.com/mods/501');
  await expect(link(page, 'Reminders')).toHaveAttribute('href', own('/members/reminders'));
  await expect(link(page, 'Activity feed')).toHaveAttribute('href', `${SITE}/activity`);
});

test('notifications are marked as seen only when asked', async ({ page, server }) => {
  await page.goto('/apps/123');
  await button(page, 'Notifications, new').click();
  await expect(button(page, 'Mark all as seen')).toBeVisible();
  expect(server.hits.filter((h) => h.method !== 'GET')).toEqual([]);
  await button(page, 'Mark "Chao Garden Pack" as seen').click();
  await expect(button(page, 'Mark all as seen')).toHaveCount(0);
  const [hit] = server.hits.filter((h) => h.method !== 'GET');
  expect(hit).toMatchObject({ method: 'PATCH', path: 'Member/PersonalNotifications/MarkAsSeen' });
  expect(JSON.parse(hit!.body)).toEqual({ _aRowIds: [9001, 9002] });
});

test('all notifications can be marked as seen', async ({ page, server }) => {
  await page.goto('/apps/123');
  await button(page, 'Notifications, new').click();
  await button(page, 'Mark all as seen').click();
  await expect.poll(() => server.count('Member/PersonalNotifications/MarkAllAsSeen', 'PATCH')).toBe(1);
  await expect(button(page, /^Mark/)).toHaveCount(0);
});

test('names are shown as text', async ({ page, server }) => {
  const evil = '<img src=x onerror="document.documentElement.dataset.hacked=1">';
  const body = fixture('Member/PersonalNotifications');
  body._aRecords[0]._aFocus._sName = evil;
  body._aRecords[0]._aNotifications[0]._sSentence = `${evil}Robin commented`;
  server.set('Member/PersonalNotifications', { body });
  const config = fixture('Member/UiConfig');
  config._aSubscribedGames[2]._sName = evil;
  server.set('Member/UiConfig', { body: config });
  await page.goto('/apps/123');
  await button(page, 'Notifications, new').click();
  await expect(bar(page).getByText(evil)).toBeVisible();
  await expect(bar(page).getByText('Robin commented')).toBeVisible();
  await button(page, 'My games').click();
  await expect(bar(page).getByText(evil)).toBeVisible();
  await page.waitForTimeout(200);
  await expect(page.locator('html')).not.toHaveAttribute('data-hacked');
});

test('using the activity feed marks it as seen', async ({ page, server }) => {
  await page.goto('/apps/123');
  await button(page, 'Notifications, new').click();
  expect(server.count('Member/Activity/MarkAsSeen', 'PATCH')).toBe(0);
  await link(page, 'Activity feed').click();
  await expect(page).toHaveURL(`${SITE}/activity`);
  expect(server.count('Member/Activity/MarkAsSeen', 'PATCH')).toBe(1);
});

test('only opening the activity feed marks it, not its context menu', async ({ page, server }) => {
  await page.goto('/apps/123');
  await button(page, 'Notifications, new').click();
  await link(page, 'Activity feed').click({ button: 'right' });
  await page.waitForTimeout(300);
  expect(server.count('Member/Activity/MarkAsSeen', 'PATCH')).toBe(0);
  const opened = page.context().waitForEvent('page');
  await link(page, 'Activity feed').click({ button: 'middle' });
  await (await opened).close();
  await expect.poll(() => server.count('Member/Activity/MarkAsSeen', 'PATCH')).toBe(1);
});

test('new activity alone also shows on the bell', async ({ page, server }) => {
  server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _aNavigator: { _bHasUnseenActivities: true } } });
  await page.goto('/apps/123');
  await button(page, 'Notifications, new').click();
  await expect(link(page, 'Activity feed')).toContainText('New');
});

test('another member sees nothing of the last one', async ({ page, server }) => {
  server.set('Member/Navigator/Manage', { body: { _aGames: [] } });
  server.set('Member/Reminders/Summary', { body: { _nWithheldSubmissions: 7 } });
  await page.goto('/apps/123');
  await button(page, 'Your account, 7 withheld submissions').click();
  await expect(button(page, 'Staff tools')).toBeVisible();
  server.reset();
  server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _idMemberRow: 1000002 }, delayMs: 300 });
  server.set('Member/Reminders/Summary', { body: { _nWithheldSubmissions: 0 } });
  await page.goto('/apps/124');
  await expect(button(page, /^Your account$/)).toBeVisible();
  await button(page, /^Your account$/).click();
  await expect(link(page, 'Your profile')).toHaveAttribute('href', `${SITE}/members/1000002`);
  await page.waitForTimeout(300);
  await expect(button(page, 'Staff tools')).toHaveCount(0);
});

test('nothing new means nothing to mark', async ({ page, server }) => {
  server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _aNavigator: {} } });
  await page.goto('/apps/123');
  await button(page, 'Messages').click();
  await expect(link(page, 'Legacy PMs')).toBeVisible();
  await button(page, 'Notifications').click();
  await link(page, 'Activity feed').click();
  await expect(page).toHaveURL(`${SITE}/activity`);
  expect(server.hits.filter((h) => h.method !== 'GET')).toEqual([]);
});

test('opening messages marks them as seen', async ({ page, server }) => {
  await page.goto('/apps/123');
  await button(page, 'Messages, new').click();
  await expect.poll(() => server.count('Member/Navigator/MarkAsSeen', 'PATCH')).toBe(1);
  expect(JSON.parse(server.hits.find((h) => h.method === 'PATCH')!.body)).toEqual({ _sPane: 'Messages' });
  await expect(button(page, 'Messages, new')).toHaveCount(0);
  await expect(link(page, 'Profile messages')).toHaveAttribute('href', own('/members/messages'));
  await expect(link(page, 'Posts')).toHaveAttribute('href', own('/members/submissions/posts'));
  await expect(link(page, 'Legacy PMs')).toHaveAttribute('href', `${SITE}/pms`);
});

test('a conversation opens where it can be read and answered', async ({ page }) => {
  await page.goto('/apps/123');
  await button(page, 'Messages, new').click();
  await button(page, /About your mod/).click();
  await expect(page.locator('#SecondaryNav')).toBeVisible();
  await expect(page).toHaveURL(`${SITE}/apps/123`);
});

test('conversations of an unknown shape do not break the menu', async ({ page, server }) => {
  server.set('DirectMessages', { body: { _aRecords: [{ odd: true }] } });
  await page.goto('/apps/123');
  await button(page, 'Messages, new').click();
  await expect(link(page, 'Legacy PMs')).toBeVisible();
  await expect(button(page, 'New message')).toBeVisible();
});

test('the avatar menu has everything in order', async ({ page }) => {
  await page.goto('/apps/123');
  await button(page, 'Your account, 1 withheld submission').click();
  const panel = bar(page).getByRole('group', { name: 'Your account' });
  await expect(link(page, /^Sam/)).toHaveAttribute('href', own('/members/stats/points'));
  await expect(link(page, /^Sam/)).toContainText('1,234 points');
  await expect(panel.locator('a, button')).toHaveText([
    'Sam1,234 points',
    'Your profile',
    'My uploads',
    'My activity',
    'People',
    'Account status1',
    'Settings',
    'View original page',
    'Log out',
  ]);
  await expect(link(page, 'Your profile')).toHaveAttribute('href', own('/members'));
  await expect(link(page, 'My uploads')).toHaveAttribute('href', `${SITE}/?bgbui=uploads`);
  await expect(link(page, 'Settings')).toHaveAttribute('href', `${SITE}/?bgbui=settings/account`);
  await expect(link(page, 'Log out')).toHaveAttribute('href', `${SITE}/members/account/logout`);
});

test('nothing withheld means no warning', async ({ page, server }) => {
  server.set('Member/Reminders/Summary', { body: { _nWithheldSubmissions: 0 } });
  await page.goto('/apps/123');
  await button(page, /^Your account$/).click();
  await expect(link(page, 'Account status')).toHaveText('Account status');
});

test('staff tools are only for staff', async ({ page, server }) => {
  server.set('Member/Navigator/Manage', { body: { _aGames: [] } });
  await page.goto('/apps/123');
  await button(page, /^Your account/).click();
  await button(page, 'Staff tools').click();
  await expect(page.locator('#SecondaryNav')).toBeVisible();
});

test('a member\'s own shortcuts are links', async ({ page, server }) => {
  const body = { ...fixture('Member/Navigator/Personal'), _sShortcuts: '<a href="/mods/9">My best mod</a><script>1</script>' };
  server.set('Member/Navigator/Personal', { body });
  await page.goto('/apps/123');
  await button(page, /^Your account/).click();
  const shortcuts = bar(page).getByRole('list', { name: 'Your shortcuts' });
  await expect(shortcuts.getByRole('link', { name: 'My best mod' })).toHaveAttribute('href', `${SITE}/mods/9`);
});

test('view original page shows the same page', async ({ page }) => {
  await page.goto('/apps/123');
  await button(page, /^Your account/).click();
  await button(page, 'View original page').click();
  await expect(page.locator('#PrimaryNav')).toBeVisible();
  await expect(page).toHaveURL(`${SITE}/apps/123`);
});

test('view original page on our Settings shows Control Center', async ({ page }) => {
  await page.goto('/?bgbui=settings', { waitUntil: 'commit' });
  await button(page, /^Your account/).click();
  await button(page, 'View original page').click();
  await expect(page.locator('#PrimaryNav')).toBeVisible();
  await expect(page).toHaveURL(own('/members/settings'));
});

test('guests can view the original page too', async ({ page, server }) => {
  asGuest(server);
  await page.goto('/apps/123');
  await expect(link(page, 'Log in')).toBeVisible();
  await expect(button(page, /^(Notifications|Messages|Your account)/)).toHaveCount(0);
  await button(page, 'Browse').click();
  await button(page, 'View original page').click();
  await expect(page.locator('#PrimaryNav')).toBeVisible();
});

test('logging out forgets the account', async ({ page, server }) => {
  await page.goto('/apps/123');
  await button(page, /^Your account/).click();
  asGuest(server);
  await link(page, 'Log out').click();
  await expect(page).toHaveURL(`${SITE}/members/account/logout`);
  await expect(link(page, 'Log in')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('bgbui:account'))).not.toContain('1000001');
  expect(await page.evaluate(() => sessionStorage.getItem('bgbui:withheld'))).toBeNull();
});

test('logging in changes the bar on a page visited before', async ({ page, server }) => {
  asGuest(server);
  await page.goto('/apps/123');
  await expect(link(page, 'Log in')).toBeVisible();
  await link(page, 'Log in').click();
  server.reset();
  await page.goto('/apps/123');
  await expect(button(page, /^Your account/)).toBeVisible();
  await expect(link(page, 'Log in')).toHaveCount(0);
});

test('a page the browser restores asks again who is visiting', async ({ page, server }) => {
  asGuest(server);
  await page.goto('/apps/123');
  await expect(link(page, 'Log in')).toBeVisible();
  server.reset();
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(button(page, /^Your account/)).toBeVisible();
});

test('one failing menu does not break the bar', async ({ page, server }) => {
  server.set('Member/PersonalNotifications', { status: 500 });
  await page.goto('/apps/123');
  await button(page, 'Notifications, new').click();
  await expect(bar(page).getByText('Notifications could not be loaded.')).toBeVisible();
  await expect(link(page, 'Reminders')).toBeVisible();
  await button(page, /^Your account/).click();
  await expect(link(page, 'Settings')).toBeVisible();
  await button(page, 'Notifications, new').click();
  await button(page, "Open GameBanana's own page").click();
  await expect(page.locator('#SecondaryNav')).toBeVisible();
});

test('the whole bar fits at 360 pixels', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await page.goto('/apps/123');
  const last = button(page, /^Your account/);
  const box = (await last.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(360);
  expect(box.y).toBeLessThan(20);
});

const manyNotifications = (server: { set: Function }, pages = 2) =>
  server.set('Member/PersonalNotifications', (query: URLSearchParams) => {
    const nr = Number(query.get('_nPage') ?? 1);
    const [record] = fixture('Member/PersonalNotifications')._aRecords;
    return {
      body: {
        _aMetadata: { _nPerpage: 15, _bIsComplete: nr >= pages },
        _aRecords: Array.from({ length: 15 }, (_, i) => ({
          ...record,
          _bIsSeen: true,
          _aRowIds: [nr * 100 + i],
          _aFocus: { ...record._aFocus, _sName: `Post ${nr}-${i}` },
        })),
      },
    };
  });

test('older notifications can be reached', async ({ page, server }) => {
  manyNotifications(server);
  await page.goto('/apps/123');
  await button(page, 'Notifications, new').click();
  const list = bar(page).getByRole('list', { name: 'Latest notifications' }).locator('> li');
  await expect(list).toHaveCount(15);
  await button(page, 'Show older').focus();
  await page.keyboard.press('Enter');
  await expect(list).toHaveCount(30);
  await expect(link(page, /^Post 2-0/)).toBeFocused();
  await expect(button(page, 'Show older')).toHaveCount(0);
});

test('older notifications that fail to load can be asked for again', async ({ page, server }) => {
  manyNotifications(server);
  await page.goto('/apps/123');
  await button(page, 'Notifications, new').click();
  await expect(link(page, /^Post 1-0/)).toBeVisible();
  server.set('Member/PersonalNotifications', { status: 500 });
  await button(page, 'Show older').click();
  await expect(bar(page).getByText('Older notifications could not be loaded.')).toBeVisible();
  await expect(link(page, /^Post 1-0/)).toBeVisible();
  manyNotifications(server);
  await button(page, 'Show older').click();
  await expect(link(page, /^Post 2-14/)).toBeAttached();
});

test('a notification says when it was, and what came with it', async ({ page, server }) => {
  const body = fixture('Member/PersonalNotifications');
  body._aRecords[0]._aFocus._sInitialVisibility = 'warn';
  Object.assign(body._aRecords[0]._aNotifications[0], {
    _tsDate: Date.now() / 1000 - 2 * 86400 - 60,
    _iPoints: 3,
    _aLinks: { 'https://gamebanana.com/posts/77': 'View comment', 'javascript:alert(1)': 'Bad' },
  });
  server.set('Member/PersonalNotifications', { body });
  await page.goto('/apps/123');
  await button(page, 'Notifications, new').click();
  const first = bar(page).getByRole('list', { name: 'Latest notifications' }).locator('> li').first();
  await expect(first).toContainText('2 days ago');
  await expect(first).toContainText('+3 points');
  await expect(first).toContainText('Sensitive');
  await expect(first.getByRole('link', { name: 'View comment' })).toHaveAttribute('href', 'https://gamebanana.com/posts/77');
  await expect(first.getByText('Bad')).toHaveCount(0);
});

for (const name of ['Mark "Chao Garden Pack" as seen', 'Mark all as seen']) {
  test(`Escape still closes the bell after "${name}"`, async ({ page }) => {
    await page.goto('/apps/123');
    await button(page, 'Notifications, new').click();
    await button(page, name).click();
    await expect(button(page, name)).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(link(page, 'Reminders')).toHaveCount(0);
    await expect(button(page, /^Notifications/)).toBeFocused();
  });
}

test('menus say what they list', async ({ page, server }) => {
  server.set('DirectMessages', { body: { _aRecords: [] } });
  await page.goto('/apps/123');
  await button(page, 'My games').click();
  await expect(bar(page).getByText('Games you follow', { exact: true })).toBeVisible();
  await button(page, 'Notifications, new').click();
  await expect(bar(page).getByText('Notifications', { exact: true })).toBeVisible();
  await expect(link(page, 'Reminders')).toHaveText('Reminders');
  await expect(link(page, 'Reminders').locator('svg')).toBeVisible();
  await button(page, 'Messages, new').click();
  await expect(bar(page).getByText('Messages', { exact: true })).toBeVisible();
  await expect(bar(page).getByText('No messages.')).toBeVisible();
});

test('a menu that was open before shows what it had at once, and asks again', async ({ page, server }) => {
  await page.goto('/apps/123');
  await button(page, 'Notifications, new').click();
  const list = bar(page).getByRole('list', { name: 'Latest notifications' }).getByRole('listitem');
  await expect(list).toHaveCount(2);
  await button(page, 'Messages, new').click();
  await expect(bar(page).getByRole('list', { name: 'Conversations' })).toBeVisible();
  const slow = fixture('Member/PersonalNotifications');
  slow._aRecords = slow._aRecords.slice(0, 1);
  server.set('Member/PersonalNotifications', { body: slow, delayMs: 700 });
  server.set('DirectMessages', { status: 500, delayMs: 700 });
  await button(page, /^Notifications/).click();
  await expect(list).toHaveCount(2, { timeout: 300 });
  await expect(list).toHaveCount(1);
  await button(page, /^Messages/).click();
  await expect(bar(page).getByRole('list', { name: 'Conversations' })).toBeVisible({ timeout: 300 });
  await expect.poll(() => server.count('DirectMessages')).toBe(2);
  await page.waitForTimeout(900);
  // It could not be refreshed, so what is known stays.
  await expect(bar(page).getByRole('list', { name: 'Conversations' })).toBeVisible();
});

test('what is marked as seen stays so, also when a refresh was under way', async ({ page, server }) => {
  await page.goto('/apps/123');
  await button(page, 'Notifications, new').click();
  await expect(button(page, 'Mark all as seen')).toBeVisible();
  await page.keyboard.press('Escape');
  server.set('Member/PersonalNotifications', { delayMs: 700 });
  await button(page, 'Notifications, new').click();
  await button(page, 'Mark all as seen').click();
  await expect(button(page, 'Mark all as seen')).toHaveCount(0);
  await page.waitForTimeout(1000);
  await expect(button(page, 'Mark all as seen')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await button(page, /^Notifications/).click();
  await expect(bar(page).getByRole('list', { name: 'Latest notifications' })).toBeVisible({ timeout: 300 });
  await expect(button(page, 'Mark all as seen')).toHaveCount(0);
});

for (const leave of [false, true]) {
  test(`a notification that was not shown yet is not marked as seen with the others${leave ? ', also when the bell closes' : ''}`, async ({ page, server }) => {
    await page.goto('/apps/123');
    await button(page, 'Notifications, new').click();
    await expect(button(page, 'Mark all as seen')).toBeVisible();
    await page.keyboard.press('Escape');
    const body = fixture('Member/PersonalNotifications');
    const [first] = body._aRecords;
    body._aRecords.unshift({ ...first, _aRowIds: [9100], _bIsSeen: false, _aFocus: { ...first._aFocus, _sName: 'Just In' } });
    server.set('Member/PersonalNotifications', { body, delayMs: 700 });
    await button(page, 'Notifications, new').click();
    await button(page, 'Mark all as seen').click();
    if (leave) await page.keyboard.press('Escape');
    await expect.poll(() => server.count('Member/PersonalNotifications/MarkAsSeen', 'PATCH')).toBe(1);
    expect(server.count('Member/PersonalNotifications/MarkAllAsSeen', 'PATCH')).toBe(0);
    expect(JSON.parse(server.hits.find((h) => h.method === 'PATCH')!.body)).toEqual({ _aRowIds: [9001, 9002] });
    if (leave) return;
    await expect(button(page, 'Mark "Just In" as seen')).toBeVisible();
    await expect(button(page, 'Mark "Chao Garden Pack" as seen')).toHaveCount(0);
    await button(page, 'Mark all as seen').click();
    await expect.poll(() => server.count('Member/PersonalNotifications/MarkAllAsSeen', 'PATCH')).toBe(1);
  });
}

test('the number at Reminders is how many that page lists', async ({ page, server }) => {
  const list = 'Member/1000001/Reminders';
  for (const [reply, text] of [
    [{ body: { _aWithheldSubmissions: [{}, {}] } }, 'Reminders2'],
    [{ body: { _aWithheldSubmissions: [] } }, 'Reminders'],
    // GameBanana sometimes answers with nothing at all, and its page then says "No reminders!".
    [{ body: '' }, 'Reminders'],
    [{ status: 500 }, 'Reminders'],
  ] as const) {
    server.reset();
    server.set(list, reply);
    await page.goto('/apps/123');
    await button(page, 'Notifications, new').click();
    await expect.poll(() => server.count(list)).toBe(1);
    await page.waitForTimeout(200);
    await expect(link(page, 'Reminders')).toHaveText(text);
  }
});
