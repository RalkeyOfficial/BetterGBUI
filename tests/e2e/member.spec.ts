import type { Page } from '@playwright/test';
import { bareMember, FULL_MEMBER, fullMember } from '../fixtures/members.ts';
import { FULL, ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, fixture, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const heading = (page: Page) => view(page).getByRole('heading', { level: 1 });
const head = (page: Page) => view(page).locator('.member-head');
const numbers = (page: Page) => view(page).locator('.figures');
const tabs = (page: Page) => view(page).getByRole('navigation', { name: /^(This member|Your profile)$/ });
const open = (page: Page, path = `/members/${FULL_MEMBER}`) => page.goto(path, { waitUntil: 'commit' });
const give = (server: FakeSite, id: number, more: object) => server.set(`Member/${id}/ProfilePage`, { body: bareMember(id, more) });
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Texts with less than 4.5 to 1 between them and what is behind them. */
function faint(root: Element): string[] {
  const read = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
  const light = (color: number[]) => {
    const [r, g, b] = color.map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  return [...root.querySelectorAll('*')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).flatMap((e) => {
    let behind: Element | null = e;
    while (behind && (read(getComputedStyle(behind).backgroundColor)[3] ?? 1) < 1) behind = behind.parentElement ?? ((behind.getRootNode() as ShadowRoot).host || null);
    const [a, b] = [read(getComputedStyle(e).color), behind ? read(getComputedStyle(behind).backgroundColor) : [26, 26, 26]].map((c) => light(c.slice(0, 3)));
    const ratio = (Math.max(a!, b!) + 0.05) / (Math.min(a!, b!) + 0.05);
    return ratio < 4.5 ? [`${e.textContent!.trim()}: ${ratio.toFixed(1)}`] : [];
  });
}

test('a profile has the name of its member', async ({ page }) => {
  await open(page, '/members/2');
  await expect(heading(page)).toHaveText('Maker 2');
  await expect(page).toHaveTitle('Maker 2 - GameBanana');
});

test('coming from another page of ours, the name gets the focus', async ({ page }) => {
  await open(page, `/mods/${FULL}`);
  await view(page).locator('.by-line a').click();
  await expect(page).toHaveURL(/\/members\/\d+$/);
  await expect(heading(page)).toHaveText(/^Maker/);
  await expect(heading(page)).toBeFocused();
});

test('a member who does not exist gets the original page', async ({ page }) => {
  await open(page, '/members/404');
  await expect(page.locator('#MainContent h1')).toHaveText('Original /members/404');
  await expect(page).toHaveURL(`${SITE}/members/404`);
});

test('the head says who someone is', async ({ page, server }) => {
  server.set(`Member/${FULL_MEMBER}/ProfilePage`, { body: fullMember(FULL_MEMBER, { _sUpicUrl: `${SITE}/pictures/upic.png` }) });
  await open(page);
  await expect(heading(page)).toHaveText('Maker & Co');
  await expect(view(page).getByRole('navigation', { name: 'Breadcrumbs' }).getByRole('link')).toHaveText(['Members', 'Maker & Co']);
  await expect(head(page).locator('.name-picture')).toHaveAttribute('src', `${SITE}/pictures/upic.png`);
  await expect(head(page)).toContainText('Makes things');
  await expect(head(page)).toContainText('Uberstylist');
  await expect(head(page).getByRole('link', { name: 'Ripe' })).toHaveAttribute('href', `${SITE}/ripe`);
  await expect(head(page).getByRole('link', { name: 'Studio 7' })).toHaveAttribute('href', `${SITE}/studios/7`);
  await expect(head(page)).toContainText('Asleep, last seen 3 days ago at Games > Celeste');
  await expect(head(page)).toContainText(/Joined \w+ \d+, \d{4}/);
  await expect(head(page)).toContainText('ID 20');
});

test('the second picture shows while the mouse is on the first', async ({ page }) => {
  await open(page);
  const over = head(page).locator('.big-face .over');
  await expect(over).toHaveCSS('opacity', '0');
  await head(page).locator('.big-face').hover();
  await expect(over).toHaveCSS('opacity', '1');
});

test('who turned name pictures off sees only the name', async ({ page, server }) => {
  const config = fixture('Member/UiConfig');
  server.set('Member/UiConfig', { body: { ...config, _aNavOptions: { ...config._aNavOptions, _bEnableUpics: false } } });
  give(server, 2, { _sUpicUrl: `${SITE}/pictures/upic.png` });
  await open(page, '/members/2');
  await expect(heading(page)).toHaveText('Maker 2');
  await page.waitForTimeout(300);
  await expect(head(page).locator('.name-picture')).toHaveCount(0);
});

test('someone who is online, for how long and where', async ({ page, server }) => {
  const now = Math.floor(Date.now() / 1000);
  give(server, 2, { _bIsOnline: true, _sOnlineTitle: 'Modding', _aOnlineStatus: { _bIsOnline: true, _sLocation: 'Home', _tsSessionCreationTime: now - 700, _tsLastSeenTime: now } });
  await open(page, '/members/2');
  await expect(head(page)).toContainText('Modding, for 11 minutes');
});

test('every number leads to what it counts, except thanks', async ({ page }) => {
  await open(page);
  const link = (name: RegExp) => numbers(page).getByRole('link', { name });
  await expect(link(/40 ?Submissions/)).toHaveAttribute('href', `${SITE}/members/submissions/sublog/20`);
  await expect(link(/340 ?Subscribers/)).toHaveAttribute('href', `${SITE}/members/network/subscribers/20`);
  await expect(link(/1,500 ?Points, ranked 42/)).toHaveAttribute('href', `${SITE}/members/logs/pointslog/20`);
  await expect(link(/3 ?Medals/)).toHaveAttribute('href', `${SITE}/members/stats/medals/20`);
  await expect(link(/5 ?Featured/)).toHaveAttribute('href', `${SITE}/members/featured/20`);
  await expect(numbers(page)).toContainText('60Thanked');
  await expect(numbers(page).getByRole('link')).toHaveCount(5);
});

test('numbers the profile leaves out are looked up', async ({ page, server }) => {
  give(server, 2, { _nSubscriberCount: 3, _nPoints: 9 });
  server.set('Member/2/StatsOverview', { delayMs: 300, body: { Submissions: { _aStats: [{ _sTitle: 'Current Submissions', _nValue: 12 }] }, Thanks: { _aStats: [{ _sTitle: 'Received', _nValue: 7 }] } } });
  await open(page, '/members/2');
  await expect(numbers(page)).toContainText('3Subscribers');
  await expect(numbers(page)).toContainText('12Submissions');
  await expect(numbers(page)).toContainText('7Thanked');
  await expect(numbers(page)).not.toContainText('Featured');
});

test('numbers that do not arrive are missing, and not 0', async ({ page, server }) => {
  give(server, 2, { _nSubscriberCount: 3, _nPoints: 9 });
  server.set('Member/2/StatsOverview', { status: 500 });
  server.set('Member/2/Medals', { status: 500 });
  await open(page, '/members/2');
  await expect(numbers(page)).toHaveText('3Subscribers9Points');
});

test('the menu has a link to copy, the original and a way to report', async ({ page }) => {
  await open(page, '/members/2');
  await head(page).getByRole('button', { name: 'More' }).click();
  const menu = head(page).getByRole('group', { name: 'More' });
  await expect(menu.getByRole('link', { name: 'Their page on GameBanana' })).toHaveAttribute('href', `${SITE}/members/2?bgbui=original`);
  await expect(menu.getByRole('link', { name: 'Report' })).toHaveAttribute('href', `${SITE}/support/add?s=Member.2`);
  await menu.getByRole('button', { name: 'Copy link' }).click();
  await expect(view(page).locator('.toast')).toBeVisible();
});

test('the tabs change without asking for the profile again', async ({ page, server }) => {
  await open(page);
  await expect(tabs(page).getByRole('link')).toHaveText(['Overview', /^Submissions/, 'Featured5', 'Discussions', 'Network', 'Medals3', 'Lists']);
  await expect(tabs(page).getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
  await tabs(page).getByRole('link', { name: 'Medals' }).click();
  await expect(page).toHaveURL(`${SITE}/members/stats/medals/20`);
  await expect(page).toHaveTitle('Medals - Maker 20 - GameBanana');
  await expect(tabs(page).getByRole('link', { name: 'Medals' })).toHaveAttribute('aria-current', 'page');
  await page.evaluate(() => history.back());
  await expect(tabs(page).getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveTitle('Maker 20 - GameBanana');
  expect(server.count('Member/20/ProfilePage')).toBe(1);
});

test('More has what stays on GameBanana, and only what there is', async ({ page }) => {
  await open(page);
  const more = tabs(page).getByRole('button', { name: 'More' });
  await more.click();
  const links = tabs(page).getByRole('group').getByRole('link');
  await expect(links).toHaveText(['Updates90', 'Posts1.2k', 'Bitpit Files4', 'Collections3', 'Contributions', 'Apps', 'Points log', 'Stamps log', 'Statistics', 'Support tickets']);
  await expect(links.first()).toHaveAttribute('href', `${SITE}/members/submissions/updates/20`);
  await open(page, '/members/2');
  await more.click();
  await expect(links).toHaveText(['Contributions', 'Apps', 'Points log', 'Stamps log', 'Statistics', 'Support tickets']);
});

test('your own profile has the history and no way to report it', async ({ page }) => {
  await open(page, `/members/${ME}`);
  await expect(heading(page)).toHaveText('Sam');
  await tabs(page).getByRole('button', { name: 'More' }).click();
  await expect(tabs(page).getByRole('group').getByRole('link').last()).toHaveText('History');
  await page.keyboard.press('Escape');
  await head(page).getByRole('button', { name: 'More' }).click();
  await expect(head(page).getByRole('link', { name: 'Report' })).toHaveCount(0);
});

for (const [what, name] of [['long', 'W'.repeat(60)], ['with a bracket', '<3 <b> you'], ['in another script', 'まるまるまるまるまるまるまるまるまるまるまるまるまる']] as const) {
  test(`a name that is ${what} stays within a phone`, async ({ page, server }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    give(server, 2, { _sName: name, _sUserTitle: name, _sUpicUrl: `${SITE}/pictures/upic.png` });
    await open(page, '/members/2');
    await expect(heading(page)).toContainText(name.slice(0, 2));
    await expect(numbers(page)).toBeVisible();
    expect(await sideways(page)).toBe(0);
    const boxes = await head(page).evaluate((e) => [...e.querySelectorAll('.big-face, h1, .name-picture, .member-acts')].map((part) => {
      const { left, right, top, bottom } = part.getBoundingClientRect();
      return { left, right, top, bottom };
    }));
    for (const [i, a] of boxes.entries()) {
      expect(a.right).toBeLessThanOrEqual(360);
      for (const b of boxes.slice(i + 1)) expect(a.left >= b.right || b.left >= a.right || a.top >= b.bottom || b.top >= a.bottom, JSON.stringify([a, b])).toBe(true);
    }
  });
}

for (const width of [1440, 900, 360]) {
  test(`nothing scrolls sideways at ${width}px`, async ({ page, server }) => {
    asGuest(server);
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    await expect(numbers(page)).toContainText('Thanked');
    expect(await sideways(page)).toBe(0);
    expect(await view(page).locator('.member').evaluate(faint)).toEqual([]);
  });
}
