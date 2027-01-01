import type { Page } from '@playwright/test';
import { asLeader, asOwner, bareGuild, fullGuild, type Model, OWNER, position } from '../fixtures/guilds.ts';
import { commentsOf, FULL } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, faint, fixture, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const heading = (page: Page) => view(page).getByRole('heading', { level: 1 });
const head = (page: Page) => view(page).locator('.guild-head');
const figures = (page: Page) => view(page).locator('.figures > *');
const tabs = (page: Page, kind = 'studio') => view(page).getByRole('navigation', { name: `This ${kind}` });
const part = (page: Page, name: string) => view(page).locator('.part').filter({ has: page.getByRole('heading', { name, level: 2 }) });
const open = (page: Page, path = '/studios/20') => page.goto(path, { waitUntil: 'commit' });
const give = (server: FakeSite, model: Model, id: number, more: object = {}) => server.set(`${model}/${id}/ProfilePage`, { body: (id === 20 ? fullGuild : bareGuild)(model, id, more) });
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const moveTo = (page: Page, path: string) =>
  page.evaluate((to) => {
    history.pushState(null, '', to);
    dispatchEvent(new PopStateEvent('popstate'));
  }, path);

for (const width of [1440, 390]) {
  test(`a guest sees everything of a studio at ${width} wide`, async ({ page, server }) => {
    await page.setViewportSize({ width, height: 900 });
    asGuest(server);
    await open(page);
    await expect(page).toHaveTitle('Studio 20 - GameBanana');
    await expect(view(page).getByRole('navigation', { name: 'Breadcrumbs' }).locator('a')).toHaveText(['Community', 'Studios', 'Studio 20']);
    await expect(head(page)).toContainText('Mods & more');
    await expect(head(page)).toContainText('Led by Maker 2 and 1 more');
    await expect(head(page)).toContainText('Active 2 days ago');
    await expect(head(page)).toContainText(/Started \w+ \d+, \d{4}/);
    await expect(head(page)).toContainText('ID 20');
    await expect(head(page).locator('.guild-sign')).toHaveAttribute('src', /banner-Studio/);
    await expect(head(page).getByRole('button', { name: 'Ask to join' })).toBeVisible();
    await expect(head(page)).toContainText('The leaders decide who joins');
    await expect(head(page).getByRole('button', { name: 'Subscribe' })).toBeVisible();
    await expect(figures(page)).toHaveText([/^40\s*Members$/, /^40\s*Submissions$/, /^1,204\s*Subscribers$/, /^#5\s*Rank of all studios$/, /^40\s*Featured$/]);
    await expect(figures(page).nth(3)).toHaveAttribute('href', `${SITE}/studios/ranks`);
    await expect(tabs(page).getByRole('link')).toHaveText(['Overview', 'Submissions40', 'Featured40', 'Members40', 'Open positions2', 'Rules2']);

    await expect(view(page).locator('.main-parts h2')).toHaveText(['About', 'Our news', 'Picked by the leaders', 'Submissions 40', 'Open positions 2', /^Comments/]);
    await expect(view(page).locator('.side-parts h2')).toHaveText(['Leadership 2', 'Social links', 'Members 40', 'Rank', 'What they do', 'Awards 2']);
    await expect(part(page, 'About').locator('b')).toHaveText('mods');
    await expect(part(page, 'Submissions').locator('.tiles > *')).toHaveCount(8);
    await expect(part(page, 'Submissions').getByRole('navigation', { name: 'Section' }).getByRole('link')).toHaveText(['Mods30', 'Sounds8', 'WiPs2']);
    await expect(part(page, 'Submissions').getByRole('link', { name: /^Sounds/ })).toHaveAttribute('href', `${SITE}/studios/submissions/sounds/20`);
    await expect(part(page, 'Open positions').getByRole('listitem')).toHaveText([/Modelling for Celeste\s*We need Modelling\s*Ask to join/, /Music\s*We need Music\s*Ask to join/]);
    await expect(part(page, 'Social links').getByRole('link')).toHaveText(['social.example/us']);
    await expect(part(page, 'Rank').getByRole('listitem')).toHaveText(['Sounds#8', 'Mods#15']);
    await expect(part(page, 'Awards').getByRole('listitem')).toHaveText(['Modder of the MonthJun 2023', 'Tutor of the MonthApr 2023']);
    await expect(part(page, 'What they do')).toContainText('Celeste');
    await expect(part(page, 'What they do')).toContainText('Textures');
    await expect(view(page).getByRole('link', { name: /^Edit/ })).toHaveCount(0);
    await expect(view(page)).not.toContainText('Add to your');
    expect(await sideways(page)).toBe(0);
  });

  test(`a club has no posts, subscribers or rank at ${width} wide`, async ({ page, server }) => {
    await page.setViewportSize({ width, height: 900 });
    asGuest(server);
    server.set('Club/20/Posts', { body: { _aMetadata: { _nRecordCount: 350, _nPerpage: 15, _bIsComplete: false }, _aRecords: [] } });
    await open(page, '/clubs/20');
    await expect(heading(page)).toHaveText('Club 20');
    await expect(figures(page)).toHaveText([/^40\s*Members$/, /^350\s*Comments$/]);
    await expect(tabs(page, 'club').getByRole('link')).toHaveText(['Overview', 'Members40', 'Rules2']);
    await expect(head(page).getByRole('button', { name: 'Subscribe' })).toHaveCount(0);
    await expect(view(page).locator('.main-parts h2')).toHaveText(['About', 'Our news', /^Comments/]);
    await expect(view(page).locator('.side-parts h2')).toHaveText(['Leadership 2', 'Members 40', 'Social links']);
    expect(server.hits.filter((h) => /SubFeed|Featured|Awards|Rank/.test(h.path))).toEqual([]);
    expect(await sideways(page)).toBe(0);
  });
}

test('a studio of which hardly anything is known leaves the rest out', async ({ page }) => {
  await open(page, '/studios/7');
  await expect(heading(page)).toHaveText('Studio 7');
  await expect(figures(page)).toHaveText([/^1\s*Member$/, /^0\s*Submissions$/, /^0\s*Subscribers$/, /^Not yet\s*Rank of all studios$/, /^\d+\s*Featured$/]);
  await expect(view(page).locator('.part h2')).toHaveText(['Submissions']);
  await expect(part(page, 'Submissions')).toContainText('No submissions yet.');
  await expect(head(page).locator('.guild-sign, .guild-flag, .member-title')).toHaveCount(0);
  await expect(head(page)).toContainText('Led by Maker 2');
  await expect(head(page)).not.toContainText('more');
});

test('who leads it is the owner in the list of members, or else who made the page', async ({ page, server }) => {
  const row = (id: number, more: object) => ({ _sRank: 'leader', _tsJoinDate: 5, _aMember: { _idRow: id, _sName: `Maker ${id}`, _sProfileUrl: `${SITE}/members/${id}` }, ...more });
  server.set('Studio/20/Members', { body: { _aMetadata: { _nRecordCount: 2, _bIsComplete: true }, _aRecords: [row(2, {}), row(3, { _bIsOwner: true })] } });
  await open(page);
  await expect(head(page).locator('.guild-led')).toHaveText('Led by Maker 3 and 1 more');
  server.set('Studio/20/Members', { status: 500 });
  await open(page);
  await expect(head(page).locator('.guild-led')).toHaveText(`Led by Maker ${OWNER} and 1 more`);
  await expect(part(page, 'Members')).toContainText('The members could not be loaded.');
});

test('a part that fails says so, and the rest is there', async ({ page, server }) => {
  for (const path of ['Studio/20/SubFeed', 'Studio/20/Rank', 'Studio/20/Awards', 'Util/List/Featured']) server.set(path, { status: 500 });
  await open(page);
  await expect(part(page, 'Submissions')).toContainText('The submissions could not be loaded.');
  await expect(part(page, 'Rank')).toContainText('The ranks could not be loaded.');
  await expect(part(page, 'Awards')).toContainText('The awards could not be loaded.');
  await expect(figures(page)).toHaveText([/Members/, /Subscribers/, /Rank/]);
  server.set('Studio/20/Awards', { body: [{ _tsDateAwarded: 1680400802, _sAwardTitle: 'Tutor of the Month' }] });
  await part(page, 'Awards').getByRole('button', { name: 'Try again' }).click();
  await expect(part(page, 'Awards')).toContainText('Tutor of the Month');
});

test('the comments of a studio work as on posts', async ({ page, server }) => {
  await open(page);
  await view(page).getByRole('region', { name: 'Comments' }).scrollIntoViewIfNeeded();
  await expect.poll(() => server.count('Studio/20/Posts')).toBe(1);
  await expect(view(page).getByRole('button', { name: 'Add comment' })).toBeVisible();
  server.set('Club/20/Config', { body: { _aAccess: { Post_Add: false } } });
  await open(page, '/clubs/20');
  await expect(view(page)).toContainText('You cannot comment on this club.');
});

for (const [what, path, reply] of [
  ['one that does not exist', '/studios/404', undefined],
  ['one that is trashed', '/clubs/9', { body: bareGuild('Club', 9, { _bIsTrashed: true }) }],
] as const)
  test(`${what} gets the original page once`, async ({ page, server }) => {
    if (reply) server.set('Club/9/ProfilePage', reply);
    await open(page, path);
    await expect(page.locator('#MainContent h1')).toHaveText(`Original ${path}`);
    await expect(page).toHaveURL(SITE + path);
  });

test('a long name, a banner that does not load and code in texts break nothing', async ({ page, server }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const bad = '<script>document.title = "hacked"</script><img src="x" onerror="document.title = \'hacked\'">Notes';
  give(server, 'Studio', 20, { _sName: 'W'.repeat(60), _sBannerUrl: `${SITE}/apiv13/gone.png`, _aOpenPositions: [position('Modelling', { _sNotes: bad })], _sText: bad });
  await open(page);
  await expect(heading(page)).toHaveText('W'.repeat(60));
  await expect(head(page).locator('.guild-sign')).toHaveCount(0);
  await expect(part(page, 'Open positions').locator('.prose')).toHaveText('Notes');
  await expect(view(page).locator('.prose script, .prose [onerror]')).toHaveCount(0);
  await expect(page).toHaveTitle(`${'W'.repeat(60)} - GameBanana`);
  expect(await sideways(page)).toBe(0);
});

test('going on to another one while the first still loads shows only the other', async ({ page, server }) => {
  await open(page, `/mods/${FULL}`);
  await expect(heading(page)).toBeVisible();
  server.set('Studio/20/ProfilePage', { delayMs: 700, body: fullGuild('Studio', 20) });
  await moveTo(page, '/studios/20');
  await expect.poll(() => server.count('Studio/20/ProfilePage')).toBe(1);
  await moveTo(page, '/studios/21');
  await expect(heading(page)).toHaveText('Studio 21');
  await page.waitForTimeout(900);
  await expect(heading(page)).toHaveText('Studio 21');
  await expect(heading(page)).toBeFocused();
  await expect(part(page, 'Submissions')).toContainText('No submissions yet.');
  // A club with the same number is something else.
  await moveTo(page, '/clubs/21');
  await expect(heading(page)).toHaveText('Club 21');
  await expect(tabs(page, 'club')).toBeVisible();
});

test('the other picks show after a click', async ({ page, server }) => {
  const picks = fullGuild('Studio', 20)._aFeaturedSubs;
  give(server, 'Studio', 20, { _aFeaturedSubs: [1, 2, 3, 4, 5, 6].map((id) => ({ ...picks[0], _idRow: id, _sProfileUrl: `${SITE}/mods/${id}` })) });
  await open(page);
  await expect(part(page, 'Picked by the leaders').locator('.tiles > *')).toHaveCount(4);
  await part(page, 'Picked by the leaders').getByRole('button', { name: 'Show all 6' }).click();
  await expect(part(page, 'Picked by the leaders').locator('.tiles > *')).toHaveCount(6);
});

test('the menu copies the link and leads to the original', async ({ page }) => {
  await open(page);
  await head(page).getByRole('button', { name: 'More' }).click();
  await expect(head(page).getByRole('link', { name: 'This page on GameBanana' })).toHaveAttribute('href', `${SITE}/studios/20?bgbui=original`);
  await expect(head(page).getByRole('button', { name: 'Copy link' })).toBeVisible();
});

test('a studio is followed, by its leaders too but not by its owner', async ({ page, server }) => {
  give(server, 'Studio', 20, asLeader);
  server.set('Studio/20/Subscription/Add', { body: { _bAccessorIsSubscribed: true, _idAccessorSubscriptionRow: 92, _nSubscriberCount: 1205 } });
  await open(page);
  await head(page).getByRole('button', { name: 'Subscribe' }).click();
  await expect(head(page).getByRole('button', { name: 'Subscribed' })).toBeVisible();
  await expect(figures(page).nth(2)).toContainText('1,205');
  give(server, 'Studio', 20, asOwner);
  await open(page);
  await expect(head(page).getByRole('link', { name: 'Manage studio' })).toBeVisible();
  await expect(head(page).getByRole('button', { name: /^Subscri/ })).toHaveCount(0);
});

const FILES = 'http://files.localhost:17200';
const RED = 'h1 { color: rgb(255, 120, 120) }';
const OURS = 'rgb(237, 237, 237)';
const COLORS = { PageTitleColor: '#ff7878', BodyBackground: '#000040' };
const looks = (page: Page) => view(page).locator('.looks');
/** What GameBanana's own CSS does with the simple colours. */
const useColors = (server: FakeSite) => server.set('/css/Profile.css', { body: 'h1 { color: var(--PageTitleColor, white) } body { background: var(--BodyBackground, #222) }' });
function dress(server: FakeSite, paths: string[], more: object = {}): void {
  server.set('Member/UiConfig', (query) => {
    const config = fixture('Member/UiConfig');
    return { body: { ...config, ...more, _sUberstyleUrl: paths.includes(query.get('_sUrl')!) ? `${FILES}/style.css` : '' } };
  });
  server.set('/style.css', { body: RED });
}

test('simple colours dress a studio without another style', async ({ page, server }) => {
  useColors(server);
  give(server, 'Studio', 20, { _aEzUber: COLORS });
  await open(page);
  await expect(heading(page)).toHaveCSS('color', 'rgb(255, 120, 120)');
  await expect(looks(page)).toContainText('Style of this studio');
  await expect(looks(page).getByRole('link', { name: 'See it as they made it' })).toHaveAttribute('href', `${SITE}/studios/20?bgbui=original`);
  await moveTo(page, '/games');
  await expect(heading(page)).toHaveText('Games');
  await expect(heading(page)).toHaveCSS('color', OURS);
});

test('a style of a club, with simple colours too', async ({ page, server }) => {
  useColors(server);
  dress(server, ['/clubs/20']);
  give(server, 'Club', 20, { _aEzUber: { ...COLORS, PageTitleColor: '#0f0' } });
  await open(page, '/clubs/20');
  await expect(heading(page)).toHaveCSS('color', 'rgb(255, 120, 120)');
  expect(await view(page).locator('.guild').evaluate(faint)).toEqual([]);
});

test('turning off the style of a studio leaves the member with its number alone', async ({ page, server }) => {
  useColors(server);
  dress(server, ['/studios/20', '/members/20']);
  await open(page);
  await expect(heading(page)).toHaveCSS('color', 'rgb(255, 120, 120)');
  await looks(page).getByRole('button', { name: 'Off' }).click();
  await expect(heading(page)).toHaveCSS('color', OURS);
  await open(page, '/members/20');
  await expect(looks(page).getByRole('button', { name: 'On' })).toHaveAttribute('aria-pressed', 'true');
  await expect(heading(page)).not.toHaveCSS('color', OURS);
});

test('who turned styles off on GameBanana still gets simple colours, as there', async ({ page, server }) => {
  useColors(server);
  const config = fixture('Member/UiConfig');
  dress(server, ['/studios/21'], { _aNavOptions: { ...config._aNavOptions, _bEnableUbers: false } });
  give(server, 'Studio', 20, { _aEzUber: COLORS });
  give(server, 'Studio', 21, { _aEzUber: COLORS });
  await open(page);
  await expect(heading(page)).toHaveCSS('color', 'rgb(255, 120, 120)');
  await expect(looks(page).getByRole('link')).toHaveText('See it as they made it');
  await open(page, '/studios/21');
  await expect(looks(page).getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
  await expect(looks(page).getByRole('link')).toHaveText('You turned these off on GameBanana');
  await expect(heading(page)).toHaveCSS('color', OURS);
});

test('the banner has its own size, and its own row on a phone', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await open(page);
    const sign = head(page).locator('.guild-sign');
    await sign.evaluate((el) => Object.assign(el.style, { width: '160px', height: '40px' }));
    const [picture, name] = [(await sign.boundingBox())!, (await heading(page).boundingBox())!];
    expect(picture.width).toBe(160);
    if (width === 390) expect(picture.y + picture.height).toBeLessThanOrEqual(name.y);
    else expect(picture.x + picture.width).toBeLessThan(name.x);
  }
});

test('comments of the owner are marked as such', async ({ page, server }) => {
  server.set('Studio/20/Posts', commentsOf(3));
  await open(page);
  await view(page).locator('.comments').scrollIntoViewIfNeeded();
  await expect(view(page).locator('.comments .comment').first().locator('.role').first()).toHaveText('Owner');
});
