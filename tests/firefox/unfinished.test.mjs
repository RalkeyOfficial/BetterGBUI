import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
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

const inForm = (selector) => ff.inShadow('bgbui-view', selector);
const inList = (selector) => inForm(`.add-drafts ${selector}`);
const kept = () =>
  ff.driver.executeAsyncScript((done) => {
    const asked = indexedDB.open('bgbui', 1);
    asked.onsuccess = () => {
      const all = asked.result.transaction('drafts').objectStore('drafts').getAllKeys();
      all.onsuccess = () => (asked.result.close(), done(all.result.length));
    };
  });

test('an unfinished post with a file is not removed while another tab has it, and then goes whole', async () => {
  await ff.open('/mods/add?gameid=3#files');
  await choose(await inForm('.add-drop input'), { '試作 "v2".zip': Buffer.from('mod') }, () => ff.driver.wait(async () => (await kept()) === 2, 5000, 'the post and its file were not kept'));
  const first = await ff.driver.getWindowHandle();

  await ff.driver.switchTo().newWindow('tab');
  await ff.open('/add');
  const remove = async () => {
    const button = await inList('.add-remove');
    await button.click();
    // Another click at once would count as the second half of a double click.
    await ff.driver.sleep(600);
    await button.click();
  };
  await remove();
  assert.equal(await (await inList('[role="alert"]')).getText(), 'This is open in another tab. Close it there first.');
  assert.equal(await kept(), 2);

  const second = await ff.driver.getWindowHandle();
  await ff.driver.switchTo().window(first);
  await ff.driver.close();
  await ff.driver.switchTo().window(second);
  await remove();
  await ff.driver.wait(() => ff.driver.executeScript(() => !document.querySelector('bgbui-view').shadowRoot.querySelector('.add-drafts')), 5000, 'it was not removed');
  assert.equal(await kept(), 0);
  await forget(ff.driver);
});
