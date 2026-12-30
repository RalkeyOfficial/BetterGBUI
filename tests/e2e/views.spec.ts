import type { Page } from '@playwright/test';
import { asGuest, expect, fixture, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const bar = (page: Page) => page.locator('bgbui-bar');
const link = (page: Page, name: string | RegExp) => view(page).getByRole('link', { name });
const heading = (page: Page, name: string | RegExp) => view(page).getByRole('heading', { name });
const sections = (page: Page) => view(page).getByRole('navigation', { name: 'Settings sections' });
const open = (page: Page, path: string) => page.goto(`/?bgbui=${path}`, { waitUntil: 'commit' });

const portalItems: { _sTitle: string; _sUrl: string }[] = Object.values(
  fixture('Member/1000001/SettingsPortal')._aCategories as Record<string, any[]>,
).flat();

test('settings shows its five sections', async ({ page }) => {
  await open(page, 'settings/profile');
  await expect(sections(page).getByRole('link')).toHaveText([
    'Account and security',
    'Privacy and content',
    'Site appearance',
    'Your profile',
    'Creating',
  ]);
  await expect(sections(page).locator('[aria-current="page"]')).toHaveText('Your profile');
  await expect(heading(page, 'Shown on your profile')).toBeVisible();
  await expect(heading(page, 'Layout and style')).toBeVisible();
  await expect(link(page, 'About you Short facts about yourself')).toHaveAttribute('href', `${SITE}/members/settings/bio/1000001`);
  await expect(page).toHaveTitle('Your profile - Settings');
});

test("GameBanana's own address opens our Settings", async ({ page }) => {
  await page.goto('/members/settings/1000001', { waitUntil: 'commit' });
  await expect(heading(page, 'Account and security')).toBeVisible();
});

test('all 66 items can be reached', async ({ page }) => {
  expect(portalItems).toHaveLength(66);
  const found = new Set<string>();
  const collect = async (area: ReturnType<typeof view>) => {
    // All at once, because a row can move when the number of withheld submissions arrives.
    for (const href of await area.getByRole('link').evaluateAll((all) => all.map((a) => a.getAttribute('href')!))) found.add(href);
  };
  for (const path of ['account', 'privacy', 'appearance', 'profile', 'creating'].map((s) => `settings/${s}`)) {
    await open(page, path);
    await expect(view(page).getByRole('list').last()).toBeVisible();
    await collect(view(page));
  }
  for (const path of ['activity', 'people', 'status', 'uploads']) {
    await open(page, path);
    await expect(view(page).getByRole('list').last()).toBeVisible();
    await collect(view(page));
  }
  for (const name of [/^Notifications/, /^Your account/]) {
    await bar(page).getByRole('button', { name }).click();
    await expect(bar(page).getByText('Loading')).toHaveCount(0);
    await collect(bar(page));
  }
  expect(portalItems.map((i) => SITE + i._sUrl).filter((href) => !found.has(href))).toEqual([]);
});

test('find a setting', async ({ page }) => {
  await open(page, 'settings');
  const find = view(page).getByRole('searchbox', { name: 'Find a setting' });
  await find.fill('gsa');
  await expect(heading(page, '1 result')).toBeVisible();
  await expect(link(page, /^Announcement on all your submissions/)).toContainText('Settings, Creating');
  await expect(link(page, /^Announcement on all your submissions/)).toContainText('Called GSA on GameBanana');
  await expect(sections(page).locator('[aria-current]')).toHaveCount(0);
  await find.fill('liked');
  await expect(link(page, /^Liked/)).toContainText('My activity');
  await find.fill('zzz');
  await expect(view(page).getByText('Try another word, or the name GameBanana uses for it.')).toBeVisible();
  await find.fill('');
  await expect(heading(page, 'Account and security')).toBeVisible();
});

test('choosing a section ends the search', async ({ page }) => {
  await open(page, 'settings');
  const find = view(page).getByRole('searchbox', { name: 'Find a setting' });
  await find.fill('gsa');
  await sections(page).getByRole('link', { name: 'Account and security' }).click();
  await expect(find).toHaveValue('');
  await expect(heading(page, 'Account and security')).toBeVisible();
});

test('unknown items appear under Other', async ({ page, server }) => {
  const body = fixture('Member/1000001/SettingsPortal');
  body._aCategories.New = [{ _sTitle: 'Pets', _sDescription: 'Your pets', _sUrl: '/members/settings/pets/1000001' }];
  server.set('Member/1000001/SettingsPortal', { body });
  await open(page, 'settings');
  await sections(page).getByRole('link', { name: 'Other' }).click();
  await expect(link(page, 'Pets Your pets')).toHaveAttribute('href', `${SITE}/members/settings/pets/1000001`);
});

test('moving between views does not load a page', async ({ page, server }) => {
  await open(page, 'settings');
  await expect(heading(page, 'Account and security')).toBeVisible();
  await sections(page).getByRole('link', { name: 'Privacy and content' }).click();
  await expect(page).toHaveURL(`${SITE}/?bgbui=settings/privacy`);
  await expect(heading(page, 'Privacy and content')).toBeFocused();
  await bar(page).getByRole('button', { name: /^Your account/ }).click();
  await bar(page).getByRole('link', { name: 'People' }).click();
  await expect(heading(page, 'People')).toBeFocused();
  await expect(page).toHaveTitle('People - GameBanana');
  await expect(bar(page).getByRole('link', { name: 'Log out' })).toHaveCount(0);
  await page.goBack({ waitUntil: 'commit' });
  await expect(heading(page, 'Privacy and content')).toBeVisible();
  await page.goBack({ waitUntil: 'commit' });
  await expect(heading(page, 'Account and security')).toBeVisible();
  await page.goForward({ waitUntil: 'commit' });
  await expect(heading(page, 'Privacy and content')).toBeVisible();
  expect(server.count('/')).toBe(1);
});

test('our links open in a new tab', async ({ page }) => {
  await open(page, 'settings');
  const [tab] = await Promise.all([
    page.context().waitForEvent('page'),
    sections(page).getByRole('link', { name: 'Creating' }).click({ button: 'middle' }),
  ]);
  await expect(tab).toHaveURL(`${SITE}/?bgbui=settings/creating`);
  await expect(heading(tab, 'Creating')).toBeVisible();
  await expect(heading(page, 'Account and security')).toBeVisible();
  await tab.close();
});

test('items open GameBanana\'s own page', async ({ page }) => {
  await open(page, 'settings/creating');
  await link(page, /^Ways to donate/).click();
  await expect(page).toHaveURL(`${SITE}/members/settings/donationmethods/1000001`);
  await expect(page.locator('#MainContent')).toBeVisible();
});

test('uploads', async ({ page, server }) => {
  const body = fixture('Member/Navigator/Submissions');
  body._aCategorySubmissionLinks = [{ _sPluralTitle: 'Mod Categories', _sUrl: '/members/submissions/modcats/1000001', _nSubmissionCount: 1 }];
  server.set('Member/Navigator/Submissions', { body });
  await open(page, 'uploads');
  await expect(view(page).locator('main').getByRole('link')).toHaveText([
    'All your submissions Everything you uploaded, of every type',
    'Mods 12',
    'Tools 1',
    'Mod Categories 1',
    'Collections 3',
    'Contributions',
    'Bitpit',
    'Stamps',
  ]);
  await expect(link(page, 'Bitpit')).toHaveAttribute('href', `${SITE}/members/submissions/bitpit/1000001`);
});

test('uploads still work when the counts do not load', async ({ page, server }) => {
  server.set('Member/Navigator/Submissions', { status: 500 });
  await open(page, 'uploads');
  await expect(link(page, 'Collections')).toBeVisible();
  await expect(view(page).getByText('Your submission types could not be loaded.')).toBeVisible();
});

test('people shows open buddy requests', async ({ page, server }) => {
  await open(page, 'people');
  await expect(link(page, /^Buddy requests/)).toContainText('2');
  await expect(link(page, /^Buddy requests/)).toHaveAttribute('href', `${SITE}/members/network/buddies/1000001?selectedTab=1`);
  server.set('Member/BuddyOverview', { status: 500 });
  await open(page, 'people');
  await expect(link(page, /^Buddies/)).toBeVisible();
  await expect(link(page, /^Buddy requests/)).toHaveCount(0);
});

test('account status shows what needs attention', async ({ page }) => {
  await open(page, 'status');
  await expect(link(page, /^Withheld submissions/)).toContainText('1');
  await expect(link(page, /^Gags/)).not.toContainText('0');
});

test('all pages, also for guests', async ({ page, server }) => {
  asGuest(server);
  await open(page, 'all');
  await expect(view(page).getByRole('heading', { level: 2 })).toHaveText([
    'Content',
    'Community',
    'Members',
    'Leaderboards',
    'Activity logs',
    'GameBanana',
    'Help',
    'Rules and policies',
    'Network',
    'Follow GameBanana',
    'Mod managers',
  ]);
  for (const [name, path] of [
    ['Generators', '/generators'],
    ['Portfolios', '/members/public/portfolio'],
    ['Exemplifications', '/members/public/leaderboards/exemplifications'],
    ['Site rules', '/rules'],
  ]) {
    await expect(link(page, name!)).toHaveAttribute('href', SITE + path);
  }
  await expect(link(page, "What's new in 2.2392")).toHaveAttribute('href', 'https://gamebanana.com/blogs/22392');
  await expect(link(page, 'Discord')).toHaveAttribute('rel', 'noreferrer');
  await view(page).getByRole('searchbox', { name: 'Find a page' }).fill('dmca');
  await expect(view(page).getByRole('link')).toHaveText(['DMCA policy']);
  await view(page).getByRole('searchbox', { name: 'Find a page' }).fill('zzz');
  await expect(view(page).getByText('No page has that name.')).toBeVisible();
});

test('mod managers are only fetched when asked for', async ({ page, server }) => {
  await open(page, 'all');
  await expect(link(page, 'Installers wiki')).toHaveAttribute('href', `${SITE}/wikis/1999`);
  expect(server.count('Member/Navigator/Installers')).toBe(0);
  await view(page).getByRole('button', { name: 'Show mod managers' }).click();
  await expect(link(page, 'HedgeModManager')).toHaveAttribute('href', 'https://gamebanana.com/tools/6641');
  await expect(link(page, 'Modboy')).toBeVisible();
});

for (const width of [360, 900, 1440]) {
  test(`views fit at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['settings/profile', 'activity', 'people', 'status', 'uploads', 'all']) {
      await open(page, path);
      await expect(view(page).getByRole('link').last()).toBeVisible();
      expect([path, await page.evaluate(() => document.documentElement.scrollWidth)]).toEqual([path, width]);
      const top = (await view(page).getByRole('heading').first().boundingBox())!.y;
      const barBox = (await bar(page).getByRole('banner').boundingBox())!;
      expect(top).toBeGreaterThan(barBox.y + barBox.height);
    }
  });
}

test('deleting the account stands out', async ({ page }) => {
  await open(page, 'settings/account');
  const color = (name: RegExp) => link(page, name).locator('.name').evaluate((e) => getComputedStyle(e).color);
  await expect(link(page, /^Delete account/)).toBeVisible();
  expect(await color(/^Delete account/)).toBe('rgb(255, 143, 128)');
  expect(await color(/^Password/)).toBe('rgb(237, 237, 237)');
});

test('account pages stand in the middle of a wide window', async ({ page }) => {
  for (const path of ['activity', 'people', 'status', 'uploads']) {
    await open(page, path);
    await expect(view(page).getByRole('list').first()).toBeVisible();
    const box = (await view(page).locator('.narrow').boundingBox())!;
    expect(Math.abs(box.x - (await page.evaluate(() => document.documentElement.clientWidth) - box.x - box.width))).toBeLessThanOrEqual(1);
  }
});

test('uploads say that the types are loading', async ({ page, server }) => {
  server.set('Member/Navigator/Submissions', { body: fixture('Member/Navigator/Submissions'), delayMs: 1500 });
  await open(page, 'uploads');
  await expect(heading(page, 'By type')).toBeVisible();
  await expect(view(page).getByText('Loading...')).toBeVisible();
  await expect(link(page, /^Mods/)).toBeVisible();
  await expect(view(page).getByText('Loading...')).toHaveCount(0);
});
