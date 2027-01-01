import type { Page } from '@playwright/test';
import { record } from '../fixtures/lists.ts';
import { bare, FULL, fullMod, maker } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, fixture, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const head = (page: Page) => view(page).locator('.post-head');
const tabs = (page: Page) => view(page).getByRole('navigation', { name: 'This mod' });
const notice = (page: Page, name: string) => view(page).locator('.notice').filter({ has: page.getByRole('heading', { name }) });
const open = (page: Page, path = `/mods/${FULL}`) => page.goto(path, { waitUntil: 'commit' });
const changes = (server: FakeSite) => server.hits.filter((h) => h.method !== 'GET').map((h) => `${h.method} ${h.path}`);
const original = (path: string) => `${SITE}${path}?bgbui=original`;

const RIGHTS = { Update_Add: true, Todo_Add: true, Post_Add: true, WithholdPost_ListRecords: true, WithholdPost_Add: true };
/** A mod of the visitor. */
function own(server: FakeSite, more: object = {}, rights: object = RIGHTS): void {
  server.set(`Mod/${FULL}/ProfilePage`, { body: fullMod(FULL, { _bAccessorIsSubmitter: true, ...more }) });
  server.set(`Mod/${FULL}/Config`, { body: { _aAccess: rights, _bAccessorIsSubmitter: true } });
}
const hold = (more: object = {}) => ({
  _bIsWithheld: true,
  _aWithholdNotice: {
    _tsDateWithheld: Date.now() / 1000 - 86_400 - 60,
    _sType: 'softhold',
    _bIsInReview: false,
    _aWithholder: maker(9),
    _aRulesViolated: [
      { _sCode: 'R.1: One', _sText: '<p>First rule</p>', _sFixInstructions: '<p>Fix the first</p>', _bIsAddressed: true },
      { _sCode: 'R.2: Two', _sText: '<p>Second rule</p>', _sFixInstructions: '<p>Fix the second</p>' },
    ],
    ...more,
  },
});

test('the owner gets to everything GameBanana has for managing a post', async ({ page, server }) => {
  own(server);
  await open(page);
  await expect(head(page).getByRole('link', { name: 'Edit' })).toHaveAttribute('href', `${SITE}/mods/edit/${FULL}`);
  await expect(head(page).getByRole('button', { name: 'Add update' })).toBeVisible();
  await head(page).getByRole('button', { name: 'Admin' }).click();
  const items = head(page).getByRole('group').getByRole('link');
  await expect(items).toHaveText(['Ownership requests', 'Points log', 'Permits', 'Withhold', 'Tickets', 'History', /Analytics/, 'Trash']);
  expect(await items.evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).pathname))).toEqual(
    ['ownershipreqs', 'pointslog', 'permits', 'withhold', 'tickets', 'history', 'analytics', 'trash'].map((name) => `/mods/admin/${name}/${FULL}`),
  );
  await page.keyboard.press('Escape');
  await head(page).getByRole('button', { name: 'More' }).click();
  await expect(head(page).getByRole('link', { name: 'Report' })).toBeVisible();
});

const analytics = async (page: Page) => {
  await open(page);
  await head(page).getByRole('button', { name: 'Admin' }).click();
  return head(page).getByRole('group').locator('a').filter({ hasText: 'Analytics' });
};
const refused = (code: string) => ({ status: 400, body: { _sErrorCode: code, _sErrorMessage: 'Analytics are not available' } });

test('analytics open when GameBanana keeps them', async ({ page, server }) => {
  own(server);
  server.set(`Mod/${FULL}/AnalyticsPage`, { body: { _aConfig: {}, _aAnalytics: {} } });
  const item = await analytics(page);
  await expect(item).toHaveText('AnalyticsViews, downloads and more per day');
  await expect(item).toHaveAttribute('href', `${SITE}/mods/admin/analytics/${FULL}`);
});

test('analytics that need an unlock lead to the unlocks', async ({ page, server }) => {
  own(server);
  server.set(`Mod/${FULL}/AnalyticsPage`, refused('ANALYTICS_DISABLED'));
  const item = await analytics(page);
  await expect(item).toHaveText('AnalyticsLocked. Costs points, or comes with Ripe');
  await expect(item).toHaveAttribute('href', /^https?:.*\/members\/settings\/unlocks\/\d+#analytics$/);
});

test('analytics that are off lead to the edit page', async ({ page, server }) => {
  own(server);
  server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _aEnabledUnlocks: ['analytics'] } });
  server.set(`Mod/${FULL}/AnalyticsPage`, refused('ANALYTICS_DISABLED'));
  const item = await analytics(page);
  await expect(item).toHaveText('AnalyticsOff. Turn them on under Settings when you edit');
  await expect(item).toHaveAttribute('href', `${SITE}/mods/edit/${FULL}`);
});

