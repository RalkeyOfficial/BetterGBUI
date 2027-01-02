import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { ME } from '../fixtures/posts.ts';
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

const DRAFT = 'k3f9x2ab';
const post = { model: 'Mod', game: { id: 3, name: 'Celeste', icon: '' }, step: 2, values: { title: 'Ellen in her work clothes' }, skipped: [], missing: [] };

/** Lets the extension do something with the unfinished post, and gives the outcome. */
async function act(what, more = {}) {
  await ff.driver.executeScript((asked) => {
    delete document.documentElement.dataset.testKept;
    document.documentElement.dataset.testKeep = asked;
    document.dispatchEvent(new Event('bgbui:test-keep'));
  }, JSON.stringify({ act: what, account: ME, draft: DRAFT, ...more }));
  return JSON.parse(await ff.driver.wait(() => ff.driver.executeScript(() => document.documentElement.dataset.testKept ?? null), 5000, `${what} gave nothing`));
}
async function open(path) {
  await ff.open(path);
  await ff.inShadow('bgbui-view', 'h1');
}
const inList = (selector) => ff.inShadow('bgbui-view', `.add-drafts ${selector}`);

test('an unfinished post and its file stay, and only one tab can have it', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'bettergbui-'));
  const path = join(folder, '試作 "v2".zip');
  const bytes = randomBytes(5000);
  writeFileSync(path, bytes);
  try {
    await open('/games');
    const field = await ff.driver.executeScript(() => {
      const input = Object.assign(document.createElement('input'), { type: 'file', id: 'test-upload' });
      document.body.append(input);
      return input;
    });
    await field.sendKeys(path);
    assert.equal(await act('post', { post }), true);
    assert.equal(await act('file'), true);
  } finally {
    unlinkSync(path);
    rmdirSync(folder);
  }

  await open('/games');
  const [file, ...others] = await act('read');
  assert.deepEqual([file.id, file.name, others.length], ['f1', '試作 "v2".zip', 0]);
  assert.ok(Buffer.from(file.bytes).equals(bytes), 'the bytes are not the same');

  const first = await ff.driver.getWindowHandle();
  assert.equal(await act('claim'), true);
  await ff.driver.switchTo().newWindow('tab');
  await open('/games');
  assert.equal(await act('claim'), false);

  await open('/add');
  assert.equal(await (await inList('b')).getText(), 'Ellen in her work clothes');
  const remove = async () => {
    const button = await inList('.add-remove');
    await button.click();
    // Another click at once would count as the second half of a double click.
    await ff.driver.sleep(600);
    await button.click();
  };
  await remove();
  assert.equal(await (await inList('[role="alert"]')).getText(), 'This is open in another tab. Close it there first.');

  const second = await ff.driver.getWindowHandle();
  await ff.driver.switchTo().window(first);
  await act('free');
  await ff.driver.switchTo().window(second);
  await remove();
  await ff.driver.wait(() => ff.driver.executeScript(() => !document.querySelector('bgbui-view').shadowRoot.querySelector('.add-drafts')), 5000, 'it was not removed');
  assert.deepEqual(await act('read'), []);
});
