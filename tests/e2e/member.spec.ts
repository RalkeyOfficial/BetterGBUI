import type { Page } from '@playwright/test';
import { record } from '../fixtures/lists.ts';
import { bareMember, FULL_MEMBER, fullMember } from '../fixtures/members.ts';
import { FULL, ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, faint, fixture, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const heading = (page: Page) => view(page).getByRole('heading', { level: 1 });
const head = (page: Page) => view(page).locator('.member-head');
const numbers = (page: Page) => view(page).locator('.figures');
const tabs = (page: Page) => view(page).getByRole('navigation', { name: /^(This member|Your profile)$/ });
const open = (page: Page, path = `/members/${FULL_MEMBER}`) => page.goto(path, { waitUntil: 'commit' });
const give = (server: FakeSite, id: number, more: object) => server.set(`Member/${id}/ProfilePage`, { body: bareMember(id, more) });
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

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

const part = (page: Page, name: string) => view(page).locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) });
const titles = (page: Page, column: string) => view(page).locator(`${column} > section h2`).allInnerTexts();
/** The latest posts of a member. */
const posts = (server: FakeSite, id: number, records: object[], total = records.length) =>
  server.set(`Member/${id}/SubFeed`, { body: { _aMetadata: { _nRecordCount: total, _nPerpage: 8, _bIsComplete: total === records.length }, _aRecords: records } });
const eight = Array.from({ length: 8 }, (_, i) => record('Mod', i + 1));

test('the parts stand in the order the member chose, long ones first', async ({ page, server }) => {
  posts(server, FULL_MEMBER, eight, 40);
  await open(page);
  await expect(part(page, 'Submissions 40').getByRole('article')).toHaveCount(8);
  await expect(part(page, 'Submissions 40').getByRole('article').first()).not.toContainText('by Maker');
  expect(await titles(page, '.main-parts')).toEqual(['Announcement', 'Staff bio', 'Submissions 40', expect.stringMatching(/^Comments/)]);
  expect(await titles(page, '.side-parts')).toEqual(['Bio', 'Contact info', 'Communities', 'Donate', 'Responsibilities', 'Medals 3', 'Buddies 12', 'Subscribers 340', 'Studios', 'Points', 'Unlocks', 'Awards', 'Points log', 'Portfolio', 'Featured 5']);
  const [main, side] = [await view(page).locator('.main-parts').boundingBox(), await view(page).locator('.side-parts').boundingBox()];
  expect(side!.x).toBeGreaterThanOrEqual(main!.x + main!.width);
});

test('what the parts say', async ({ page }) => {
  await open(page);
  await expect(part(page, 'Announcement')).toContainText('Hello there');
  await expect(part(page, 'Bio')).toContainText('Favorite GamesCeleste & more');
  await expect(part(page, 'Contact info').getByRole('link', { name: 'maker.example' })).toHaveAttribute('href', 'https://maker.example/');
  await expect(part(page, 'Communities').getByRole('link', { name: 'Join' })).toHaveAttribute('href', 'https://discord.example/abc');
  await expect(part(page, 'Responsibilities').getByRole('heading', { level: 3 })).toHaveText(['Site staff', 'Studio leader', 'Forum helpers']);
  await expect(part(page, 'Medals 3').getByRole('img')).toHaveCount(3);
  await expect(part(page, 'Medals 3').getByRole('link', { name: 'Show all' })).toHaveAttribute('href', `${SITE}/members/stats/medals/20`);
  await expect(part(page, 'Buddies 12').getByRole('link', { name: 'Maker 3, online' })).toHaveAttribute('href', `${SITE}/members/3`);
  await expect(part(page, 'Buddies 12').getByRole('link', { name: 'Show all' })).toHaveAttribute('href', `${SITE}/members/network/buddies/20`);
  await expect(part(page, 'Studios').getByRole('link', { name: 'Studio 7' })).toHaveAttribute('href', `${SITE}/studios/7`);
  await expect(part(page, 'Points')).toContainText('100 points behind Maker 9');
  await expect(part(page, 'Points')).toContainText('Dropped 3 ranks overnight');
  await expect(part(page, 'Awards')).toContainText('Best helper');
  await expect(part(page, 'Points log').getByRole('listitem')).toHaveText([/^\+10Posted a mod/, /^−5Donated/]);
  await expect(part(page, 'Portfolio').getByRole('article')).toHaveCount(1);
});

