import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { modForm } from '../fixtures/forms.ts';
import { halves, heavy, look, moving, MOVING_WEBP, WEBP } from '../fixtures/pictures.ts';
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

/** Lets the extension upload these, as chosen in a field of one of our own pages, and gives what came of each. */
async function upload(files) {
  const folder = mkdtempSync(join(tmpdir(), 'bettergbui-'));
  await ff.open('/games');
  await ff.inShadow('bgbui-view', 'h1');
  const field = await ff.driver.executeScript(() => {
    const input = Object.assign(document.createElement('input'), { type: 'file', id: 'test-upload', multiple: true });
    document.body.append(input);
    return input;
  });
  const made = Object.keys(files).map((name) => join(folder, name));
  try {
    for (const [i, bytes] of Object.values(files).entries()) {
      writeFileSync(made[i], bytes);
      await field.sendKeys(made[i]);
    }
    await ff.driver.executeScript(() => document.dispatchEvent(new Event('bgbui:test-upload')));
    return JSON.parse(await ff.driver.wait(() => ff.driver.executeScript(() => document.documentElement.dataset.testUpload ?? null), 10_000, 'nothing was uploaded'));
  } finally {
    made.forEach((file) => unlinkSync(file));
    rmdirSync(folder);
  }
}

test('a picture and a file in pieces arrive whole, with the name of the user', async () => {
  const files = { 'my "best" 試作.png': halves(800, 450), '試作 "v2".zip': randomBytes(3_000_000) };
  const ends = await upload(files);
  assert.deepEqual(ends.map((one) => one.error), [undefined, undefined]);
  assert.deepEqual(Object.keys(files).map((name) => site.arrived.find((one) => one.name === name)?.bytes.equals(files[name])), [true, true]);
  assert.deepEqual(ends.map((one) => one.given), Object.keys(files).map((name) => site.arrived.find((one) => one.name === name).given));
  assert.equal(site.count('/responders/jfuare', 'POST'), 3);
});

test('a webp and a png that is too large become pictures GameBanana takes', async () => {
  const ends = await upload({ 'a.webp': WEBP, 'b.png': halves(3840, 2160) });
  assert.deepEqual(ends.map((one) => one.note), ['Converted from WebP to PNG', 'Made smaller, from 3840 x 2160 to 2560 x 1440']);
  const seen = [];
  for (const name of ['a.png', 'b.png']) seen.push(await ff.driver.executeScript(look, site.arrived.find((one) => one.name === name).bytes.toString('base64')));
  assert.deepEqual(seen, [
    { size: [640, 360], left: [255, 0, 0, 255], right: [0, 0, 0, 0] },
    { size: [2560, 1440], left: [255, 0, 0, 255], right: [0, 0, 255, 255] },
  ]);
});

test('pictures that move and see-through parts are noticed', async () => {
  site.set('/mods/add', { body: modForm(19567).replace('per image: 6.1 MB', 'per image: 200 kB') });
  const ends = await upload({ 'a.webp': MOVING_WEBP, 'b.png': moving(halves(3000, 1000)), 'c.png': heavy(800, 600) });
  assert.deepEqual(ends.map((one) => one.error ?? one.note), [
    'GameBanana does not take a WebP, and this one would stop moving when converted. Use a GIF of at most 2560 x 2048 px and 200 KB.',
    'This PNG is too large, and would stop moving when made smaller. At most 2560 x 2048 px and 200 KB.',
    'Converted from PNG to JPG. Made lighter, to stay below 200 KB. What was see-through is white now',
  ]);
});
