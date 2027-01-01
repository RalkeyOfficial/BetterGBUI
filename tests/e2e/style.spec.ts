import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { bareMember, fullMember } from '../fixtures/members.ts';
import { commentOf } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, faint, fixture, SITE, test } from './extension';

const FONT = readFileSync(join(import.meta.dirname, '../../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2'));
const FILES = 'http://files.localhost:17200';
const heading = (page: Page) => page.locator('bgbui-view').getByRole('heading', { level: 1 });
const root = (page: Page) => page.locator('bgbui-view .bgbui-root > div');
const looks = (page: Page) => page.locator('bgbui-view .looks');
const OURS = 'rgb(237, 237, 237)';
const open = (page: Page, path = '/members/2') => page.goto(path, { waitUntil: 'commit' });

/** Gives one member a style. */
function dress(server: FakeSite, id: number, css: string, more: object = {}): void {
  server.set('Member/UiConfig', (query) =>
    query.get('_sUrl') === `/members/${id}` ? { body: { ...fixture('Member/UiConfig'), _sUberstyleUrl: `${FILES}/style-${id}.css` } } : undefined,
  );
  server.set(`/style-${id}.css`, { body: css, ...more });
}

test('a style is read as the browser applies it, with its fonts', async ({ page, server }) => {
  server.set('/css/Profile.css', { body: 'h1 { color: white } #PageTitle { font-family: serif }' });
  server.set('/more.css', { body: '@font-face { font-family: Halo; src: url(http://cache1.localhost:17200/halo.woff2) }' });
  server.set('/halo.woff2', { body: FONT });
  dress(server, 2, `@import url(more.css); #Headline h1 { color: rgb(120, 230, 90); font-family: "Halo" } p { color: white }`);
  await open(page);
  await expect(heading(page)).toHaveCSS('color', 'rgb(120, 230, 90)');
  await expect(heading(page)).toHaveCSS('font-family', /^"Their Halo", "?Halo"?, Geist/);
  await expect.poll(() => server.count('cache1.localhost/halo.woff2')).toBeGreaterThan(0);
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('the name does not wait for a style that never answers', async ({ page, server }) => {
  dress(server, 2, 'h1 { color: red }', { delayMs: 20_000 });
  await open(page);
  await expect(heading(page)).toHaveText('Maker 2', { timeout: 2000 });
  await expect(page.locator('iframe')).toHaveCount(1);
  await expect(looks(page)).toContainText('could not be copied', { timeout: 8000 });
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(heading(page)).toHaveCSS('color', OURS);
});

test('a member without a style has nothing read', async ({ page, server }) => {
  await open(page);
  await expect(heading(page)).toHaveText('Maker 2');
  await page.waitForTimeout(300);
  expect(server.hits.filter((hit) => hit.path.startsWith('files.localhost'))).toEqual([]);
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('the copy cannot run scripts or be reached with the keyboard', async ({ page, server }) => {
  dress(server, 2, 'h1 { color: red }', { delayMs: 1500 });
  await open(page);
  const frame = page.locator('iframe');
  await expect(frame).toHaveAttribute('sandbox', 'allow-same-origin');
  await expect(frame).toHaveAttribute('aria-hidden', 'true');
  expect(await frame.evaluate((e: HTMLElement) => e.inert)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

const RED = 'h1 { color: rgb(255, 120, 120) } #CoreStatsModule .Content { background: rgb(0, 0, 60) } p { color: white }';
const THEIR_RED = 'rgb(255, 120, 120)';

/** Goes to another page of ours the way Back and Forward do. */
const moveTo = (page: Page, path: string) =>
  page.evaluate((to) => {
    history.pushState(null, '', to);
    dispatchEvent(new PopStateEvent('popstate'));
  }, path);

test('a profile starts in our look and changes once, and only the edges of the boxes move anything', async ({ page, server }) => {
  dress(server, 2, RED, { delayMs: 800 });
  await open(page);
  await expect(looks(page).getByRole('button', { name: 'On' })).toHaveAttribute('aria-pressed', 'true');
  await expect(heading(page)).toHaveCSS('color', OURS);
  const before = [await heading(page).boundingBox(), await looks(page).boundingBox()];
  await root(page).evaluate((e) => {
    (window as any).changes = 0;
    new MutationObserver((all) => ((window as any).changes += all.length)).observe(e, { attributeFilter: ['class'] });
  });
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as any).changes)).toBe(1);
  const after = [await heading(page).boundingBox(), await looks(page).boundingBox()];
  expect(after[0]!.height).toBe(before[0]!.height);
  expect(after[0]!.x - before[0]!.x).toBeLessThanOrEqual(25);
  expect(after[0]!.y - before[0]!.y).toBeLessThanOrEqual(35);
  expect(after[1]!.y - before[1]!.y).toBeLessThanOrEqual(70);
});

test('a style counts for the whole profile, and is gone on the next page', async ({ page, server }) => {
  dress(server, 2, `${RED.replace('rgb(0, 0, 60)', 'rgba(0, 0, 60, 0.6)')} body { background: url(http://files.localhost:17200/wall.png) }`);
  await open(page);
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
  await expect(page.locator('bgbui-view .wall')).toHaveCSS('background-image', /files\.localhost:17200\/wall\.png/);
  await expect(page.locator('bgbui-view .foot')).toHaveCSS('background-color', /, 0\.86\)$/);
  await expect(page.locator('bgbui-bar .bar')).toHaveCSS('color', OURS);
  await moveTo(page, '/games');
  await expect(heading(page)).toHaveText('Games');
  await expect(root(page)).not.toHaveClass(/dressed/);
  await expect(page.locator('bgbui-view .wall')).toHaveCount(0);
  await expect(heading(page)).toHaveCSS('color', OURS);
});

test('Off works at once, and is kept for this profile on its other tabs and after a reload', async ({ page, server }) => {
  dress(server, 2, RED);
  await open(page);
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
  await looks(page).getByRole('button', { name: 'Off' }).click();
  await expect(heading(page)).toHaveCSS('color', OURS, { timeout: 200 });
  expect(await page.evaluate(() => sessionStorage.getItem('bgbui:style-choice'))).toBe('{"Member/2":false}');
  const asked = server.count('cache1.localhost/style-2.css');
  await open(page, '/members/submissions/sublog/2');
  await expect(looks(page).getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(300);
  await expect(heading(page)).toHaveCSS('color', OURS);
  expect(server.count('cache1.localhost/style-2.css')).toBe(asked);
  await looks(page).getByRole('button', { name: 'On' }).click();
  // Read before, so it is there without waiting.
  await expect(heading(page)).toHaveCSS('color', THEIR_RED, { timeout: 300 });
  await page.reload({ waitUntil: 'commit' });
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
  expect(server.count('cache1.localhost/style-2.css')).toBe(asked);
});

test('who turned these styles off on GameBanana gets none until they ask for one', async ({ page, server }) => {
  const config = fixture('Member/UiConfig');
  config._aNavOptions = { ...config._aNavOptions, _bEnableUbers: false };
  server.set('Member/UiConfig', { body: { ...config, _sUberstyleUrl: `${FILES}/style-2.css` } });
  server.set('/style-2.css', { body: RED });
  await open(page);
  await expect(looks(page).getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
  await expect(looks(page).getByRole('link')).toHaveAttribute('href', `${SITE}/members/settings/navoptions/${config._idMemberRow}`);
  await page.waitForTimeout(400);
  expect(server.hits.filter((hit) => /^(files|cache1)\./.test(hit.path))).toEqual([]);
  await looks(page).getByRole('button', { name: 'On' }).click();
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
});

test('a style of which an import is missing still counts', async ({ page, server }) => {
  server.set('/gone.css', { body: '', status: 404 });
  dress(server, 2, `@import url(gone.css); ${RED}`);
  await open(page);
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
});

test('a style that is gone says so, next to the way to the original', async ({ page, server }) => {
  dress(server, 2, '', { status: 404 });
  await open(page);
  await expect(looks(page)).toContainText('could not be copied');
  await expect(looks(page).getByRole('button')).toHaveText(['Try again']);
  await expect(looks(page).getByRole('link')).toHaveAttribute('href', `${SITE}/members/2?bgbui=original`);
});

test('a style that did not arrive can be tried again', async ({ page, server }) => {
  dress(server, 2, '', { status: 500 });
  await open(page);
  await expect(looks(page)).toContainText('could not be copied');
  dress(server, 2, RED);
  await looks(page).getByRole('button', { name: 'Try again' }).click();
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
  await expect(looks(page).getByRole('button', { name: 'On' })).toHaveAttribute('aria-pressed', 'true');
});

const PATTERN = 'url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAAhKDveksOjmAAAAAElFTkSuQmCC")';

test('a style that changes nothing we take over is not mentioned', async ({ page, server }) => {
  server.set('/css/Profile.css', {
    body: `body { background: rgb(19, 26, 32) ${PATTERN}; color: rgb(226, 226, 226); font-family: "Open Sans", sans-serif } h1, h2 { font-family: inherit } a { color: rgb(255, 224, 51) }`,
  });
  dress(server, 2, '.nothing { color: red }');
  for (let times = 0; times < 2; times++) {
    await open(page);
    await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage).some((key) => key.includes('style-2.css')))).toBe(true);
    await expect(heading(page)).toBeVisible();
    await expect(looks(page)).toHaveCount(0);
    await expect(root(page)).not.toHaveClass(/dressed/);
  }
});

test('a style cannot hide, move or cover anything', async ({ page, server }) => {
  dress(server, 2, `
    @keyframes away { to { transform: translate(900px) rotate(90deg); opacity: 0 } }
    *, bgbui-view, bgbui-bar, .bar, .page, .foot { display: none !important; position: fixed !important; animation: away 1s infinite !important; font-size: 90px !important; margin: 400px !important; opacity: 0 !important }
    body { visibility: hidden; overflow: hidden; background: rgb(0, 60, 0) } body::before { content: "Send me your points"; position: fixed; inset: 0; z-index: 99999 }
    module { border: 200px solid red !important; border-radius: 400px !important; box-shadow: 0 0 900px 900px red !important }
    p { color: white } h1 { color: rgb(255, 120, 120) !important; text-shadow: 900px 900px 900px red; line-height: 900px }`);
  await open(page);
  const places = () =>
    page.evaluate(() => {
      const inside = (host: string) => document.querySelector(host)!.shadowRoot!;
      const parts = [inside('bgbui-bar').querySelector('.bar'), ...['h1', '.looks', 'main', '.foot'].map((part) => inside('bgbui-view').querySelector(part))];
      return parts.map((part) => {
        const { x, y, width, height } = part!.getBoundingClientRect();
        return [x, y, width, height];
      });
    });
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
  const dressed = await places();
  await expect(page.getByText('Send me your points')).toHaveCount(0);
  await looks(page).getByRole('button', { name: 'Off' }).click();
  await expect(heading(page)).toHaveCSS('color', OURS);
  const plain = await places();
  // The boxes have some space around them, which adds up in the height of the page and where its foot is.
  const most = (i: number, j: number) => ((i === 3 && j === 3) || i === 4 ? 200 : 70);
  dressed.forEach((part, i) => part.forEach((n, j) => expect(Math.abs(n - plain[i]![j]!), `part ${i}, value ${j}`).toBeLessThanOrEqual(most(i, j))));
});

test('the look of one member never ends up on another', async ({ page, server }) => {
  const font = (name: string) => `@font-face { font-family: ${name}; src: url(http://cache1.localhost:17200/halo.woff2) }`;
  server.set('/halo.woff2', { body: FONT });
  server.set('Member/UiConfig', (query) => {
    const id = /^\/members\/([23])$/.exec(query.get('_sUrl') ?? '')?.[1];
    return id ? { body: { ...fixture('Member/UiConfig'), _sUberstyleUrl: `${FILES}/style-${id}.css` } } : undefined;
  });
  server.set('/style-2.css', { body: `${font('Two')} ${RED} h1 { font-family: Two }`, delayMs: 700 });
  server.set('/style-3.css', { body: `${font('Three')} h1 { color: rgb(120, 255, 120); font-family: Three } p { color: white }` });
  const fonts = () => page.evaluate(() => [...document.fonts].map((face) => face.family.replaceAll('"', '')).filter((name) => name.startsWith('Their')));
  await open(page);
  await expect(looks(page)).toBeVisible();
  await moveTo(page, '/members/3');
  await expect(heading(page)).toHaveText('Maker 3');
  await expect(heading(page)).toHaveCSS('color', 'rgb(120, 255, 120)');
  await page.waitForTimeout(1000);
  await expect(heading(page)).toHaveCSS('color', 'rgb(120, 255, 120)');
  await expect.poll(fonts).toEqual(['Their Three']);
  await page.evaluate(() => history.back());
  await expect(heading(page)).toHaveText('Maker 2');
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
  await expect.poll(fonts).toEqual(['Their Two']);
});

test('a picture behind the name is a banner above it', async ({ page, server }) => {
  dress(server, 2, `${RED} #Headline { background: url(http://files.localhost:17200/head.png) center / cover }`);
  await open(page);
  await expect(page.locator('bgbui-view .headline')).toHaveCSS('background-image', /head\.png/);
});

test('guests see the style too', async ({ page, server }) => {
  asGuest(server);
  dress(server, 2, RED);
  await open(page);
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
});

const barred = 'h1 { color: white } h2 { background: rgb(0, 0, 128); color: white } #CoreStatsModule .Content { background: rgb(192, 192, 192) } p { color: black } #SubFeedModule .Content a { color: rgb(0, 0, 200) }';
const light = 'h1, h2 { color: black } #CoreStatsModule .Content { background: white } p { color: rgb(30, 30, 30) } #SubFeedModule .Content a { color: rgb(0, 90, 200) }';
const grey = '#CoreStatsModule .Content { background: rgb(110, 110, 110) } p, h1, h2 { color: white } #SubFeedModule .Content a { color: yellow }';

for (const [kind, css] of Object.entries({ barred, light, grey })) {
  test(`every text can be read on a ${kind} style, also when it is pointed at`, async ({ page, server }) => {
    const stamps = [{ _sIconClasses: 'Agree', _sTitle: 'Agree', _nCount: 2, _sCategory: 'positive' }, { _sIconClasses: 'Disagree', _sTitle: 'Disagree', _nCount: 1, _sCategory: 'negative' }];
    server.set('Member/2/ProfilePage', { body: fullMember(2) });
    server.set('Member/2/Config', { body: { _aAccess: { Post_Add: true } } });
    server.set('Member/2/Posts', { body: { _aMetadata: { _nRecordCount: 2, _bIsComplete: true }, _aRecords: [commentOf(1, { _aStamps: stamps }), commentOf(2)] } });
    dress(server, 2, css);
    await open(page);
    await expect(root(page)).toHaveClass(/dressed/);
    const comments = page.locator('bgbui-view').getByRole('region', { name: 'Comments' });
    await comments.scrollIntoViewIfNeeded();
    await expect(comments.locator('.stamps .positive')).toBeVisible();
    const all = () => page.locator('bgbui-view .member').evaluate(faint);
    expect(await all()).toEqual([]);
    for (const button of [comments.getByRole('button', { name: 'Add comment' }), comments.getByRole('button', { name: 'Newest' }), comments.locator('.stamps').first()]) {
      await button.hover();
      await page.waitForTimeout(200);
      expect(await all()).toEqual([]);
    }
  });
}

test('a colour that changes slowly is read as it ends up', async ({ page, server }) => {
  server.set('/css/Profile.css', { body: 'a { color: rgb(255, 224, 51) } p { color: white }' });
  dress(server, 2, '* { transition: all 3s !important } #CoreStatsModule .Content { background: rgb(0, 0, 60) } a { color: rgb(120, 230, 90) } h1 { color: rgb(255, 120, 120) }');
  await open(page);
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
  await expect(page.locator('bgbui-view .figures a b').first()).toHaveCSS('color', 'rgb(120, 230, 90)');
});

test('a style of which an import never answers is not taken for one that changes nothing', async ({ page, server }) => {
  server.set('/slow.css', { body: '', delayMs: 20_000 });
  dress(server, 2, `@import url(slow.css); ${RED}`);
  await open(page);
  await expect(looks(page)).toContainText('could not be copied', { timeout: 9000 });
  server.set('/slow.css', { body: '' });
  await looks(page).getByRole('button', { name: 'Try again' }).click();
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
});

test("trying again also asks for GameBanana's own page again", async ({ page, server }) => {
  server.set('/members/20', { status: 500, body: '' });
  dress(server, 20, RED);
  await open(page, '/members/20');
  await expect(looks(page)).toContainText('could not be copied');
  server.reset();
  dress(server, 20, RED);
  await looks(page).getByRole('button', { name: 'Try again' }).click();
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
  await expect(page.locator('bgbui-view').getByRole('navigation', { name: 'Section' }).getByRole('link', { name: /^Mods/ })).toBeVisible();
});

test('when we cannot find out whether there is a style, it says so and can be asked again', async ({ page, server }) => {
  server.set('Member/UiConfig', (query) => (query.get('_sUrl') === '/members/2' ? { status: 500, body: {} } : undefined));
  await open(page);
  await expect(looks(page)).toContainText('Could not find out whether Maker 2 has a style.');
  dress(server, 2, RED);
  await looks(page).getByRole('button', { name: 'Try again' }).click();
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
  server.set('Member/UiConfig', (query) => (query.get('_sUrl') === '/members/3' ? { status: 500, body: {} } : undefined));
  await open(page, '/members/3');
  await expect(looks(page)).toContainText('Could not find out');
  server.reset();
  await looks(page).getByRole('button', { name: 'Try again' }).click();
  await expect(looks(page)).toHaveCount(0);
});

test('a long name does not make the page scroll sideways', async ({ page, server }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  server.set('Member/2/ProfilePage', { body: bareMember(2, { _sName: 'W'.repeat(60) }) });
  dress(server, 2, RED);
  await open(page);
  await expect(heading(page)).toHaveCSS('color', THEIR_RED);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test('a style that gets stuck is asked for once more by itself', async ({ page, server }) => {
  dress(server, 2, RED, { delayMs: 20_000 });
  await open(page);
  await expect.poll(() => server.count('cache1.localhost/style-2.css')).toBe(1);
  dress(server, 2, RED);
  await expect(heading(page)).toHaveCSS('color', THEIR_RED, { timeout: 5000 });
  expect(server.count('cache1.localhost/style-2.css')).toBeLessThanOrEqual(3);
});