test('parts that are empty or of an unknown kind are left out, except lists of names and values', async ({ page, server }) => {
  give(server, 2, { _aProfileModules: ['Bio', 'PcSpecs', 'Widget', 'FavoriteTools', 'Medals'], _aBio: [], _aWidget: { x: 1 }, _aFavoriteTools: [{ _sTitle: 'Editor', _sValue: 'Vim' }], _aMedals: [] });
  await open(page, '/members/2');
  await expect(part(page, 'Favorite tools')).toContainText('EditorVim');
  expect(await titles(page, '.side-parts')).toEqual(['Favorite tools']);
});

test('submissions show without being chosen, with a button for every section', async ({ page, server }) => {
  server.set(`Member/${FULL_MEMBER}/ProfilePage`, { body: fullMember(FULL_MEMBER, { _aProfileModules: [] }) });
  posts(server, FULL_MEMBER, eight, 40);
  await open(page);
  const submissions = part(page, 'Submissions 40');
  await expect(submissions.getByRole('navigation', { name: 'Section' }).getByRole('link')).toHaveText(['Mods30', 'Sounds8', 'Questions2']);
  await expect(submissions.getByRole('link', { name: 'Sounds' })).toHaveAttribute('href', `${SITE}/members/submissions/sounds/20`);
  await expect(submissions.getByRole('link', { name: 'Show all' })).toHaveAttribute('href', `${SITE}/members/submissions/sublog/20`);
});

test('without the page of the member there are no buttons per section', async ({ page, server }) => {
  posts(server, FULL_MEMBER, eight, 40);
  server.set(`/members/${FULL_MEMBER}`, { status: 500 });
  await open(page);
  await expect(part(page, 'Submissions 40').getByRole('article')).toHaveCount(8);
  await page.waitForTimeout(300);
  await expect(view(page).getByRole('navigation', { name: 'Section' })).toHaveCount(0);
});

test('someone who posted nothing', async ({ page, server }) => {
  posts(server, 2, []);
  await open(page, '/members/2');
  await expect(part(page, 'Submissions')).toContainText('No submissions yet.');
});

test('a post that was trashed says so, and a sensitive one asks for no picture', async ({ page, server }) => {
  const [plain, warned] = [record('Mod', 1, { _bIsTrashed: true }), record('Mod', 3)];
  posts(server, 2, [plain, warned]);
  await open(page, '/members/2');
  await expect(view(page).getByRole('article').first()).toContainText('Trashed');
  const sensitive = view(page).getByRole('article').nth(1);
  await expect(sensitive.getByRole('button', { name: /^Sensitive content/ })).toBeVisible();
  await expect.poll(() => server.count('/pictures/Mod-3-sfw.png')).toBe(1);
  expect(server.hits.filter((h) => /Mod-3-(220|530|full)/.test(h.path))).toEqual([]);
});

test('when the submissions do not load, the rest still shows', async ({ page, server }) => {
  server.set(`Member/${FULL_MEMBER}/SubFeed`, { status: 500 });
  await open(page);
  await expect(part(page, 'Submissions 40').getByRole('alert')).toContainText('could not be loaded');
  await expect(part(page, 'Bio')).toBeVisible();
  posts(server, FULL_MEMBER, eight, 40);
  await part(page, 'Submissions 40').getByRole('button', { name: 'Try again' }).click();
  await expect(part(page, 'Submissions 40').getByRole('article')).toHaveCount(8);
});

test('texts in an own layout, and the apps in it', async ({ page, server }) => {
  const app = '<?= $d["_aThirdPartyModules"]["_sX"] ?>';
  const template = `?>${app}<module class="PageModule"><h2>My rules</h2>${'Be kind to each other. '.repeat(10)}</module><module class="PageModule"><h1>Mail</h1>Write to me</module>${app}<?`;
  give(server, 2, { _aProfileModules: ['Bio'], _aBio: [{ _sTitle: 'Age', _sValue: '30' }], _sProfileTemplate: template });
  await open(page, '/members/2');
  await expect(part(page, 'My rules')).toContainText('Be kind');
  expect(await titles(page, '.main-parts')).toEqual(['My rules', 'Submissions']);
  expect(await titles(page, '.side-parts')).toEqual(['Bio', 'Mail']);
  await expect(view(page).locator('.side-parts')).toContainText("2 apps on this profile only work on GameBanana's own page.");
  await expect(view(page).getByRole('link', { name: 'Open it there' })).toHaveAttribute('href', `${SITE}/members/2?bgbui=original`);
  await expect(view(page)).not.toContainText('_aThirdPartyModules');
});

