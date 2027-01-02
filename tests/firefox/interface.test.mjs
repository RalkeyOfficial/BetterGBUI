import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { Key } from 'selenium-webdriver';
import { fullGuild } from '../fixtures/guilds.ts';
import { SITE, startServer } from '../fixtures/server.ts';
import { startFirefox } from './firefox.mjs';

let site;
let ff;

before(async () => {
  site = await startServer();
  ff = await startFirefox();
});
after(async () => {
  await ff?.driver.quit();
  await site?.close();
});

test('from the avatar menu to a setting and back', async () => {
  await ff.open('/apps/123');
  await (await ff.inShadow('bgbui-bar', '[aria-label^="Your account"]')).click();
  await (await ff.inShadow('bgbui-bar', 'a[href$="bgbui=settings/account"]')).click();
  const find = await ff.inShadow('bgbui-view', 'input[type="search"]');
  await find.sendKeys('gsa');
  const result = await ff.inShadow('bgbui-view', 'a[href$="/members/settings/gsa/1000001"]');
  assert.match(await result.getText(), /Called GSA on GameBanana/);
  await result.click();
  await ff.driver.wait(async () => (await ff.driver.getCurrentUrl()) === `${SITE}/members/settings/gsa/1000001`, 5000);
  assert.equal(await ff.visible('#MainContent form'), true);
  const back = await ff.inShadow('bgbui-side', '.back');
  assert.equal(await back.getText(), 'Back to Creating');
  await back.click();
  const heading = await ff.inShadow('bgbui-view', 'h2');
  assert.equal(await heading.getText(), 'Creating');
});

test('the login goes along with our requests, on both kinds of page', async () => {
  for (const [path, host] of [
    ['/apps/123', 'bgbui-bar'],
    ['/?bgbui=status', 'bgbui-view'],
  ]) {
    site.reset();
    await ff.open(path);
    await ff.inShadow(host, 'a');
    await ff.driver.wait(() => site.count('Member/UiConfig') > 0, 5000);
    const asked = site.hits.filter((hit) => hit.path.startsWith('Member/'));
    assert.deepEqual(asked.map((hit) => [hit.path, hit.loggedIn]), asked.map((hit) => [hit.path, true]));
  }
});

test('nothing in a narrow window falls off the screen', async () => {
  await ff.driver.manage().window().setRect({ width: 500, height: 800 });
  await ff.open('/?bgbui=settings/profile');
  await ff.inShadow('bgbui-view', '.rows a');
  const { page, inner } = await ff.driver.executeScript(() => ({ page: document.documentElement.scrollWidth, inner: innerWidth }));
  assert.ok(page <= inner, `${page} is wider than ${inner}`);
});

test('a game, from its categories to a sound', async () => {
  await ff.driver.manage().window().setRect({ width: 1440, height: 900 });
  await ff.open('/games/1');
  await ff.inShadow('bgbui-view', '.slide .win');
  await (await ff.inShadow('bgbui-view', '.kids a[href$="/mods/cats/10"]')).click();
  await ff.inShadow('bgbui-view', '.kids a[href$="/mods/cats/20"]');
  await ff.inShadow('bgbui-view', '.tiles .tile');
  assert.equal(await ff.driver.getCurrentUrl(), `${SITE}/mods/cats/10`);
  await (await ff.inShadow('bgbui-view', '.tabs a[href$="/sounds/games/1"]')).click();
  await (await ff.inShadow('bgbui-view', '.play')).click();
  await ff.inShadow('bgbui-view', '.playing input');
  await ff.driver.navigate().back();
  await ff.inShadow('bgbui-view', '.kids a[href$="/mods/cats/20"]');
});

test('a comment on a mod, written with shortcuts', async () => {
  site.reset();
  await ff.open('/mods/700');
  await (await ff.inShadow('bgbui-view', '[data-jump="comments"]')).click();
  await ff.inShadow('bgbui-view', '.thread .comment');
  await (await ff.inShadow('bgbui-view', '.add-comment')).click();
  await ff.inShadow('bgbui-view', '.sheet');
  // As someone at a keyboard does it. Typing at an element would move the cursor each time.
  const keys = () => ff.driver.actions();
  await keys().sendKeys('Nice ').keyDown(Key.CONTROL).sendKeys('b').keyUp(Key.CONTROL).sendKeys('work').perform();
  await (await ff.inShadow('bgbui-view', '.format-bar [aria-label="Spoiler"]')).click();
  await keys().sendKeys('!').perform();
  await (await ff.inShadow('bgbui-view', '.write .btn.main')).click();
  await ff.driver.wait(() => site.hits.some((hit) => hit.method === 'POST'), 5000);
  const sent = site.hits.filter((hit) => hit.method === 'POST');
  assert.deepEqual(sent.map((hit) => hit.path), ['Mod/700/Post/Add']);
  assert.equal(JSON.parse(sent[0].body)._sText, '<p>Nice <strong>work<span class="Spoiler">!</span></strong></p>');
});

