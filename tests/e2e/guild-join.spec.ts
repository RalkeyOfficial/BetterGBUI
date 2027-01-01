import type { Page } from '@playwright/test';
import { asLeader, asMember, asOwner, fullGuild, type Model } from '../fixtures/guilds.ts';
import { ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, fixture, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const head = (page: Page) => view(page).locator('.guild-head');
const form = (page: Page) => view(page).getByRole('dialog');
const send = (page: Page, name = 'Send request') => form(page).getByRole('button', { name, exact: true });
const members = (page: Page) => view(page).locator('.figures > *').first();
const open = (page: Page, path = '/studios/20') => page.goto(path, { waitUntil: 'commit' });
const changes = (server: FakeSite) => server.hits.filter((h) => h.method !== 'GET').map((h) => `${h.method} ${h.path}${h.body && ` ${h.body}`}`);
const give = (server: FakeSite, more: object, model: Model = 'Studio') => server.set(`${model}/20/ProfilePage`, { body: fullGuild(model, 20, more) });
/** A site that remembers how the visitor stands with it. */
function remember(server: FakeSite, more: object, after: object, model: Model = 'Studio') {
  const changed = () => server.hits.some((h) => h.method !== 'GET' && /Join|LeaveGuild/.test(h.path));
  server.set(`${model}/20/ProfilePage`, () => ({ body: fullGuild(model, 20, { ...more, ...(changed() && after) }) }));
}

for (const [mode, button, line] of [
  ['auto_accept', 'Join', 'Anyone can join right away'],
  ['basic_approval', 'Ask to join', 'The leaders decide who joins'],
  ['pitch_approval', 'Ask to join', 'The leaders decide, and want a reason'],
  ['close', 'Closed', 'Not taking new members'],
] as const)
  test(`joining with ${mode} says what will happen, also to guests`, async ({ page, server }) => {
    give(server, { _sJoinMode: mode });
    await open(page);
    await expect(head(page).getByRole('button', { name: button, exact: true })).toBeVisible();
    await expect(head(page)).toContainText(line);
    await expect(view(page).locator('.guild-jobs').getByRole('button')).toHaveCount(mode === 'close' ? 0 : 2);
    asGuest(server);
    await open(page);
    const same = head(page).getByRole('button', { name: button, exact: true });
    await expect(head(page)).toContainText(line);
    if (mode === 'close') return expect(same).toBeDisabled();
    await same.click();
    await expect(page).toHaveURL(`${SITE}/members/account/login`);
    expect(changes(server)).toEqual([]);
  });

test("a way of joining we do not know leads to GameBanana's own form", async ({ page, server }) => {
  give(server, { _sJoinMode: 'by_lottery' });
  await open(page);
  await expect(head(page).getByRole('link', { name: 'Join' })).toHaveAttribute('href', `${SITE}/studios/join/20?bgbui=original`);
  await expect(head(page).locator('.guild-hint')).toHaveCount(0);
});

test('asking to join, and taking it back', async ({ page, server }) => {
  remember(server, {}, { _bAccessorHasPendingJoinRequest: true });
  await open(page);
  await head(page).getByRole('button', { name: 'Ask to join' }).click();
  await expect(form(page)).toHaveAccessibleName('Ask to join: Studio 20');
  await expect(form(page).locator('.guild-rules li')).toHaveText(['Be <b>kind</b>', 'No stolen mods']);
  await form(page).getByRole('textbox').fill('I make <b>maps</b>\n& more');
  await expect(send(page)).toBeDisabled();
  await form(page).getByLabel('I have read and accept the rules').check();
  await send(page).dblclick();
  await expect(head(page).getByRole('button', { name: 'Request sent' })).toBeVisible();
  await expect(head(page)).toContainText('The leaders have not answered yet');
  await expect(form(page)).toHaveCount(0);
  await expect(view(page).locator('.guild-jobs').getByRole('button')).toHaveCount(0);
  expect(changes(server)).toEqual(['POST Studio/20/Join {"_sJoinPitch":"I make &lt;b&gt;maps&lt;/b&gt;<br>&amp; more","_bAcceptedTheRules":true}']);
  // It is asked again right away, and GameBanana agrees.
  await expect.poll(() => server.count('Studio/20/ProfilePage')).toBe(2);
  server.set('Studio/20/ProfilePage', { body: fullGuild('Studio', 20) });
  await head(page).getByRole('button', { name: 'Request sent' }).click();
  await head(page).getByRole('button', { name: 'Cancel the request' }).click();
  await expect(head(page).getByRole('button', { name: 'Ask to join' })).toBeVisible();
  expect(changes(server).at(-1)).toBe('DELETE Studio/20/JoinRequest');
  await expect.poll(() => server.count('Studio/20/ProfilePage')).toBe(3);
  await expect(head(page).getByRole('button', { name: 'Ask to join' })).toBeVisible();
});

test('joining right away, and leaving after being asked once more', async ({ page, server }) => {
  remember(server, { _sJoinMode: 'auto_accept' }, { ...asMember, _nMemberCount: 41 }, 'Club');
  server.set('Club/20/Rules', { body: [] });
  await open(page, '/clubs/20');
  await head(page).getByRole('button', { name: 'Join' }).click();
  await expect(form(page)).toContainText('You are a member right away.');
  await expect(form(page).getByRole('textbox')).toHaveCount(0);
  await send(page, 'Join').click();
  await expect(members(page)).toContainText('41');
  expect(changes(server)).toEqual(['POST Club/20/Join {}']);
  await expect.poll(() => server.count('Club/20/ProfilePage')).toBe(2);
  server.set('Club/20/ProfilePage', { body: fullGuild('Club', 20, { _sJoinMode: 'auto_accept' }) });
  await head(page).getByRole('button', { name: 'Member' }).click();
  await head(page).getByRole('button', { name: 'Leave this club' }).click();
  expect(changes(server)).toHaveLength(1);
  await head(page).getByRole('button', { name: 'Leave? Click again' }).click();
  await expect(head(page).getByRole('button', { name: 'Join' })).toBeVisible();
  await expect(members(page)).toContainText('40');
  expect(changes(server).slice(1)).toEqual([`PATCH Member/${ME}/LeaveGuild {"_sGuildType":"Club","_idGuildRow":20}`]);
});

test('a reason that has to be there', async ({ page, server }) => {
  give(server, { _sJoinMode: 'pitch_approval' });
  server.set('Studio/20/Rules', { body: [] });
  await open(page);
  await head(page).getByRole('button', { name: 'Ask to join' }).click();
  await expect(form(page)).toContainText('Required');
  await expect(form(page).getByRole('textbox')).toBeFocused();
  await expect(send(page)).toBeDisabled();
  await form(page).getByRole('textbox').fill('   ');
  await expect(send(page)).toBeDisabled();
  await form(page).getByRole('textbox').fill('Maps');
  await expect(send(page)).toBeEnabled();
});

test('the form of an open position says which one it is', async ({ page }) => {
  await open(page, '/studios/open-positions/20');
  await view(page).locator('.guild-jobs > li').first().getByRole('button', { name: 'Ask to join' }).click();
  await expect(form(page).getByRole('textbox')).toHaveValue('For the open position: Modelling. ');
});

test('a refusal says why and keeps what was typed', async ({ page, server }) => {
  give(server, {});
  server.set('Studio/20/Rules', { body: [] });
  server.set('Studio/20/Join', { status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'They want a reason now.' } });
  await open(page);
  await head(page).getByRole('button', { name: 'Ask to join' }).click();
  await form(page).getByRole('textbox').fill('Maps');
  // The leaders changed it in the meantime.
  give(server, { _sJoinMode: 'pitch_approval' });
  await send(page).click();
  await expect(form(page).getByRole('alert')).toHaveText('They want a reason now.');
  await expect(form(page)).toContainText('Required');
  await expect(form(page).getByRole('textbox')).toHaveValue('Maps');
  await expect(send(page)).toBeEnabled();
});

