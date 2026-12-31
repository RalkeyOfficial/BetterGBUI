import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

test('a game you follow stands among your games in another tab', async () => {
  const config = JSON.parse(readFileSync(new URL('../fixtures/api/Member/UiConfig.json', import.meta.url), 'utf8'));
  await ff.open('/games');
  await ff.inShadow('bgbui-bar', '[aria-label^="Your account"]');
  const first = await ff.driver.getWindowHandle();
  await ff.driver.switchTo().newWindow('tab');
  await ff.open('/games/1');
  const asked = site.count('Member/UiConfig');
  const button = await ff.inShadow('bgbui-view', '.game-head .btn[aria-pressed="false"]');
  site.set('Member/UiConfig', { body: { ...config, _aSubscribedGames: [{ ...config._aSubscribedGames[0], _idRow: 1, _sName: 'Zebra Racing' }] } });
  await button.click();
  await ff.inShadow('bgbui-view', '.game-head .btn[aria-pressed="true"]');
  await ff.driver.switchTo().window(first);
  await ff.driver.wait(() => ff.driver.executeScript(() => document.querySelector('bgbui-bar').shadowRoot.textContent.includes('Zebra') || [...document.querySelector('bgbui-bar').shadowRoot.querySelectorAll('[aria-label], [title]')].some((e) => /Zebra/.test(e.ariaLabel + e.title))), 5000, 'the other tab did not follow');
  assert.ok(site.count('Member/UiConfig') > asked);
});