test('an update that is kept after closing and leaving, then posted', async () => {
  site.reset();
  site.set('Mod/700/Config', { body: { _aAccess: { Update_Add: true } } });
  const press = (label) =>
    ff.driver.wait(
      () => ff.driver.executeScript((name) => {
        const all = [...(document.querySelector('bgbui-view')?.shadowRoot?.querySelectorAll('button') ?? [])];
        const found = all.find((one) => one.textContent.trim() === name);
        found?.click();
        return !!found;
      }, label),
      5000,
      `there is no button ${label}`,
    );
  const add = async () => {
    await press('Add update');
    return ff.inShadow('bgbui-view', 'dialog input[aria-label="Version"]');
  };
  const line = () => ff.inShadow('bgbui-view', 'dialog input[aria-label="What changed"]');
  const kept = async (field) => {
    await ff.driver.wait(async () => (await field.getAttribute('value')) === '1.3', 5000, 'the version was not kept');
    assert.equal(await (await line()).getAttribute('value'), 'A small size');
    await ff.inShadow('bgbui-view', 'dialog .upd-note');
  };
  const closed = () => ff.driver.wait(() => ff.driver.executeScript(() => !document.querySelector('bgbui-view').shadowRoot.querySelector('dialog')), 5000, 'the dialog is still open');

  await ff.open('/mods/updates/700');
  await (await add()).sendKeys('1.3');
  await press('Addition');
  await (await line()).sendKeys('A small size');
  await (await ff.inShadow('bgbui-view', 'dialog [aria-label="Close"]')).click();
  await closed();
  await kept(await add());
  await ff.open('/mods/updates/700');
  await kept(await add());

  // What was kept can also get more.
  await press('Bugfix');
  await (await ff.inShadow('bgbui-view', 'dialog li:nth-child(2) input[aria-label="What changed"]')).sendKeys('No more crash');

  const post = await ff.inShadow('bgbui-view', 'dialog .upd-send .btn.main');
  // It waits for the files and the latest update.
  await ff.driver.wait(() => post.isEnabled(), 5000);
  assert.equal(site.count('Mod/700/Update', 'POST'), 0);
  await post.click();
  await closed();
  const sent = site.hits.filter((hit) => hit.method !== 'GET');
  assert.deepEqual(sent.map((hit) => `${hit.method} ${hit.path}`), ['POST Mod/700/Update']);
  assert.deepEqual(JSON.parse(sent[0].body), { _sVersion: '1.3', _aChangeLog: [{ text: 'A small size', cat: 'Addition' }, { text: 'No more crash', cat: 'Bugfix' }], _aFileRowIds: [], _bIsSignificant: true });
});

test('the row of pictures of a mod, dragged with the mouse', async () => {
  site.reset();
  // Narrow enough for the row to be wider than its place.
  await ff.driver.manage().window().setRect({ width: 500, height: 800 });
  await ff.open('/mods/700');
  const strip = await ff.inShadow('bgbui-view', '.strip');
  const thumb = await ff.inShadow('bgbui-view', '.strip button:nth-child(2)');
  await ff.driver.executeScript((el) => {
    el.style.width = '200px';
    el.scrollIntoView({ block: 'center' });
  }, strip);
  const start = await ff.driver.executeScript((el) => el.scrollLeft, strip);
  await ff.driver.actions().move({ origin: thumb }).press().move({ origin: 'pointer', x: -40, duration: 100 }).move({ origin: 'pointer', x: -40, duration: 100 }).release().perform();
  const { moved, at } = await ff.driver.executeScript((el) => ({ moved: el.scrollLeft, at: el.closest('.shots').querySelector('.under-shot').textContent }), strip);
  assert.equal(moved, start + 80);
  assert.match(at, /1 of 4/);
  await ff.driver.manage().window().setRect({ width: 1440, height: 900 });
});

test("a member's own style, with its font", async () => {
  site.reset();
  const config = JSON.parse(readFileSync(new URL('../fixtures/api/Member/UiConfig.json', import.meta.url), 'utf8'));
  site.set('Member/UiConfig', { body: { ...config, _sUberstyleUrl: 'http://files.localhost:17200/style-2.css' } });
  site.set('/style-2.css', { body: '@font-face { font-family: Halo; src: url(http://cache1.localhost:17200/halo.woff2) } #Headline h1 { color: rgb(120, 230, 90); font-family: Halo } p { color: white }' });
  site.set('/halo.woff2', { body: readFileSync(new URL('../../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2', import.meta.url)) });
  await ff.open('/members/2');
  const name = await ff.inShadow('bgbui-view', 'h1');
  await ff.driver.wait(async () => (await name.getCssValue('color')) === 'rgb(120, 230, 90)', 5000);
  await ff.driver.wait(() => site.count('cache1.localhost/halo.woff2') > 0, 5000, 'the font was not asked for');
});

test('the style of a studio, and the simple colours of another', async () => {
  site.reset();
  const config = JSON.parse(readFileSync(new URL('../fixtures/api/Member/UiConfig.json', import.meta.url), 'utf8'));
  site.set('Member/UiConfig', (query) => ({ body: { ...config, _sUberstyleUrl: query.get('_sUrl') === '/studios/20' ? 'http://files.localhost:17200/style-20.css' : '' } }));
  site.set('/style-20.css', { body: '#Headline h1 { color: rgb(120, 230, 90) } p { color: white }' });
  site.set('/css/Profile.css', { body: 'h1 { color: var(--PageTitleColor, white) } body { background: var(--BodyBackground, #222) }' });
  site.set('Studio/20/ProfilePage', { body: fullGuild('Studio', 20) });
  site.set('Studio/21/ProfilePage', { body: fullGuild('Studio', 21, { _aEzUber: { PageTitleColor: '#ff7878', BodyBackground: '#000040' } }) });
  for (const [id, color] of [[20, 'rgb(120, 230, 90)'], [21, 'rgb(255, 120, 120)']]) {
    await ff.open(`/studios/${id}`);
    const name = await ff.inShadow('bgbui-view', 'h1');
    await ff.driver.wait(async () => (await name.getCssValue('color')) === color, 5000, `studio ${id} is not dressed`);
  }
});
