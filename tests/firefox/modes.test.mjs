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

test('our view replaces the page', async () => {
  await ff.openReplaced('/?bgbui=settings');
  const heading = await ff.inShadow('bgbui-view', 'h1');
  assert.equal(await heading.getText(), 'Settings');
  assert.equal(await ff.count('#PrimaryNav, #MainContent'), 0);
  assert.equal(await ff.driver.executeScript(() => document.documentElement.dataset.late ?? null), null);
});

test('other pages keep running without their bars', async () => {
  await ff.open('/mods/123');
  assert.equal(await ff.visible('#MainContent h1'), true);
  assert.equal(await ff.driver.executeScript(() => document.documentElement.dataset.late), '1');
  assert.equal(await ff.visible('#PrimaryNav'), false);
  assert.equal(await ff.visible('#SecondaryNav'), false);
});

test('original mode leaves the page alone and can be left', async () => {
  await ff.driver.executeScript(() => sessionStorage.setItem('bgbui:original', '1'));
  await ff.open('/mods/123');
  assert.equal(await ff.visible('#PrimaryNav'), true);
  await (await ff.inShadow('bgbui-original', 'button')).click();
  await ff.driver.wait(async () => !(await ff.visible('#PrimaryNav').catch(() => true)), 5000);
});