test('without a clear answer the page finds out how it ended', async ({ page, server }) => {
  remember(server, {}, { _bAccessorHasPendingJoinRequest: true });
  server.set('Studio/20/Rules', { body: [] });
  server.set('Studio/20/Join', { status: 502 });
  await open(page);
  await head(page).getByRole('button', { name: 'Ask to join' }).click();
  await send(page).click();
  await expect(head(page).getByRole('button', { name: 'Request sent' })).toBeVisible();
  await expect(form(page)).toHaveCount(0);
});

test('rules that do not load keep the form from being sent', async ({ page, server }) => {
  server.set('Studio/20/Rules', { status: 500 });
  await open(page);
  await head(page).getByRole('button', { name: 'Ask to join' }).click();
  await expect(form(page)).toContainText('Their rules could not be loaded.');
  await expect(send(page)).toBeDisabled();
  server.set('Studio/20/Rules', { body: ['Be kind'] });
  await form(page).getByRole('button', { name: 'Try again' }).click();
  await expect(form(page).locator('.guild-rules li')).toHaveText(['Be kind']);
});

test('the address of the form opens it, and a closed form stays closed', async ({ page }) => {
  await open(page, '/studios/join/20');
  await expect(form(page)).toBeVisible();
  await expect(view(page).getByRole('navigation', { name: 'This studio' }).locator('[aria-current]')).toHaveText('Overview');
  await form(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(form(page)).toHaveCount(0);
  await page.waitForTimeout(300);
  await expect(form(page)).toHaveCount(0);
});

for (const [who, more] of [['a member', asMember], ['a leader', asLeader], ['someone who already asked', { _bAccessorHasPendingJoinRequest: true }], ['a closed studio', { _sJoinMode: 'close' }]] as const)
  test(`the address of the form opens nothing for ${who}`, async ({ page, server }) => {
    give(server, more);
    await open(page, '/studios/join/20');
    await expect(head(page)).toBeVisible();
    await page.waitForTimeout(400);
    await expect(form(page)).toHaveCount(0);
  });

test('leaders get Manage instead, and no button next to an open position', async ({ page, server }) => {
  for (const who of [asLeader, asOwner]) {
    give(server, who);
    await open(page);
    await expect(head(page).getByRole('link', { name: 'Manage studio' })).toHaveAttribute('href', `${SITE}/studios/settings/20`);
    await expect(head(page).getByRole('button', { name: /join|Member/i })).toHaveCount(0);
    await expect(view(page).locator('.guild-jobs').getByRole('button')).toHaveCount(0);
  }
});

test('joining just before going on to another one changes only the first', async ({ page, server }) => {
  remember(server, { _sJoinMode: 'auto_accept' }, { ...asMember, _nMemberCount: 41 });
  server.set('Studio/20/Rules', { body: [] });
  server.set('Studio/20/Join', { delayMs: 600, body: {} });
  await open(page);
  await head(page).getByRole('button', { name: 'Join' }).click();
  await send(page, 'Join').click();
  await page.evaluate(() => {
    history.pushState(null, '', '/studios/21');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(view(page).getByRole('heading', { level: 1 })).toHaveText('Studio 21');
  await page.waitForTimeout(900);
  await expect(head(page).getByRole('button', { name: 'Ask to join' })).toBeVisible();
  await expect(members(page)).toHaveText(/^1\s*Members?$/);
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(`${SITE}/studios/20`);
  await expect(head(page).getByRole('button', { name: 'Member' })).toBeVisible();
});

test('rules that were made in the meantime show after a refusal, and need a new yes', async ({ page, server }) => {
  give(server, {});
  server.set('Studio/20/Rules', { body: ['Be kind'] });
  server.set('Studio/20/Join', { status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'You must accept the rules.' } });
  await open(page);
  await head(page).getByRole('button', { name: 'Ask to join' }).click();
  await form(page).getByRole('textbox').fill('Maps');
  await form(page).getByRole('checkbox').check();
  server.set('Studio/20/Rules', { body: ['Be kind', 'No cheats'] });
  await send(page).click();
  await expect(form(page).locator('.guild-rules li')).toHaveText(['Be kind', 'No cheats']);
  await expect(form(page).getByRole('checkbox')).not.toBeChecked();
  await expect(send(page)).toBeDisabled();
  await expect(form(page).getByRole('textbox')).toHaveValue('Maps');
});

test('a click that waits for the account opens nothing at another studio', async ({ page, server }) => {
  server.set('Member/UiConfig', { body: fixture('Member/UiConfig'), delayMs: 1200 });
  await open(page, '/studios/open-positions/20');
  await view(page).locator('.guild-jobs > li').first().getByRole('button', { name: 'Ask to join' }).click();
  await page.evaluate(() => {
    history.pushState(null, '', '/studios/21');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(view(page).getByRole('heading', { level: 1 })).toHaveText('Studio 21');
  await page.waitForTimeout(1800);
  await expect(form(page)).toHaveCount(0);
});

test('a long name leaves the form in sight', async ({ page, server }) => {
  give(server, { _sName: 'W'.repeat(60) });
  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    await head(page).getByRole('button', { name: 'Ask to join' }).click();
    expect(await form(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  }
});

test('an account that does not load is told', async ({ page, server }) => {
  server.set('Member/UiConfig', { status: 500 });
  await open(page);
  await head(page).getByRole('button', { name: 'Ask to join' }).click();
  await expect(view(page).getByRole('status').filter({ hasText: 'GameBanana gave no answer' })).toBeVisible();
});

test('a request on its way cannot be cancelled and sent again', async ({ page, server }) => {
  give(server, {});
  server.set('Studio/20/Rules', { body: [] });
  server.set('Studio/20/Join', { delayMs: 700, body: {} });
  await open(page);
  await head(page).getByRole('button', { name: 'Ask to join' }).click();
  await send(page).click();
  await expect(form(page).getByRole('button', { name: 'Cancel' })).toBeDisabled();
  await expect(form(page).getByRole('button', { name: 'Close' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(form(page)).toBeVisible();
  await expect(form(page)).toHaveCount(0);
  await expect(view(page)).toContainText('Your request to join Studio 20 is sent.');
});

test('a studio that closed in the meantime takes no second try', async ({ page, server }) => {
  give(server, {});
  server.set('Studio/20/Rules', { body: [] });
  server.set('Studio/20/Join', { status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'They are closed.' } });
  await open(page);
  await head(page).getByRole('button', { name: 'Ask to join' }).click();
  await form(page).getByRole('textbox').fill('Maps');
  give(server, { _sJoinMode: 'close' });
  await send(page).click();
  await expect(form(page).getByRole('alert')).toHaveText('They are closed.');
  await expect(send(page)).toBeDisabled();
  await expect(form(page)).toHaveAccessibleName('Ask to join: Studio 20');
  await expect(form(page).getByRole('textbox')).toHaveValue('Maps');
});
