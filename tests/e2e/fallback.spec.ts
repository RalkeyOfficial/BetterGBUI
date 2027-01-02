import type { Page } from '@playwright/test';
import { LEAST } from '../fixtures/filled.ts';
import { asGuest, expect, fixture, SITE, test } from './extension';
import { DRAFT, forgetPosts, keepPost } from './posting';

const PORTAL = 'Member/1000001/SettingsPortal';
const CONTROL_CENTER = '/members/settings/1000001';
const notice = (page: Page) => page.locator('bgbui-original').getByText('BetterGBUI could not show this page');
const view = (page: Page) => page.locator('bgbui-view');
const bar = (page: Page) => page.locator('bgbui-bar');

const badItem = { _aCategories: { Personal: [{ _sTitle: 'Identity', _sUrl: null }] } };
for (const [name, reply] of [
  ['an error', { status: 500 }],
  ['a Cloudflare page', { status: 403, body: '<html>Just a moment</html>' }],
  ['an unexpected answer', { body: { nope: 1 } }],
  ['an item we cannot read', { body: badItem }],
] as const) {
  test(`${name} opens the original, once`, async ({ page, server }) => {
    server.set(PORTAL, reply);
    await page.goto('/?bgbui=settings/privacy', { waitUntil: 'commit' });
    await expect(notice(page)).toBeVisible();
    await expect(page.locator('#PrimaryNav')).toBeVisible();
    await expect(page).toHaveURL(SITE + CONTROL_CENTER);
    await page.waitForTimeout(500);
    expect(server.hits.filter((h) => !/^(Member|Util|Game|\/pictures)\//.test(h.path)).map((h) => h.path)).toEqual(['/', CONTROL_CENTER]);

    server.set(PORTAL, { body: fixture(PORTAL) });
    await page.getByRole('button', { name: 'Back to BetterGBUI' }).click();
    await expect(view(page).getByRole('heading', { name: 'Account and security' })).toBeVisible();
  });
}

test("a failure on GameBanana's own settings address does not loop", async ({ page, server }) => {
  server.set(PORTAL, { status: 500 });
  await page.goto(CONTROL_CENTER, { waitUntil: 'commit' });
  await expect(notice(page)).toBeVisible();
  await page.waitForTimeout(500);
  expect(server.count(CONTROL_CENTER)).toBe(2);
});

test('an address with a hash falls back too', async ({ page, server }) => {
  server.set(PORTAL, { status: 500 });
  await page.goto(`${CONTROL_CENTER}#x`, { waitUntil: 'commit' });
  await expect(notice(page)).toBeVisible();
  await page.waitForTimeout(500);
  expect(server.count(CONTROL_CENTER)).toBe(2);
});

test('a member is not sent to the login page when the feed is down', async ({ page, server }) => {
  server.set('Member/UiConfig', { status: 500 });
  await page.goto('/?bgbui=settings', { waitUntil: 'commit' });
  await expect(notice(page)).toBeVisible();
  await expect(page).toHaveURL(`${SITE}/`);
});

test('a page that failed does not take the next one with it', async ({ page, server }) => {
  server.set(PORTAL, { status: 500, delayMs: 1000 });
  await page.goto('/?bgbui=settings', { waitUntil: 'commit' });
  await bar(page).getByRole('button', { name: 'Browse' }).click();
  await bar(page).getByRole('link', { name: 'All pages' }).click();
  await page.waitForTimeout(1300);
  await expect(view(page).getByRole('link', { name: 'Site rules' })).toBeVisible();
  await expect(page).toHaveURL(`${SITE}/?bgbui=all`);
});

test('no answer within ten seconds opens the original', async ({ page, server }) => {
  test.setTimeout(25_000);
  // Each answer is within its own limit. Together they are not.
  server.set('Member/UiConfig', { body: fixture('Member/UiConfig'), delayMs: 6000 });
  server.set(PORTAL, { body: fixture(PORTAL), delayMs: 6000 });
  await page.goto('/?bgbui=settings', { waitUntil: 'commit' });
  await page.waitForTimeout(8000);
  await expect(notice(page)).toHaveCount(0);
  await expect(notice(page)).toBeVisible({ timeout: 3500 });
});

test('Back skips the page that failed', async ({ page, server }) => {
  server.set(PORTAL, { status: 500 });
  await page.goto('/apps/123');
  await bar(page).getByRole('button', { name: /^Your account/ }).click();
  await bar(page).getByRole('link', { name: 'Settings' }).click();
  await expect(notice(page)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(`${SITE}/apps/123`);
  await expect(bar(page).getByRole('button', { name: 'My games' })).toBeVisible();
});

for (const path of ['/?bgbui=people', '/?bgbui=settings', CONTROL_CENTER]) {
  test(`guests on ${path} get the login page`, async ({ page, server }) => {
    asGuest(server);
    await page.goto(path, { waitUntil: 'commit' });
    await expect(page).toHaveURL(`${SITE}/members/account/login`);
    await expect(page.locator('#MainContent')).toBeVisible();
    await expect(bar(page).getByRole('link', { name: 'Log in' })).toBeVisible();
    await expect(notice(page)).toHaveCount(0);
  });
}

test('All pages works without the feed', async ({ page, server }) => {
  server.set('Member/UiConfig', { status: 500 });
  await page.goto('/?bgbui=all', { waitUntil: 'commit' });
  await expect(view(page).getByRole('link', { name: 'Site rules' })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(`${SITE}/?bgbui=all`);
});

test('a later failure is told in place', async ({ page, server }) => {
  server.set(PORTAL, { status: 500 });
  await page.goto('/?bgbui=all', { waitUntil: 'commit' });
  await bar(page).getByRole('button', { name: /^Your account/ }).click();
  await bar(page).getByRole('link', { name: 'Settings' }).click();
  await expect(view(page).getByText('This page could not be loaded.')).toBeVisible();
  server.set(PORTAL, { body: fixture(PORTAL) });
  await view(page).getByRole('button', { name: 'Try again' }).click();
  await expect(view(page).getByRole('link', { name: /^Password/ })).toBeVisible();
  await expect(view(page).getByText('This page could not be loaded.')).toHaveCount(0);
});

test('a bar without the feed still browses, and offers the original', async ({ page, server }) => {
  server.set('Member/UiConfig', { status: 500 });
  await page.goto('/apps/123');
  await bar(page).getByRole('button', { name: 'Browse' }).click();
  await expect(bar(page).getByRole('link', { name: 'Community' })).toBeVisible();
  await bar(page).getByRole('button', { name: 'View original page' }).click();
  await expect(page.locator('#PrimaryNav')).toBeVisible();
});

test('a full storage does not make a failing page load over and over', async ({ page, server }) => {
  await page.goto('/apps/123', { waitUntil: 'commit' });
  await page.evaluate(() => {
    for (let size = 1 << 20; size; size >>= 1)
      try {
        for (let i = 0; ; i++) sessionStorage.setItem(`x${size}-${i}`, 'x'.repeat(size));
      } catch {}
  });
  server.set('Mod/Index', { status: 500 });
  server.set('Util/Homepage/Submissions', { status: 500 });
  await page.goto('/mods', { waitUntil: 'commit' });
  await expect(notice(page)).toBeVisible();
  await page.waitForTimeout(700);
  expect(server.count('/mods')).toBe(2);
  expect(server.count('/')).toBe(0);
});

test("a form of GameBanana itself that is refused stays, after ours could not start", async ({ page, server }) => {
  server.set('Member/UiConfig', { status: 500 });
  await page.goto('/mods/add?gameid=3', { waitUntil: 'commit' });
  const name = page.locator('#Name input, #Name textarea').first();
  await expect(name).toBeVisible();
  await expect(notice(page)).toBeVisible();
  server.set('Member/UiConfig', { body: fixture('Member/UiConfig') });
  await name.fill('Only a title');
  await page.locator('form.MainForm button[type="submit"]').click();
  await expect(page.getByText('Woops - something went wrong')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(name).toBeVisible();
  await expect(view(page)).toHaveCount(0);
  expect(server.posted).toHaveLength(0);
});

test.describe('back to a post that was filled in', () => {
  const FORM = `/mods/add?gameid=3&draft=${DRAFT}#text`;
  async function goBack(page: Page): Promise<void> {
    await expect(page.locator('#Name')).toBeVisible();
    await expect(page).toHaveURL(`${SITE}/mods/add?gameid=3&draft=${DRAFT}&bgbui=original#text`);
    const places = await page.evaluate(() => history.length);
    await page.getByRole('button', { name: 'Back to BetterGBUI' }).click();
    await expect(view(page).getByRole('textbox', { name: 'Mod Title' })).toHaveValue(LEAST.title);
    await expect(page).toHaveURL(SITE + FORM);
    expect(await page.evaluate(() => history.length)).toBe(places);
  }
  test.beforeEach(({ page }) => keepPost(page));
  test.afterEach(async ({ page }) => {
    await page.goto('/apps/123');
    await forgetPosts(page);
  });

  test('after our form could not start', async ({ page, server }) => {
    server.set('Member/UiConfig', { status: 500 });
    await page.goto(FORM, { waitUntil: 'commit' });
    await expect(notice(page)).toBeVisible();
    server.set('Member/UiConfig', { body: fixture('Member/UiConfig') });
    await goBack(page);
  });

  test('after a look at the form of GameBanana', async ({ page }) => {
    await page.goto(FORM, { waitUntil: 'commit' });
    await bar(page).getByRole('button', { name: /^Your account/ }).click();
    await bar(page).getByRole('button', { name: 'View original page' }).click();
    await goBack(page);
  });
});

test('back from a page that a link of ours opened on GameBanana', async ({ page }) => {
  await page.goto('/apps/123');
  await page.evaluate(() => sessionStorage.setItem('bgbui:original', '1'));
  await page.goto('/members/2?bgbui=original', { waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Back to BetterGBUI' }).click();
  await expect(page).toHaveURL(`${SITE}/members/2`);
  await expect(view(page)).toBeVisible();
});
