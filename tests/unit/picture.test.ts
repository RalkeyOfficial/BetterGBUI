import { afterEach, expect, test, vi } from 'vitest';
import type { UploadLimits } from '../../src/form/copy';
import { planFor, prepare } from '../../src/form/picture';
import { halves, moving, MOVING_WEBP, WEBP } from '../fixtures/pictures.ts';

const LIMITS: UploadLimits = { token: 't', slots: 50, bytes: 6_100_000, formats: ['jpg', 'jpeg', 'gif', 'png'], least: 2, size: { min: [400, 100], max: [2560, 2048] } };
const plan = (type: string, size: [number, number], bytes = 2_000_000, name = `shot.${type}`) => planFor({ name, type: type && `image/${type}`, size: bytes }, size, LIMITS);

afterEach(() => vi.unstubAllGlobals());

test('a picture that fits stays as it is', () => {
  for (const type of ['png', 'jpeg', 'gif']) expect(plan(type, [1920, 1080])).toEqual({ do: 'keep' });
  expect(plan('png', [2560, 2048], 6_100_000)).toEqual({ do: 'keep' });
  expect(plan('png', [400, 100])).toEqual({ do: 'keep' });
});

test('a format GameBanana does not take is converted', () => {
  for (const type of ['webp', 'avif', 'bmp', 'x-ms-bmp']) expect(plan(type, [1920, 1080])).toEqual({ do: 'convert', size: [1920, 1080], why: '' });
  // Not every system knows what such a file is.
  expect(plan('', [1920, 1080], 1000, 'Shot.AVIF')).toMatchObject({ do: 'convert' });
});

test('one that is too large becomes as large as it can be, in the same shape', () => {
  expect(plan('png', [3840, 2160])).toEqual({ do: 'convert', size: [2560, 1440], why: 'Made smaller, from 3840 x 2160 to 2560 x 1440' });
  expect(plan('jpeg', [3000, 3000])).toMatchObject({ do: 'convert', size: [2048, 2048] });
});

test('one that is too heavy is made lighter', () => {
  expect(plan('png', [1920, 1080], 8_000_000)).toEqual({ do: 'convert', size: [1920, 1080], why: 'Made lighter, to stay below 6.1 MB' });
  expect(plan('webp', [3840, 2160], 8_000_000)).toMatchObject({ size: [2560, 1440], why: 'Made lighter, to stay below 6.1 MB. Made smaller, from 3840 x 2160 to 2560 x 1440' });
});

test('a gif is never converted', () => {
  const why = 'This GIF is too large, and would stop moving when made smaller. At most 2560 x 2048 px and 6.1 MB.';
  expect(plan('gif', [3000, 1000])).toEqual({ do: 'refuse', why });
  expect(plan('gif', [500, 500], 7_000_000)).toEqual({ do: 'refuse', why });
});

test('another picture that moves is only refused when it has to be converted', () => {
  const moving = (type: string, size: [number, number]) => planFor({ name: 'a', type: `image/${type}`, size: 1000 }, size, LIMITS, true);
  expect(moving('png', [1920, 1080])).toEqual({ do: 'keep' });
  expect(moving('png', [3000, 1000])).toEqual({ do: 'refuse', why: 'This PNG is too large, and would stop moving when made smaller. At most 2560 x 2048 px and 6.1 MB.' });
  expect(moving('apng', [800, 600])).toMatchObject({ why: expect.stringMatching(/^GameBanana does not take an APNG, /) });
  expect(moving('webp', [800, 600])).toEqual({ do: 'refuse', why: 'GameBanana does not take a WebP, and this one would stop moving when converted. Use a GIF of at most 2560 x 2048 px and 6.1 MB.' });
});

test('one that is too small is refused with the limit, also when it would become that', () => {
  const why = (was: string) => `This picture is ${was} px. It has to be at least 400 x 100 px.`;
  expect(plan('png', [399, 300])).toEqual({ do: 'refuse', why: why('399 x 300') });
  expect(plan('gif', [500, 99])).toEqual({ do: 'refuse', why: why('500 x 99') });
  expect(plan('png', [10_000, 200])).toEqual({ do: 'refuse', why: 'This picture is 10000 x 200 px. Made smaller to fit in 2560 x 2048 px, it would be less than 400 x 100 px.' });
});

test('what is no picture is refused by name', () => {
  expect(planFor({ name: 'notes.txt', type: 'text/plain', size: 10 }, [0, 0], LIMITS)).toEqual({ do: 'refuse', why: 'notes.txt is not a picture.' });
  expect(planFor({ name: 'shots', type: '', size: 10 }, [0, 0], LIMITS)).toEqual({ do: 'refuse', why: 'shots is not a picture.' });
  expect(plan('png', [0, 0], 0)).toEqual({ do: 'refuse', why: 'This file is empty.' });
  expect(plan('png', [0, 0], 10, 'broken.png')).toEqual({ do: 'refuse', why: 'broken.png cannot be opened as a picture.' });
});

test('without a limit in pixels only the format and the weight count', () => {
  const { size: _, ...limits } = LIMITS;
  expect(planFor({ name: 'a.png', type: 'image/png', size: 10 }, [9000, 20], limits)).toEqual({ do: 'keep' });
});

