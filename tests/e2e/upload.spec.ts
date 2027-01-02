import { randomBytes } from 'node:crypto';
import type { Page } from '@playwright/test';
import { modForm } from '../fixtures/forms.ts';
import { halves, heavy, look, moving, MOVING_WEBP, WEBP } from '../fixtures/pictures.ts';
import { expect, test } from './extension';

type Chosen = { name: string; mimeType: string; buffer: Buffer };

/** Lets the extension upload these, as chosen in a field of one of our own pages, and gives what came of each. */
async function upload(page: Page, chosen: Chosen[]): Promise<any[]> {
  await page.goto('/games', { waitUntil: 'commit' });
  await expect(page.locator('bgbui-view').getByRole('heading').first()).toBeVisible();
  await page.evaluate(() => document.body.append(Object.assign(document.createElement('input'), { type: 'file', id: 'test-upload', multiple: true })));
  await page.locator('#test-upload').setInputFiles(chosen);
  await page.evaluate(() => document.dispatchEvent(new Event('bgbui:test-upload')));
  await page.waitForFunction(() => document.documentElement.dataset.testUpload);
  return page.evaluate(() => JSON.parse(document.documentElement.dataset.testUpload!));
}
const picture = (name: string, type: string, buffer: Buffer): Chosen => ({ name, mimeType: `image/${type}`, buffer });

test('a picture and a file in pieces arrive whole, with the name of the user', async ({ page, server }) => {
  const shot = halves(800, 450);
  const mod = randomBytes(3_000_000);
  const ends = await upload(page, [picture('my "best" 試作.png', 'png', shot), { name: '試作 "v2".zip', mimeType: 'application/zip', buffer: mod }]);
  const [first, second] = ['picture', 'file'].map((kind) => server.arrived.find((one) => one.kind === kind)!);
  expect(ends).toEqual([{ note: '', given: first!.given }, { note: '', given: second!.given }]);
  expect([first!.name, second!.name]).toEqual(['my "best" 試作.png', '試作 "v2".zip']);
  expect(first!.bytes.equals(shot)).toBe(true);
  expect(second!.bytes.equals(mod)).toBe(true);
  expect([server.count('/responders/jfu', 'POST'), server.count('/responders/jfuare', 'POST')]).toEqual([1, 3]);
  expect(server.hits.filter((hit) => hit.path.startsWith('/responders')).every((hit) => hit.loggedIn)).toBe(true);
});

test('a webp and a png that is too large become pictures GameBanana takes', async ({ page, server }) => {
  const ends = await upload(page, [picture('a.webp', 'webp', WEBP), picture('b.png', 'png', halves(3840, 2160))]);
  expect(ends.map((one) => one.note)).toEqual(['Converted from WebP to PNG', 'Made smaller, from 3840 x 2160 to 2560 x 1440']);
  const arrived = ['a.png', 'b.png'].map((name) => server.arrived.find((one) => one.name === name)!.bytes);
  expect(arrived.map((bytes) => bytes.toString('latin1', 1, 4))).toEqual(['PNG', 'PNG']);
  expect(await page.evaluate(look, arrived[0]!.toString('base64'))).toEqual({ size: [640, 360], left: [255, 0, 0, 255], right: [0, 0, 0, 0] });
  expect(await page.evaluate(look, arrived[1]!.toString('base64'))).toEqual({ size: [2560, 1440], left: [255, 0, 0, 255], right: [0, 0, 255, 255] });
});

test('a picture that is too heavy becomes a jpg below the limit, with white for what was see-through', async ({ page, server }) => {
  server.set('/mods/add', { body: modForm(19567).replace('per image: 6.1 MB', 'per image: 200 kB') });
  const [end] = await upload(page, [picture('noise.png', 'png', heavy(800, 600))]);
  expect(end.note).toBe('Converted from PNG to JPG. Made lighter, to stay below 200 KB. What was see-through is white now');
  const [{ name, bytes }] = server.arrived as [(typeof server.arrived)[0]];
  expect(name).toBe('noise.jpg');
  expect(bytes.subarray(0, 2).toString('hex')).toBe('ffd8');
  expect(bytes.length).toBeLessThanOrEqual(200_000);
  const { size, left } = await page.evaluate(look, bytes.toString('base64'));
  expect([size, left]).toEqual([[800, 600], [255, 255, 255, 255]]);
});

test('a picture that moves is kept when it fits, and refused when it would stop', async ({ page, server }) => {
  const fits = moving(halves(400, 100));
  const ends = await upload(page, [picture('a.webp', 'webp', MOVING_WEBP), picture('b.png', 'png', moving(halves(3000, 1000))), picture('c.png', 'png', fits)]);
  expect(ends.map((one) => one.error)).toEqual([
    'GameBanana does not take a WebP, and this one would stop moving when converted. Use a GIF of at most 2560 x 2048 px and 6.1 MB.',
    'This PNG is too large, and would stop moving when made smaller. At most 2560 x 2048 px and 6.1 MB.',
    undefined,
  ]);
  expect(server.arrived.map((one) => one.bytes.equals(fits))).toEqual([true]);
});

test('what cannot be uploaded says why, and the others go on', async ({ page, server }) => {
  const ends = await upload(page, [
    { name: 'empty.zip', mimeType: 'application/zip', buffer: Buffer.alloc(0) },
    { name: 'no ending', mimeType: '', buffer: randomBytes(50) },
    picture('empty.png', 'png', Buffer.alloc(0)),
    picture('small.png', 'png', halves(300, 300)),
    picture('broken.png', 'png', randomBytes(50)),
    picture('good.png', 'png', halves(400, 100)),
  ]);
  expect(ends.map((one) => one.error)).toEqual([
    'empty.zip was not uploaded. This file is empty.',
    undefined,
    'This file is empty.',
    'This picture is 300 x 300 px. It has to be at least 400 x 100 px.',
    'broken.png cannot be opened as a picture.',
    undefined,
  ]);
  expect(server.arrived.map((one) => one.name).sort()).toEqual(['good.png', 'no ending']);
});
