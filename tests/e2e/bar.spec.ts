import type { Page } from '@playwright/test';
import { asGuest, expect, fixture, SITE, test } from './extension';

const bar = (page: Page) => page.locator('bgbui-bar');
const button = (page: Page, name: string | RegExp) => bar(page).getByRole('button', { name });
const link = (page: Page, name: string | RegExp) => bar(page).getByRole('link', { name, exact: typeof name === 'string' });

test('menus open on click, not on hover', async ({ page }) => {
  await page.goto('/apps/123');
  await button(page, 'Browse').hover();
  await page.waitForTimeout(200);
  await expect(link(page, 'Community')).toHaveCount(0);
  await button(page, 'Browse').click();
  await expect(link(page, 'Community')).toHaveAttribute('href', `${SITE}/?bgbui=community`);
  await expect(link(page, 'All pages')).toHaveAttribute('href', `${SITE}/?bgbui=all`);
  await expect(button(page, 'Browse')).toHaveAttribute('aria-expanded', 'true');
});

test('menus work with the keyboard', async ({ page }) => {
  await page.goto('/apps/123');
  await button(page, 'Browse').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(link(page, 'Mods')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(link(page, 'Mods')).toHaveCount(0);
  await expect(button(page, 'Browse')).toBeFocused();
  await expect(button(page, 'Browse')).toHaveAttribute('aria-expanded', 'false');
});

test('one menu is open at a time, and a click on the page closes it', async ({ page }) => {
  await page.goto('/apps/123');
  await button(page, 'Browse').click();
  await button(page, 'My games').click();
  await expect(link(page, 'Community')).toHaveCount(0);
  await expect(link(page, 'All games')).toBeVisible();
  await page.mouse.click(700, 700);
  await expect(link(page, 'All games')).toHaveCount(0);
});

test('search suggests words and opens the results', async ({ page }) => {
  await page.goto('/apps/123');
  const search = bar(page).getByRole('searchbox');
  await search.fill('son');
  await expect(link(page, 'sonic frontiers')).toHaveAttribute('href', `${SITE}/search?_sSearchString=sonic%20frontiers`);
  await page.keyboard.press('ArrowDown');
  await expect(link(page, 'sonic')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(search).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(link(page, 'sonic')).toHaveCount(0);
  await search.press('Enter');
  await expect(page).toHaveURL(`${SITE}/search?_sSearchString=son`);
});

test('typing on shows only the last answer', async ({ page, server }) => {
  await page.goto('/apps/123');
  const search = bar(page).getByRole('searchbox');
  server.set('Util/Search/Suggestions', { body: ['old answer'], delayMs: 500 });
  await search.fill('so');
  await expect.poll(() => server.count('Util/Search/Suggestions')).toBe(1);
  server.set('Util/Search/Suggestions', { body: ['new answer'] });
  await search.fill('son');
  await expect(link(page, 'new answer')).toBeVisible();
  await page.waitForTimeout(600);
  await expect(link(page, 'new answer')).toBeVisible();
  await expect(link(page, 'old answer')).toHaveCount(0);
});

test('followed games are one click away, in their own order', async ({ page }) => {
  await page.goto('/apps/123');
  const icons = bar(page).getByRole('navigation', { name: 'Followed games' }).getByRole('link');
  await expect(icons).toHaveCount(5);
  await expect(icons.first()).toHaveAccessibleName('Celeste');
  await expect(icons.first()).toHaveAttribute('href', 'https://gamebanana.com/games/3');
  await button(page, 'My games').click();
  await expect(bar(page).getByRole('button', { name: /^Sections of / })).toHaveCount(7);
  await expect(link(page, 'Order of your games')).toHaveAttribute('href', `${SITE}/members/settings/subbedgameorder/1000001`);
  await expect(link(page, 'Manage followed games')).toHaveAttribute(
    'href',
    `${SITE}/members/network/subscriptions/1000001?selectedTab=3`,
  );
});

test('a game opens to its sections, fetched only then', async ({ page, server }) => {
  server.set('Game/3/NonEmptySections', { body: ['Mod', 'Tutorial', 'SomethingNew'] });
  await page.goto('/apps/123');
  await button(page, 'My games').click();
  await page.waitForTimeout(200);
  expect(server.count('Game/3/NonEmptySections')).toBe(0);
  await button(page, 'Sections of Celeste').click();
  await expect(link(page, 'Tutorials')).toHaveAttribute('href', `${SITE}/tuts/games/3`);
  await expect(link(page, 'Mods')).toHaveAttribute('href', `${SITE}/mods/games/3`);
  await expect(link(page, 'Upload for this game')).toHaveAttribute('href', `${SITE}/add?gameid=3`);
  await expect(link(page, 'Category tree')).toHaveAttribute('href', `${SITE}/games/cattree/3`);
  await button(page, 'Sections of Celeste').click();
  await expect(link(page, 'Tutorials')).toHaveCount(0);
});

test('without followed games the menu explains how to follow one', async ({ page, server }) => {
  server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _aSubscribedGames: [] } });
  await page.goto('/apps/123');
  await button(page, 'My games').click();
  await expect(bar(page).getByText('You do not follow any games yet.')).toBeVisible();
  await expect(link(page, 'All games')).toHaveAttribute('href', `${SITE}/games`);
});