/** A browser in which a picture weighs what the test says. */
function canvas(size: [number, number], weigh: (type: string, quality?: number) => number, solid = 255) {
  const made: string[] = [];
  vi.stubGlobal('createImageBitmap', async () => ({ width: size[0], height: size[1], close() {} }));
  vi.stubGlobal('OffscreenCanvas', class {
    constructor(readonly width: number, readonly height: number) {}
    getContext = () => ({ drawImage() {}, fillRect() {}, getImageData: () => ({ data: new Uint8ClampedArray([9, 9, 9, 255, 9, 9, 9, solid]) }) });
    async convertToBlob({ type, quality }: { type: string; quality?: number }) {
      made.push([type, quality, this.width, this.height].filter(Boolean).join(' '));
      return new Blob([new Uint8Array(weigh(type, quality))], { type });
    }
  });
  return made;
}
const picture = (name: string, type: string, size = 1000) => new File([new Uint8Array(size)], name, { type });
const SMALL = { ...LIMITS, bytes: 5000 };

test('one that is kept is the same file', async () => {
  canvas([800, 600], () => 0);
  const file = picture('a.png', 'image/png');
  const done = await prepare(file, LIMITS);
  expect(done.file).toBe(file);
  expect(done.note).toBe('');
});

test('a jpg with another ending gets one that GameBanana knows', async () => {
  const made = canvas([800, 600], () => 0);
  const { file, note } = await prepare(picture('saved.jfif', 'image/jpeg'), LIMITS);
  expect([file.name, file.type, file.size, note, made]).toEqual(['saved.jpg', 'image/jpeg', 1000, '', []]);
});

test('a converted picture becomes a png, which keeps what is see-through', async () => {
  const made = canvas([800, 600], () => 3000);
  const { file, note } = await prepare(picture('試作 1.2.webp', 'image/webp'), SMALL);
  expect([file.name, file.type, file.size, note]).toEqual(['試作 1.2.png', 'image/png', 3000, 'Converted from WebP to PNG']);
  expect(made).toEqual(['image/png 800 600']);
});

test('the quality of a jpg goes down until it fits', async () => {
  const made = canvas([800, 600], (type, quality) => (type === 'image/png' ? 9000 : Math.round(quality! * 7000)));
  const { file, note } = await prepare(picture('a.png', 'image/png', 8000), SMALL);
  expect([file.name, file.type, note]).toEqual(['a.jpg', 'image/jpeg', 'Converted from PNG to JPG. Made lighter, to stay below 5 KB']);
  // A png that is too heavy is not made once more.
  expect(made).toEqual(['image/jpeg 0.92 800 600', 'image/jpeg 0.84 800 600', 'image/jpeg 0.76 800 600', 'image/jpeg 0.68 800 600']);
  made.length = 0;
  const other = await prepare(picture('b.webp', 'image/webp'), SMALL);
  expect([other.file.name, other.note, made[0]]).toEqual(['b.jpg', 'Converted from WebP to JPG', 'image/png 800 600']);
  made.length = 0;
  // A jpg stays one, and would only become heavier as a png.
  expect((await prepare(picture('c.jpeg', 'image/jpeg', 8000), SMALL)).note).toBe('Made lighter, to stay below 5 KB');
  expect(made[0]).toBe('image/jpeg 0.92 800 600');
});

test('a heavy bmp or webp can still become a png', async () => {
  for (const type of ['bmp', 'webp']) {
    const made = canvas([800, 600], () => 3000);
    const { file, note } = await prepare(picture(`a.${type}`, `image/${type}`, 8000), SMALL);
    expect([file.name, note, made]).toEqual(['a.png', `Converted from ${type === 'bmp' ? 'BMP' : 'WebP'} to PNG. Made lighter, to stay below 5 KB`, ['image/png 800 600']]);
  }
});

test('the note says when something see-through became white', async () => {
  const weigh = (type: string) => (type === 'image/png' ? 9000 : 3000);
  canvas([800, 600], weigh, 254);
  expect((await prepare(picture('a.webp', 'image/webp'), SMALL)).note).toBe('Converted from WebP to JPG. What was see-through is white now');
  canvas([800, 600], () => 3000, 0);
  expect((await prepare(picture('a.webp', 'image/webp'), SMALL)).note).toBe('Converted from WebP to PNG');
});

test('whether a picture moves is read from the file', async () => {
  const given = (name: string, type: string, bytes: Buffer) => new File([new Uint8Array(bytes)], name, { type });
  const still = halves(40, 10);
  canvas([3000, 1000], () => 3000);
  await expect(prepare(given('a.webp', 'image/webp', MOVING_WEBP), LIMITS)).rejects.toThrow('GameBanana does not take a WebP');
  await expect(prepare(given('a.png', 'image/png', moving(still)), LIMITS)).rejects.toThrow('This PNG is too large, and would stop moving');
  expect((await prepare(given('a.webp', 'image/webp', WEBP), LIMITS)).file.name).toBe('a.png');
  expect((await prepare(given('a.png', 'image/png', still), LIMITS)).note).toBe('Made smaller, from 3000 x 1000 to 2560 x 853');
  canvas([800, 600], () => 3000);
  const fits = given('a.png', 'image/png', moving(still));
  expect((await prepare(fits, LIMITS)).file).toBe(fits);
});

test('one that never fits, and one that is refused, say why', async () => {
  const made = canvas([800, 600], () => 9000);
  await expect(prepare(picture('a.png', 'image/png', 8000), SMALL)).rejects.toThrow('This picture stays heavier than 5 KB.');
  expect(made.at(-1)).toBe('image/jpeg 0.6 800 600');
  vi.stubGlobal('createImageBitmap', () => Promise.reject(new DOMException('no')));
  await expect(prepare(picture('a.png', 'image/png'), LIMITS)).rejects.toThrow('a.png cannot be opened as a picture.');
  await expect(prepare(picture('a.zip', 'application/zip'), LIMITS)).rejects.toThrow('a.zip is not a picture.');
});