test('the menu keeps its size when the answer about analytics comes', async ({ page, server }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  own(server);
  server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _aEnabledUnlocks: ['analytics'] } });
  server.set(`Mod/${FULL}/AnalyticsPage`, { ...refused('ANALYTICS_DISABLED'), delayMs: 600 });
  const item = await analytics(page);
  const panel = head(page).locator('.panel');
  await expect(item).toContainText('Views, downloads');
  const before = await panel.boundingBox();
  await expect(item).toContainText('Off. Turn them on');
  const after = await panel.boundingBox();
  expect(after).toEqual(before);
  expect(after!.x + after!.width).toBeLessThanOrEqual(360);
});

test('analytics without numbers yet lead nowhere', async ({ page, server }) => {
  own(server);
  server.set(`Mod/${FULL}/AnalyticsPage`, { body: refused('ANALYTICS_NOT_RECORDED').body });
  const item = await analytics(page);
  await expect(item).toHaveText('AnalyticsOn, but nothing is recorded yet');
  await expect(item).not.toHaveAttribute('href');
});

test('a moderator only hears that analytics are off', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Config`, { body: { _aAccess: { Withhold: true } } });
  server.set(`Mod/${FULL}/AnalyticsPage`, refused('ANALYTICS_DISABLED'));
  const item = await analytics(page);
  await expect(item).toHaveText('AnalyticsOff for this mod');
  await expect(item).not.toHaveAttribute('href');
});

test('the owner sees the likes and subscribers without the buttons', async ({ page, server }) => {
  own(server);
  await open(page);
  await expect(head(page)).toContainText('440 likes');
  await expect(head(page)).toContainText('34 subscribers');
  await expect(head(page).getByRole('button', { name: /^(Like|Subscribe)/ })).toHaveCount(0);
});

test('others get none of it', async ({ page, server }) => {
  server.set(`Mod/${FULL}/ProfilePage`, { body: fullMod(FULL, hold({ _bIsInReview: true })) });
  await open(page);
  await expect(notice(page, 'This mod is withheld')).toContainText('It is restricted until the author has fixed what is wrong.');
  await expect(head(page).getByRole('button', { name: /^Like/ })).toBeVisible();
  await expect(head(page).getByRole('link', { name: 'Edit' })).toHaveCount(0);
  await expect(head(page).getByRole('button', { name: 'Add update' })).toHaveCount(0);
  await expect(head(page).getByRole('button', { name: 'Admin' })).toHaveCount(0);
  await expect(notice(page, 'This mod is withheld').getByRole('link', { name: 'Go to withhold page' })).toHaveCount(0);
  await expect(notice(page, 'This mod is withheld')).not.toContainText('review');
  expect(server.hits.some((h) => h.path.endsWith('/Tips'))).toBe(false);
});

test('someone with a permit can edit and update, but not manage', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Config`, { body: { _aAccess: { Update_Add: true, Todo_Add: true } } });
  await open(page);
  await expect(head(page).getByRole('link', { name: 'Edit' })).toBeVisible();
  await expect(head(page).getByRole('button', { name: 'Add update' })).toBeVisible();
  await expect(head(page).getByRole('button', { name: 'Admin' })).toHaveCount(0);
});

test('a withheld post tells its owner what is wrong and leads to the moderators', async ({ page, server }) => {
  own(server, hold({ _sNotes: '<p>See the second picture</p>' }), { ...RIGHTS, WithholdReview_Add: true });
  await open(page);
  const box = notice(page, 'This mod is withheld');
  await expect(box).toContainText('Withheld 1 day ago by Maker 9');
  await expect(box).toContainText('softhold');
  await expect(box).toContainText('R.1: One Fixed');
  await expect(box).not.toContainText('R.2: Two Fixed');
  await expect(box).toContainText('See the second picture');
  await expect(box).toContainText('When everything is fixed, ask for a review there.');
  await expect(box.getByRole('link', { name: 'Go to withhold page' })).toHaveAttribute('href', `${SITE}/mods/admin/withhold/${FULL}`);
});

test('a withheld post in review says it is waiting', async ({ page, server }) => {
  own(server, hold({ _bIsInReview: true }));
  await open(page);
  await expect(notice(page, 'This mod is withheld')).toContainText('It is in review. A moderator still has to look at it.');
  own(server, hold({ _bHasFailedReview: true, _sType: 'hardhold' }));
  await page.reload({ waitUntil: 'commit' });
  await expect(notice(page, 'This mod is withheld')).toContainText('The last review did not pass.');
  await expect(notice(page, 'This mod is withheld')).toContainText('Others cannot see it until');
});

test('the first update and todo can be added', async ({ page, server }) => {
  own(server, { _nUpdatesCount: 0, _bHasUpdates: false, _nAllTodosCount: 0, _bHasTodos: false });
  const none = { body: { _aMetadata: { _nRecordCount: 0, _bIsComplete: true }, _aRecords: [] } };
  server.set(`Mod/${FULL}/Updates`, none);
  server.set(`Mod/${FULL}/Todos`, none);
  await open(page);
  await tabs(page).getByRole('link', { name: 'Updates' }).click();
  await expect(view(page).getByText('There are no updates yet.')).toBeVisible();
  await expect(head(page).getByRole('button', { name: 'Add update' })).toBeVisible();
  await tabs(page).getByRole('link', { name: 'Todos' }).click();
  await expect(view(page).getByText('Subscribers get a notification when you complete one.')).toBeVisible();
  await expect(view(page).getByRole('textbox', { name: 'What do you want to do?' })).toBeVisible();
  await expect(view(page).getByRole('link', { name: 'Add or change todos' })).toHaveCount(0);
});

