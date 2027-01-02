import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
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

test('the hidden copy of the form is the same as in Chromium, and only its own scripts run', async () => {
  await ff.open('/games');
  await ff.inShadow('bgbui-view', 'h1');
  await ff.driver.executeScript(() => document.dispatchEvent(new Event('bgbui:test-form-mods')));
  const answer = await ff.driver.wait(() => ff.driver.executeScript(() => document.documentElement.dataset.testForm ?? null), 5000, 'the form did not open');
  const copy = JSON.parse(answer);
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