test('on a phone the parts stand in one column', async ({ page, server }) => {
  posts(server, FULL_MEMBER, eight, 40);
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  await expect(part(page, 'Submissions 40').getByRole('article')).toHaveCount(8);
  const lefts = await view(page).locator(':is(.main-parts, .side-parts) > section').evaluateAll((all) => [...new Set(all.map((one) => Math.round(one.getBoundingClientRect().left)))]);
  expect(lefts).toEqual([16]);
  expect(await sideways(page)).toBe(0);
});

test('without a picture there is an icon in the middle', async ({ page, server }) => {
  server.set('Member/2/ProfilePage', { body: bareMember(2, { _sAvatarUrl: 'https://images.gamebanana.com/static/img/defaults/avatar.gif' }) });
  await page.goto('/members/2', { waitUntil: 'commit' });
  const middle = async (selector: string) => {
    const { x, y, width, height } = (await page.locator(`bgbui-view .big-face ${selector}`).boundingBox())!;
    return [x + width / 2, y + height / 2];
  };
  const [box, icon] = [await middle('.portrait'), await middle('svg')];
  for (const i of [0, 1]) expect(icon[i]).toBeCloseTo(box[i]!, 0);
});

test('large numbers stay inside their tile', async ({ page, server }) => {
  const busy = { _nLikeCount: 9400, _nViewCount: 1_260_000, _nPostCount: 126, _bWasFeatured: true, _tsDateAdded: 1_700_000_000, _tsDateUpdated: 0 };
  server.set(`Member/${FULL_MEMBER}/SubFeed`, { body: { _aMetadata: { _nRecordCount: 4, _bIsComplete: true }, _aRecords: [1, 2, 4, 6].map((id) => record('Mod', id, busy)) } });
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/members/${FULL_MEMBER}`, { waitUntil: 'commit' });
    const nums = page.locator('bgbui-view .main-parts .nums');
    await expect(nums).toHaveCount(4);
    await expect(nums.first()).toContainText('1.3M');
    expect(await nums.evaluateAll((all) => all.map((e) => e.scrollWidth - e.clientWidth)), `${width}`).toEqual([0, 0, 0, 0]);
  }
});

test('names of duties and lines of a log look like that', async ({ page }) => {
  await open(page);
  const duty = view(page).locator('.duty-name').first();
  await expect(duty).toHaveCSS('font-size', '14px');
  await expect(duty).toHaveCSS('margin-top', '0px');
  const award = part(page, 'Awards').locator('li').first();
  await expect(award).toHaveCSS('padding-top', '0px');
  await expect(award).toHaveCSS('border-top-width', '0px');
  const [list, text] = [await part(page, 'Awards').locator('.log').boundingBox(), await award.locator('span').first().boundingBox()];
  expect(text!.x).toBe(list!.x);
});

test('a value starts next to the first line of its name', async ({ page, server }) => {
  give(server, 2, { _aProfileModules: ['Bio'], _aBio: [{ _sTitle: 'A name that needs more than one line', _sValue: 'Yes' }] });
  await open(page, '/members/2');
  const [name, value] = [await view(page).locator('.fact-list dt').boundingBox(), await view(page).locator('.fact-list dd').boundingBox()];
  expect(name!.height).toBeGreaterThan(30);
  const line = await view(page).locator('.fact-list dd').evaluate((e) => {
    const range = document.createRange();
    range.selectNodeContents(e);
    return range.getBoundingClientRect().top;
  });
  expect(line - name!.y).toBeLessThan(6);
  expect(value!.y).toBe(name!.y);
});

test('after the login expired nothing of the member before shows on the next page', async ({ page, server }) => {
  await page.goto('/members/20', { waitUntil: 'commit' });
  await expect.poll(() => server.count('Member/20/Config')).toBe(1);
  await expect(page.locator('bgbui-bar').getByRole('button', { name: 'My games' })).toBeVisible();
  asGuest(server);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(page.locator('bgbui-bar').getByRole('link', { name: 'Log in' })).toBeVisible();
  const before = server.count('Member/20/ProfilePage');
  const link = (name: RegExp) => page.locator('bgbui-view').getByRole('link', { name }).first();
  await link(/^Members$/).evaluate((e) => ((e as HTMLAnchorElement).href = '/mods'));
  await link(/^Members$/).click();
  await expect(page.locator('bgbui-view').getByRole('article').first()).toBeVisible();
  await page.evaluate(() => history.back());
  await expect(page.locator('bgbui-view').getByRole('heading', { level: 1 })).toBeVisible();
  expect(server.count('Member/20/ProfilePage')).toBe(before + 1);
  await expect(page.locator('bgbui-view').getByRole('button', { name: 'Add a comment' })).toHaveCount(0);
  expect(server.count('Member/20/Config')).toBe(1);
});
