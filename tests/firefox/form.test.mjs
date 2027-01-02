import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { brokenForm, formWithoutFile, nameOf, textForm } from '../fixtures/forms.ts';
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

/** Lets the extension open the form for a mod on one of our own pages, and gives what it read. */
async function openForm() {
  await ff.open('/games');
  await ff.inShadow('bgbui-view', 'h1');
  await ff.driver.executeScript(() => document.dispatchEvent(new Event('bgbui:test-form-mods')));
  return JSON.parse(await ff.driver.wait(() => ff.driver.executeScript(() => document.documentElement.dataset.testForm ?? null), 5000, 'the form did not open'));
}

test('the hidden copy of the form is the same as in Chromium, and only its own scripts run', async () => {
  const copy = await openForm();
  assert.equal(copy.error, undefined);
  assert.equal(copy.parts.length, 39);
  assert.equal(copy.sends.flatMap((one) => one.entries).length, 62);
  assert.equal(copy.pictures.bytes, 6_100_000);
  await new Promise((done) => setTimeout(done, 500));
  const paths = site.hits.map((hit) => hit.path);
  assert.ok(paths.includes('webfiles.localhost/js/Generic.js'));
  assert.deepEqual(paths.filter((path) => /statistics|advertisements|StrangeBerry|Main\.css|logo/.test(path)), []);
  assert.equal(await ff.count('iframe'), 0);
});

test('a form is not trusted when a script did not load or stops halfway', async () => {
  site.set('/mods/add', { body: formWithoutFile() });
  assert.deepEqual(await openForm(), { error: 'failed' });
  site.set('/mods/add', { body: brokenForm() });
  assert.deepEqual(await openForm(), { error: 'failed' });
});

test('a text keeps the empty line it starts with', async () => {
  site.set('/mods/add', { body: textForm() });
  const copy = await openForm();
  assert.deepEqual(copy.parts.find((one) => one.id === 'Article').sends, [[nameOf('Article'), '\nAfter an empty line']]);
});