test("GameBanana's own page for updates opens under our bar", async ({ page }) => {
  await open(page, `/mods/updates/${FULL}?bgbui=original`);
  await expect(page.getByRole('heading', { name: `Original /mods/updates/${FULL}` })).toBeVisible();
  await expect(page.locator('bgbui-bar').getByRole('link', { name: 'GameBanana' })).toBeVisible();
  await expect(view(page)).toHaveCount(0);
});

test('tips from moderators can be ticked off and removed', async ({ page, server }) => {
  own(server);
  const tip = (id: number, text: string, done = false) => ({ _idRow: id, _sText: text, _bIsComplete: done, _aSuggestor: maker(id) });
  server.set(`Mod/${FULL}/Tips`, { body: { _aMetadata: { _nRecordCount: 2 }, _aRecords: [tip(1, '<p>Add a <b>video</b></p>'), tip(2, 'Shorter name')] } });
  server.set('Tip/1/Toggle', { body: { _bIsComplete: true } });
  server.set('Tip/2', { body: {} });
  await open(page);
  const box = notice(page, 'Tips from the moderators');
  await expect(box).toContainText('Only you can see them.');
  await expect(box.getByRole('listitem')).toHaveCount(2);
  await box.getByRole('checkbox', { name: 'Add a video' }).click();
  await expect(box.getByRole('checkbox', { name: 'Add a video' })).toBeChecked();
  await box.getByRole('button', { name: 'Remove the tip "Shorter name"' }).click();
  await box.getByRole('button', { name: 'Yes, remove it' }).click();
  await expect(box.getByRole('listitem')).toHaveCount(1);
  expect(changes(server)).toEqual(['PATCH Tip/1/Toggle', 'DELETE Tip/2']);
});

test('without tips there is no block for them', async ({ page, server }) => {
  own(server);
  server.set(`Mod/${FULL}/Tips`, { body: { _aMetadata: { _nRecordCount: 0 }, _aRecords: [] } });
  await open(page);
  await expect(head(page).getByRole('link', { name: 'Edit' })).toBeVisible();
  await expect.poll(() => server.hits.some((h) => h.path === `Mod/${FULL}/Tips`)).toBe(true);
  await expect(notice(page, 'Tips from the moderators')).toHaveCount(0);
});

test('points can be added to a request, and handed out by whoever may', async ({ page, server }) => {
  const body = bare(12, { _sName: 'A request', _nTotalPointBounty: 100, _sResolution: 'Open' });
  server.set('Request/12/ProfilePage', { body });
  server.set('Request/12/Config', { body: { _aAccess: { Bounty_Boost: true } } });
  await open(page, '/requests/12');
  const box = view(page).locator('section').filter({ has: page.getByRole('heading', { name: 'Points to win' }) });
  await expect(box.getByRole('link', { name: 'Add points' })).toHaveAttribute('href', `${original('/requests/12')}#BoostBountyFormModule`);
  await expect(box.getByRole('link', { name: 'Hand out points' })).toHaveCount(0);
  server.set('Request/12/Config', { body: { _aAccess: { Bounty_Award: true } } });
  await page.reload({ waitUntil: 'commit' });
  await expect(box.getByRole('link', { name: 'Hand out points' })).toHaveAttribute('href', `${original('/requests/12')}#AwardBountyFormModule`);
});

test('a question does not ask its own asker for an answer', async ({ page, server }) => {
  server.set('Question/12/ProfilePage', { body: bare(12, { _bAccessorIsSubmitter: true, _sState: 'unanswered' }) });
  await open(page, '/questions/12');
  await expect(notice(page, 'Not answered yet')).toContainText('No solution has been chosen.');
  await expect(notice(page, 'Not answered yet')).not.toContainText('your own answer');
});

test('an own post is marked in lists', async ({ page, server }) => {
  server.set('Mod/Index', { body: { _aMetadata: { _nRecordCount: 2, _bIsComplete: true }, _aRecords: [record('Mod', 1, { _bIsOwnedByAccessor: true }), record('Mod', 2)] } });
  await open(page, '/mods');
  await expect(view(page).getByRole('article').first()).toContainText('by you');
  await expect(view(page).getByRole('article').nth(1)).toContainText('by Maker 2');
});

for (const width of [390, 760, 1440]) {
  test(`the owner's buttons fit at ${width} pixels`, async ({ page, server }) => {
    await page.setViewportSize({ width, height: 900 });
    own(server, hold({ _bIsInReview: true }));
    await open(page);
    await expect(head(page).getByRole('button', { name: 'Add update' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}
