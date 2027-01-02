import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { Key } from 'selenium-webdriver';
import { brokenForm, modForm } from '../fixtures/forms.ts';
import { startServer } from '../fixtures/server.ts';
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

beforeEach(() => site.reset());

const FORM = '/mods/add?gameid=3';
const inForm = (selector) => ff.inShadow('bgbui-view', selector);
const waitFor = (act, what, ...given) => ff.driver.wait(() => ff.driver.executeScript(act, ...given).catch(() => null), 5000, what);
const textOf = (selector, text) => waitFor((s, t) => document.querySelector('bgbui-view').shadowRoot.querySelector(s)?.textContent.includes(t), `${selector} never said ${text}`, selector, text);
/** The list only comes with GameBanana's form. */
const jam = () => waitFor(() => [...document.querySelector('bgbui-view').shadowRoot.querySelectorAll('.upd-fold b')].some((one) => one.textContent === 'Jam'), 'the lists of the form did not come');

test('the form of GameBanana opens behind the page, and only its own scripts run', async () => {
  // From a page of ours, so the browser itself never opens GameBanana's page.
  await ff.open('/add?gameid=3');
  await (await inForm('.add-kinds a')).click();
  await (await inForm('.add-steps li:nth-child(7) button')).click();
  await jam();
  await new Promise((done) => setTimeout(done, 500));
  const paths = site.hits.map((hit) => hit.path);
  assert.ok(paths.includes('webfiles.localhost/js/Generic.js'));
  assert.deepEqual(paths.filter((path) => /statistics|advertisements|StrangeBerry|Main\.css|logo/.test(path)), []);
  assert.equal(await ff.count('iframe'), 0);
});

test('a form of which a script stops halfway is not trusted, and can be tried again', async () => {
  site.set('/mods/add', { body: brokenForm() });
  await ff.open('/games');
  await ff.open(`${FORM}#settings`);
  await textOf('.upd-note', "GameBanana's form could not be loaded.");
  site.set('/mods/add', { body: modForm(3) });
  await (await inForm('.upd-note button')).click();
  await jam();
});

test('leaving asks first when Firefox keeps nothing', async () => {
  await ff.open('/add?gameid=3');
  await (await inForm('.add-kinds a')).click();
  await inForm('[aria-label="Version"]');
  await ff.driver.executeAsyncScript((done) => {
    const asked = indexedDB.open('bgbui', 99);
    asked.onsuccess = () => (asked.result.close(), done());
  });
  await (await inForm('[aria-label="Version"]')).sendKeys('1.0');
  await textOf('.add-unkept', 'This browser keeps nothing for GameBanana');
  const leave = async () => (await inForm('.add-for a')).click();
  await leave();
  await textOf('.add-leave', 'Stay here');
  await (await inForm('.add-leave .main')).click();
  await waitFor(() => !document.querySelector('bgbui-view').shadowRoot.querySelector('.add-leave'), 'the question did not close');
  assert.equal(await (await inForm('[aria-label="Version"]')).getAttribute('value'), '1.0');
  // Back asks the same.
  await ff.driver.executeScript(() => history.back());
  await (await inForm('.add-leave .main')).click();
  assert.match(await ff.driver.getCurrentUrl(), /\/mods\/add/);
  assert.equal(await (await inForm('[aria-label="Version"]')).getAttribute('value'), '1.0');
  await leave();
  await (await inForm('.add-leave .btn:not(.main)')).click();
  await inForm('.add-kinds, .add-games');
  await ff.driver.executeAsyncScript((done) => {
    const asked = indexedDB.deleteDatabase('bgbui');
    asked.onsuccess = asked.onerror = asked.onblocked = () => done();
  });
});

test('what is filled in comes back, and only one tab can have it', async () => {
  await ff.open(FORM);
  await (await inForm('[aria-label="Version"]')).sendKeys('1.0');
  await textOf('.add-kept', 'Kept on this computer');
  await (await inForm('.add-steps li:nth-child(4) button')).click();
  await (await inForm('[aria-label="Body"][contenteditable]')).sendKeys('Made for work');
  await (await inForm('.add-big')).sendKeys('Ellen', Key.TAB);
  const address = await ff.driver.getCurrentUrl();
  assert.match(address, /\/mods\/add\?gameid=3&draft=[a-z\d]{8}#text$/);

  // Away and back, because Firefox only moves to the end of an address it has open.
  await ff.open('/games');
  const path = address.slice(new URL(address).origin.length);
  await ff.open(path);
  assert.equal(await (await inForm('.add-big')).getAttribute('value'), 'Ellen');
  assert.equal(await (await inForm('[aria-label="Body"][contenteditable]')).getText(), 'Made for work');

  const first = await ff.driver.getWindowHandle();
  await ff.driver.switchTo().newWindow('tab');
  await ff.open(path);
  await textOf('.upd-note', 'This post is open in another tab.');
  const second = await ff.driver.getWindowHandle();
  await ff.driver.switchTo().window(first);
  await ff.driver.close();
  await ff.driver.switchTo().window(second);
  await (await inForm('.upd-note button')).click();
  assert.equal(await (await inForm('.add-big')).getAttribute('value'), 'Ellen');
});
