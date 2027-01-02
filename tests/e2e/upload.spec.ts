import { randomBytes } from 'node:crypto';
import type { Page } from '@playwright/test';
import { modForm } from '../fixtures/forms.ts';
import { halves, heavy, look, moving, MOVING_WEBP, WEBP } from '../fixtures/pictures.ts';
import { expect, test } from './extension';

type Chosen = { name: string; mimeType: string; buffer: Buffer };

/** Chooses these in the form, and gives what stands with each once all is done: what was changed, or why it was not uploaded. */
async function upload(page: Page, step: 'pictures' | 'files', chosen: Chosen[]): Promise<string[]> {
  await page.goto(`/mods/add?gameid=3#${step}`, { waitUntil: 'commit' });
  const view = page.locator('bgbui-view');
  await view.locator('.add-drop input').setInputFiles(chosen);
  const all = view.locator('.add-pic, .add-files > li');
  await expect(all).toHaveCount(chosen.length);
  await expect(view.getByRole('progressbar')).toHaveCount(0, { timeout: 15_000 });
  return all.evaluateAll((all) => all.map((one) => one.querySelector('[role=alert], .add-pic-note')?.textContent?.trim() ?? ''));
}
const picture = (name: string, type: string, buffer: Buffer): Chosen => ({ name, mimeType: `image/${type}`, buffer });

// This stays for the next test, unlike what a tab keeps.
test.afterEach(async ({ page }) => {
  await page.goto('/apps/123');
  await page.evaluate(() => new Promise<void>((done) => {
    const asked = indexedDB.deleteDatabase('bgbui');
    asked.onsuccess = asked.onerror = asked.onblocked = () => done();
  }));
});

test('a picture and a file in pieces arrive whole, with the name of the user', async ({ page, server }) => {
  const shot = halves(800, 450);
  const mod = randomBytes(3_000_000);
  expect(await upload(page, 'pictures', [picture('my "best" 試作.png', 'png', shot)])).toEqual(['']);
  expect(await upload(page, 'files', [{ name: '試作 "v2".zip', mimeType: 'application/zip', buffer: mod }])).toEqual(['']);
  expect(server.arrived.map(({ kind, name }) => [kind, name])).toEqual([['picture', 'my "best" 試作.png'], ['file', '試作 "v2".zip']]);
  expect(server.arrived.map(({ bytes }, i) => bytes.equals([shot, mod][i]!))).toEqual([true, true]);
  expect([server.count('/responders/jfu', 'POST'), server.count('/responders/jfuare', 'POST')]).toEqual([1, 3]);
  expect(server.hits.filter((hit) => hit.path.startsWith('/responders')).every((hit) => hit.loggedIn)).toBe(true);
});

test('a webp and a png that is too large become pictures GameBanana takes', async ({ page, server }) => {
  const ends = await upload(page, 'pictures', [picture('a.webp', 'webp', WEBP), picture('b.png', 'png', halves(3840, 2160))]);
  expect(ends).toEqual(['Converted from WebP to PNG', 'Made smaller, from 3840 x 2160 to 2560 x 1440']);
  const arrived = ['a.png', 'b.png'].map((name) => server.arrived.find((one) => one.name === name)!.bytes);
  expect(arrived.map((bytes) => bytes.toString('latin1', 1, 4))).toEqual(['PNG', 'PNG']);
  expect(await page.evaluate(look, arrived[0]!.toString('base64'))).toEqual({ size: [640, 360], left: [255, 0, 0, 255], right: [0, 0, 0, 0] });
  expect(await page.evaluate(look, arrived[1]!.toString('base64'))).toEqual({ size: [2560, 1440], left: [255, 0, 0, 255], right: [0, 0, 255, 255] });
});

test('a picture that is too heavy becomes a jpg below the limit, with white for what was see-through', async ({ page, server }) => {
  server.set('/mods/add', { body: modForm(3).replace('per image: 6.1 MB', 'per image: 200 kB') });
  const [end] = await upload(page, 'pictures', [picture('noise.png', 'png', heavy(800, 600))]);
  expect(end).toBe('Converted from PNG to JPG. Made lighter, to stay below 200 KB. What was see-through is white now');
  const [{ name, bytes }] = server.arrived as [(typeof server.arrived)[0]];
  expect(name).toBe('noise.jpg');
  expect(bytes.subarray(0, 2).toString('hex')).toBe('ffd8');
  expect(bytes.length).toBeLessThanOrEqual(200_000);
  const { size, left } = await page.evaluate(look, bytes.toString('base64'));
  expect([size, left]).toEqual([[800, 600], [255, 255, 255, 255]]);
});

test('a picture that moves is kept when it fits, and refused when it would stop', async ({ page, server }) => {
  const fits = moving(halves(400, 100));
  const ends = await upload(page, 'pictures', [picture('a.webp', 'webp', MOVING_WEBP), picture('b.png', 'png', moving(halves(3000, 1000))), picture('c.png', 'png', fits)]);
  expect(ends).toEqual([
    'a.webp: GameBanana does not take a WebP, and this one would stop moving when converted. Use a GIF of at most 2560 x 2048 px and 6.1 MB.',
    'b.png: This PNG is too large, and would stop moving when made smaller. At most 2560 x 2048 px and 6.1 MB.',
    '',
  ]);
  expect(server.arrived.map((one) => one.bytes.equals(fits))).toEqual([true]);
});
