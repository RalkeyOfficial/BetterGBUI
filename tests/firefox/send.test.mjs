import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { FULL_FORM, FULL_SENT, LEAST, LEAST_SENT, UPLOADS } from '../fixtures/filled.ts';
import { ME } from '../fixtures/posts.ts';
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

beforeEach(() => site.reset());

/** Lets the extension send these values on one of our own pages, and gives what came of it. */
async function send(values, meanwhile = async () => {}) {
  await ff.open('/games');
  await ff.inShadow('bgbui-view', 'h1');
  await ff.driver.executeScript((given) => {
    document.documentElement.dataset.testSend = given;
    document.dispatchEvent(new Event('bgbui:test-send'));
  }, JSON.stringify({ account: ME, values, uploads: UPLOADS }));
  await meanwhile();
  const sent = await ff.driver.wait(() => ff.driver.executeScript(() => document.documentElement.dataset.testSent ?? null), 10_000, 'nothing came of it');
  await new Promise((done) => setTimeout(done, 500));
  return JSON.parse(sent);
}

test('a whole form arrives once, with every entry as GameBanana expects it', async () => {
  assert.deepEqual(await send(FULL_FORM), { is: 'posted', id: 900001 });
  assert.deepEqual(site.posted[0].entries.slice(0, -1), FULL_SENT);
  assert.deepEqual([site.count('/mods/add', 'POST'), site.posted.length, site.count('/mods/900001'), site.count('/mods/900001', 'POST')], [1, 1, 1, 0]);
  const { loggedIn, headers } = site.hits.find((hit) => hit.method === 'POST');
  assert.deepEqual([loggedIn, headers.origin, headers.referer, headers['content-type']], [true, SITE, `${SITE}/games`, 'application/x-www-form-urlencoded']);
});

test('what was not filled in goes as the form has it', async () => {
  assert.deepEqual(await send(LEAST), { is: 'posted', id: 900001 });
  assert.deepEqual(site.posted[0].entries.slice(0, -1), LEAST_SENT);
});

test('what GameBanana refuses says why at its part', async () => {
  assert.deepEqual(await send({ ...LEAST, title: '' }), { is: 'refused', parts: { Name: 'Field was blank' }, rest: [] });
  assert.deepEqual([site.count('/mods/add', 'POST'), site.posted.length], [1, 0]);
});

test('stopping it after the request began ends it at once, and is unclear', async () => {
  site.set('/mods/add', (_, method) => (method === 'POST' ? { delayMs: 30_000, body: '' } : undefined));
  const sent = await send(LEAST, async () => {
    await ff.driver.wait(() => site.count('/mods/add', 'POST') === 1, 5000, 'nothing was sent');
    await ff.driver.executeScript(() => document.dispatchEvent(new Event('bgbui:test-stop')));
  });
  assert.deepEqual(sent, { is: 'unclear', said: '' });
  assert.equal(site.count('/mods/add', 'POST'), 1);
});

test('a connection that keeps breaking is unclear, and there is one post at most', async () => {
  site.set('/mods/add', (_, method) => (method === 'POST' ? { drop: true } : undefined));
  assert.deepEqual(await send(LEAST), { is: 'unclear', said: '' });
  assert.equal(site.posted.length, 1);
});

test('a post is never called refused when only its answer got lost and the browser sent it again', async () => {
  let times = 0;
  site.set('/mods/add', (_, method) => (method === 'POST' && ++times === 1 ? { drop: true } : undefined));
  assert.deepEqual(await send(LEAST), { is: 'unclear', said: 'Woops - something went wrong. Please check the form' });
  // The second one is from the browser itself.
  assert.deepEqual([site.count('/mods/add', 'POST'), site.posted.length], [2, 1]);
});