test('forty followed games stay inside the window', async ({ page, server }) => {
  const config = fixture('Member/UiConfig');
  config._aSubscribedGames = Array.from({ length: 40 }, (_, i) => ({
    ...config._aSubscribedGames[0],
    _idRow: i + 1,
    _sName: `Game number ${i + 1}`,
  }));
  server.set('Member/UiConfig', { body: config });
  await page.goto('/apps/123');
  await button(page, 'My games').click();
  const panel = bar(page).getByRole('group', { name: 'My games' });
  const box = (await panel.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(900);
  await button(page, 'Sections of Game number 40').click();
  await expect(link(page, 'Category tree')).toBeInViewport();
});

test('guests get trending games, log in and sign up', async ({ page, server }) => {
  asGuest(server);
  await page.goto('/apps/123');
  await expect(link(page, 'Log in')).toHaveAttribute('href', `${SITE}/members/account/login`);
  await expect(link(page, 'Sign up')).toHaveAttribute('href', `${SITE}/members/account/signup`);
  await button(page, 'Trending games').click();
  await expect(link(page, 'Minecraft').last()).toHaveAttribute('href', 'https://gamebanana.com/games/12');
  await expect(link(page, 'Order of your games')).toHaveCount(0);
  await expect(link(page, 'Upload')).toHaveCount(0);
});

test('an expired login switches to the guest bar', async ({ page, server }) => {
  await page.goto('/apps/123');
  await expect(button(page, 'My games')).toBeVisible();
  asGuest(server);
  await page.reload();
  await expect(link(page, 'Log in')).toBeVisible();
  await expect(button(page, 'My games')).toHaveCount(0);
});

test('the bar is drawn from the tab before the feed answers', async ({ page, server }) => {
  await page.goto('/apps/123');
  await expect(button(page, 'My games')).toBeVisible();
  server.set('Member/UiConfig', { body: fixture('Member/UiConfig'), delayMs: 3000 });
  await page.reload();
  await expect(button(page, 'My games')).toBeVisible({ timeout: 1500 });
});

test('upload is a plain link to GameBanana\'s own flow', async ({ page }) => {
  await page.goto('/apps/123');
  await expect(link(page, 'Upload')).toHaveAttribute('href', `${SITE}/add`);
});

test('the bar is on our own views too', async ({ page }) => {
  await page.goto('/?bgbui=settings', { waitUntil: 'commit' });
  await expect(button(page, 'My games')).toBeVisible();
});

for (const width of [360, 900, 1440]) {
  test(`everything fits at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/apps/123');
    await expect(button(page, 'My games')).toBeVisible();
    await expect(bar(page).getByRole('navigation', { name: 'Followed games' })).toBeVisible({ visible: width >= 1100 });
    await expect(bar(page).getByRole('searchbox')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const barBox = (await bar(page).getByRole('banner').boundingBox())!;
    const contentBox = (await page.locator('#MainContent').boundingBox())!;
    expect(barBox.width).toBe(width);
    expect(contentBox.y).toBeGreaterThanOrEqual(barBox.y + barBox.height);
    await button(page, 'My games').click();
    const panel = (await bar(page).getByRole('group', { name: 'My games' }).boundingBox())!;
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(width);
  });
}

test('in a narrow window nothing in the bar covers something else', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await page.goto('/apps/123');
  await button(page, 'Browse').click();
  await link(page, 'Mods').click({ trial: true });
  await page.keyboard.press('Escape');
  const search = bar(page).getByRole('searchbox');
  await search.fill('son');
  const field = (await search.boundingBox())!;
  const first = (await link(page, 'sonic').boundingBox())!;
  expect(first.y).toBeGreaterThanOrEqual(field.y + field.height);
});

test('the search field says what is searched for', async ({ page }) => {
  await page.goto('/search?_sSearchString=celeste', { waitUntil: 'commit' });
  const search = bar(page).getByRole('searchbox');
  await expect(search).toHaveValue('celeste');
  await search.fill('son');
  await link(page, 'sonic frontiers').click();
  await expect(page).toHaveURL(/_sSearchString=sonic%20frontiers/);
  await expect(search).toHaveValue('sonic frontiers');
  await link(page, 'GameBanana, home').click();
  await expect(search).toHaveValue('');
});

test('the first stop for the keyboard skips the bar', async ({ page }) => {
  for (const [path, target] of [['/games', 'bgbui-view main'], ['/apps/123', '#MainContent']]) {
    await page.goto(path!, { waitUntil: 'commit' });
    await expect(button(page, 'My games')).toBeVisible();
    await expect(page.locator(target!)).toBeAttached();
    await page.keyboard.press('Tab');
    await expect(link(page, 'Skip to content')).toBeFocused();
    await expect(link(page, 'Skip to content')).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator(target!)).toBeFocused();
    await expect(page).toHaveURL(SITE + path);
  }
});

test('on a phone the bar scrolls away with the page', async ({ page }) => {
  for (const [width, stays] of [[390, false], [1000, true]] as const) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/games', { waitUntil: 'commit' });
    await expect(page.locator('bgbui-view').getByRole('link').nth(5)).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(400);
    if (stays) await expect(button(page, 'My games')).toBeInViewport();
    else await expect(button(page, 'My games')).not.toBeInViewport();
    expect((await bar(page).getByRole('banner').boundingBox())!.y).toBe(stays ? 0 : -400);
  }
});

test('when nobody knows who is visiting, the bar can ask again', async ({ page, server }) => {
  server.set('Member/UiConfig', { status: 500 });
  await page.goto('/apps/123');
  await expect(bar(page).getByText('Your account did not load.')).toBeVisible();
  server.reset();
  await button(page, 'Try again').click();
  await expect(button(page, 'My games')).toBeVisible();
  await expect(button(page, 'Try again')).toHaveCount(0);
});

test('words for the same search are asked for once', async ({ page, server }) => {
  await page.goto('/apps/123');
  const field = bar(page).getByRole('searchbox');
  await field.fill('sonic');
  await expect(bar(page).locator('.search .panel a').first()).toBeVisible();
  await field.fill('');
  await expect(bar(page).locator('.search .panel a')).toHaveCount(0);
  await field.fill('sonic');
  await expect(bar(page).locator('.search .panel a').first()).toBeVisible();
  expect(server.count('Util/Search/Suggestions')).toBe(1);
});
