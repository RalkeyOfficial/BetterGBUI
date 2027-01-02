import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Key } from 'selenium-webdriver';
import { LEAST } from '../fixtures/filled.ts';
import { nameOf } from '../fixtures/forms.ts';
import { startServer } from '../fixtures/server.ts';
import { begin, forget } from './files.mjs';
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

const inForm = (selector) => ff.inShadow('bgbui-view', selector);
const until = (act, what, ...given) => ff.driver.wait(() => ff.driver.executeScript(act, ...given).catch(() => null), 5000, what);
/** A button with this text, or this name for who cannot see it. */
const button = (within, name) =>
  until((w, n) => [...document.querySelector('bgbui-view').shadowRoot.querySelectorAll(`${w} button`)].find((one) => (one.ariaLabel ?? one.textContent).trim().startsWith(n)) ?? null, `${name} did not appear`, within, name);

test('a requirement, a category and a tag arrive as they were filled in', async () => {
  site.set('/responders/sar', { body: JSON.stringify({ All: { 'Software Used': ['Blender', 'GIMP'] } }) });
  await begin(ff, { ...LEAST, needs: '' });
  await ff.open('/mods/add?gameid=3&draft=aaaaaaaa#installing');
  await (await inForm('.upd-cards input[value="yes"]')).sendKeys(Key.SPACE);
  await (await button('.add-picks', 'Mod or program')).click();
  await (await inForm('.add-needs [aria-label="Name"]')).sendKeys('Loader');
  await (await inForm('.add-needs [aria-label="Link"]')).sendKeys('loader.example/get', Key.TAB);
  await (await inForm('.add-needs input[value="Recommended"]')).sendKeys(Key.SPACE);

  await (await inForm('.add-steps li:nth-child(4) button')).click();
  await (await button('.add-tile', 'Look inside')).click();
  await inForm('.add-look');
  await (await inForm('.add-tile button')).click();
  await until(() => document.querySelector('bgbui-view').shadowRoot.querySelector('.add-path [aria-current]')?.textContent === 'Sonic', 'the category inside another was not chosen');

  await (await button('.upd-fold', 'Tags')).click();
  const own = await inForm('[aria-label="Your own tag"]');
  await own.sendKeys('Software Used: My Own Little Program');
  // One that is clicked while another was not added yet.
  await (await button('.upd-chips', 'Blender')).click();
  await button('.add-chosen-tags', 'Remove Software Used: Blender');
  await ff.driver.executeScript(() => document.dispatchEvent(new Event('bgbui:test-post')));
  assert.deepEqual(JSON.parse(await until(() => document.documentElement.dataset.testSent ?? null, 'nothing came of it')), { is: 'posted', id: 900001 });

  const { entries } = site.posted[0];
  const of = (id) => entries.flatMap(([name, value]) => (name.startsWith(nameOf(id)) ? [[name.slice(nameOf(id).length), value]] : []));
  assert.deepEqual(of('Requirements'), [['[_aDescriptions][]', 'Loader'], ['[_aUrls][]', 'https://loader.example/get'], ['[_aActions][]', '2'], ['[_aActionRecommendations][]', '1']]);
  assert.deepEqual(of('Tags'), [['[]', 'Software Used: My Own Little Program'], ['[]', 'Software Used: Blender']]);
  assert.deepEqual(of('Category'), [['', '3'], ['_chld', '20']]);
  await forget(ff.driver);
});
