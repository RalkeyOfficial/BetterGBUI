import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { LEAST } from '../fixtures/filled.ts';
import { modForm, nameOf } from '../fixtures/forms.ts';
import { halves, heavy, look, moving, MOVING_WEBP, png, WEBP } from '../fixtures/pictures.ts';
import { ME } from '../fixtures/posts.ts';
import { startServer } from '../fixtures/server.ts';
import { choose, forget } from './files.mjs';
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
afterEach(async () => {
  await ff.open('/apps/123');
  await forget(ff.driver);
});

const inForm = (selector) => ff.inShadow('bgbui-view', selector);
const toStep = async (number) => (await inForm(`.add-steps li:nth-child(${number}) button`)).click();
const ROWS = '.add-pic, .add-files > li';
/** Of every picture or file on screen its name, and what was changed or why it was not uploaded. Waits until this many are there and nothing is on its way. */
const settled = (count) =>
  ff.driver.wait(
    () => ff.driver.executeScript((rows, count) => {
      const view = document.querySelector('bgbui-view').shadowRoot;
      const all = [...view.querySelectorAll(rows)];
      if (all.length !== count || view.querySelector('[role=progressbar]')) return null;
      return all.map((one) => [one.getAttribute('aria-label'), one.querySelector('[role=alert], .add-pic-note')?.textContent.trim() ?? '']);
    }, ROWS, count).catch(() => null),
    15_000,
    'the uploads did not end',
  );
const upload = async (files) => choose(await inForm('.add-drop input'), files, () => settled(Object.keys(files).length));

test('a webp and a png that is too large become pictures GameBanana takes', async () => {
  await ff.open('/mods/add?gameid=3#pictures');
  assert.deepEqual(await upload({ 'a.webp': WEBP, 'b.png': halves(3840, 2160) }), [
    ['a.webp', 'Converted from WebP to PNG'],
    ['b.png', 'Made smaller, from 3840 x 2160 to 2560 x 1440'],
  ]);
  const seen = [];
  for (const name of ['a.png', 'b.png']) seen.push(await ff.driver.executeScript(look, site.arrived.find((one) => one.name === name).bytes.toString('base64')));
  assert.deepEqual(seen, [
    { size: [640, 360], left: [255, 0, 0, 255], right: [0, 0, 0, 0] },
    { size: [2560, 1440], left: [255, 0, 0, 255], right: [0, 0, 255, 255] },
  ]);
});

test('pictures that move and see-through parts are noticed', async () => {
  site.set('/mods/add', { body: modForm(3).replace('per image: 6.1 MB', 'per image: 200 kB') });
  await ff.open('/mods/add?gameid=3#pictures');
  const ends = await upload({ 'a.webp': MOVING_WEBP, 'b.png': moving(halves(3000, 1000)), 'c.png': heavy(800, 600) });
  assert.deepEqual(ends.map(([, text]) => text), [
    'a.webp: GameBanana does not take a WebP, and this one would stop moving when converted. Use a GIF of at most 2560 x 2048 px and 200 KB.',
    'b.png: This PNG is too large, and would stop moving when made smaller. At most 2560 x 2048 px and 200 KB.',
    'Converted from PNG to JPG. Made lighter, to stay below 200 KB. What was see-through is white now',
  ]);
});

test('pictures and files keep their order, names and captions over a reload, and are posted like that', async () => {
  const shot = (at) => png(400, 100, () => [at * 20, 40, 90, 255]);
  const files = { 'extra 1.5.zip': randomBytes(50), '試作 "v2".zip': randomBytes(3_000_000) };
  // Everything else is filled in.
  await ff.open('/apps/123');
  const post = { model: 'Mod', game: { id: 3, name: 'Celeste', icon: '' }, step: 0, values: { ...LEAST, pictures: [], files: [] }, skipped: [], missing: [] };
  await ff.driver.executeAsyncScript((post, me, done) => {
    const asked = indexedDB.open('bgbui', 1);
    asked.onupgradeneeded = () => asked.result.createObjectStore('drafts');
    asked.onsuccess = () => {
      const work = asked.result.transaction('drafts', 'readwrite');
      work.objectStore('drafts').put({ at: Math.floor(Date.now() / 1000), sent: false, value: post }, [me, 'New/aaaaaaaa']);
      work.oncomplete = () => (asked.result.close(), done());
    };
  }, post, ME);

  await ff.open('/mods/add?gameid=3&draft=aaaaaaaa#pictures');
  const names = (ends) => ends.map(([name]) => name);
  assert.deepEqual(names(await upload({ '10.png': shot(10), '1.png': shot(1), '試作 "v2".png': shot(3), '2.png': shot(2) })), ['1.png', '2.png', '10.png', '試作 "v2".png']);
  await (await inForm('.add-pic:nth-child(4) input[type=text]')).sendKeys('The "best" 試作');
  for (const at of [4, 3]) await (await inForm(`.add-pic:nth-child(${at}) [aria-label*=earlier]`)).click();
  const pictures = ['1.png', '試作 "v2".png', '2.png', '10.png'];
  assert.deepEqual(names(await settled(4)), pictures);
  await toStep(1);
  assert.deepEqual(names(await upload(files)), ['extra 1.5.zip', '試作 "v2".zip']);
  await (await inForm('.add-files li:nth-child(2) [aria-label*=" up"]')).click();
  await ff.driver.wait(async () => (await (await inForm('.add-kept')).getText()).includes('Kept'), 5000, 'it was not kept');
  // What was typed last is kept a moment later.
  await ff.driver.sleep(1000);

  await ff.open('/games');
  site.arrived.length = 0;
  await ff.open('/mods/add?gameid=3&draft=aaaaaaaa#pictures');
  assert.deepEqual(await settled(4), pictures.map((name) => [name, '']));
  assert.equal(await (await inForm('.add-pic:nth-child(2) input[type=text]')).getAttribute('value'), 'The "best" 試作');
  await toStep(1);
  assert.deepEqual(names(await settled(2)), ['試作 "v2".zip', 'extra 1.5.zip']);

  await ff.driver.executeScript(() => document.dispatchEvent(new Event('bgbui:test-post')));
  const sent = await ff.driver.wait(() => ff.driver.executeScript(() => document.documentElement.dataset.testSent ?? null), 10_000, 'nothing was posted');
  assert.equal(JSON.parse(sent).is, 'posted');
  const entries = new Map(site.posted[0].entries);
  const valuesOf = (list, name) => list.flat().filter((one) => one.name === name).map((one) => one.value);
  const nameFor = (given) => site.arrived.find((one) => one.given.includes(given))?.name;
  const shots = JSON.parse(entries.get(nameOf('Screenshots')));
  assert.deepEqual(valuesOf(shots, '_sTicketId').map(nameFor), pictures);
  assert.deepEqual(valuesOf(shots, '_sCaption'), ['', 'The "best" 試作', '', '']);
  const posted = JSON.parse(entries.get(nameOf('Files')));
  assert.deepEqual(valuesOf(posted, '_sUploadReceiptId').map(nameFor), ['試作 "v2".zip', 'extra 1.5.zip']);
  for (const [name, bytes] of Object.entries(files)) assert.ok(site.arrived.find((one) => one.name === name).bytes.equals(bytes), `${name} is not the same`);
});
