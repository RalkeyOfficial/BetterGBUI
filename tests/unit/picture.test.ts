import { afterEach, expect, test, vi } from 'vitest';
import type { UploadLimits } from '../../src/form/copy';
import { planFor, prepare } from '../../src/form/picture';

const LIMITS: UploadLimits = { token: 't', slots: 50, bytes: 6_100_000, formats: ['jpg', 'jpeg', 'gif', 'png'], least: 2, size: { min: [400, 100], max: [2560, 2048] } };
const plan = (type: string, size: [number, number], bytes = 2_000_000, name = `shot.${type}`) => planFor({ name, type: type && `image/${type}`, size: bytes }, size, LIMITS);

afterEach(() => vi.unstubAllGlobals());

test('a picture that fits stays as it is', () => {
  for (const type of ['png', 'jpeg', 'gif']) expect(plan(type, [1920, 1080])).toEqual({ do: 'keep' });
  expect(plan('png', [2560, 2048], 6_100_000)).toEqual({ do: 'keep' });
  expect(plan('png', [400, 100])).toEqual({ do: 'keep' });
});

test('a format GameBanana does not take is converted, and says from what', () => {
  expect(plan('webp', [1920, 1080])).toEqual({ do: 'convert', size: [1920, 1080], why: 'Converted from WebP' });
  expect(plan('avif', [1920, 1080])).toMatchObject({ do: 'convert', why: 'Converted from AVIF' });
  expect(plan('bmp', [1920, 1080])).toMatchObject({ do: 'convert', why: 'Converted from BMP' });
  expect(plan('x-ms-bmp', [1920, 1080])).toMatchObject({ do: 'convert', why: 'Converted from BMP' });
  // Not every system knows what such a file is.
  expect(plan('', [1920, 1080], 1000, 'Shot.AVIF')).toMatchObject({ do: 'convert', why: 'Converted from AVIF' });
});

test('one that is too large becomes as large as it can be, in the same shape', () => {
  expect(plan('png', [3840, 2160])).toEqual({ do: 'convert', size: [2560, 1440], why: 'Made smaller, from 3840 x 2160 to 2560 x 1440' });
  expect(plan('jpeg', [3000, 3000])).toMatchObject({ do: 'convert', size: [2048, 2048] });
  expect(plan('webp', [3840, 2160])).toMatchObject({ size: [2560, 1440], why: 'Converted from WebP. Made smaller, from 3840 x 2160 to 2560 x 1440' });
});

test('one that is too heavy becomes a jpg', () => {
  expect(plan('png', [1920, 1080], 8_000_000)).toEqual({ do: 'convert', size: [1920, 1080], why: 'Converted to JPG, to stay below 6.1 MB' });
  expect(plan('jpeg', [1920, 1080], 8_000_000)).toMatchObject({ do: 'convert', why: 'Made lighter, to stay below 6.1 MB' });
  expect(plan('webp', [1920, 1080], 8_000_000)).toMatchObject({ do: 'convert', why: 'Converted from WebP' });
});

test('a gif is never converted', () => {
  const why = 'This GIF is too large, and would stop moving when made smaller. At most 2560 x 2048 px and 6.1 MB.';
  expect(plan('gif', [3000, 1000])).toEqual({ do: 'refuse', why });
  expect(plan('gif', [500, 500], 7_000_000)).toEqual({ do: 'refuse', why });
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
  expect(plan('png', [0, 0], 10, 'broken.png')).toEqual({ do: 'refuse', why: 'broken.png cannot be opened as a picture.' });
});

test('without a limit in pixels only the format and the weight count', () => {
  const { size: _, ...limits } = LIMITS;
  expect(planFor({ name: 'a.png', type: 'image/png', size: 10 }, [9000, 20], limits)).toEqual({ do: 'keep' });
});

/** A browser in which a picture weighs what the test says. */
function canvas(size: [number, number], weigh: (type: string, quality?: number) => number) {
  const made: string[] = [];
  vi.stubGlobal('createImageBitmap', async () => ({ width: size[0], height: size[1], close() {} }));
  vi.stubGlobal('OffscreenCanvas', class {
    constructor(readonly width: number, readonly height: number) {}
    getContext = () => ({ drawImage() {}, fillRect() {} });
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
  expect([file.name, file.type, file.size, note]).toEqual(['試作 1.2.png', 'image/png', 3000, 'Converted from WebP']);
  expect(made).toEqual(['image/png 800 600']);
});

test('the quality of a jpg goes down until it fits', async () => {
  const made = canvas([800, 600], (type, quality) => (type === 'image/png' ? 9000 : Math.round(quality! * 7000)));
  const { file } = await prepare(picture('a.png', 'image/png', 8000), SMALL);
  expect([file.name, file.type]).toEqual(['a.jpg', 'image/jpeg']);
  // A png that is too heavy is not made once more.
  expect(made).toEqual(['image/jpeg 0.92 800 600', 'image/jpeg 0.84 800 600', 'image/jpeg 0.76 800 600', 'image/jpeg 0.68 800 600']);
  made.length = 0;
  expect((await prepare(picture('b.webp', 'image/webp'), SMALL)).file.name).toBe('b.jpg');
  expect(made[0]).toBe('image/png 800 600');
});

test('one that never fits, and one that is refused, say why', async () => {
  const made = canvas([800, 600], () => 9000);
  await expect(prepare(picture('a.png', 'image/png', 8000), SMALL)).rejects.toThrow('This picture stays heavier than 5 KB.');
  expect(made.at(-1)).toBe('image/jpeg 0.6 800 600');
  vi.stubGlobal('createImageBitmap', () => Promise.reject(new DOMException('no')));
  await expect(prepare(picture('a.png', 'image/png'), LIMITS)).rejects.toThrow('a.png cannot be opened as a picture.');
  await expect(prepare(picture('a.zip', 'application/zip'), LIMITS)).rejects.toThrow('a.zip is not a picture.');
});
