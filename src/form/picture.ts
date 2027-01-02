import { size as weight } from '../ui/format';
import type { UploadLimits } from './copy';

// Makes a picture fit what GameBanana takes, in the browser.

/** `why` is what is done to it besides another format. */
export type Plan = { do: 'keep' } | { do: 'convert'; size: [number, number]; why: string } | { do: 'refuse'; why: string };
type Named = { name: string; type: string; size: number };

const ENDING = /\.([a-z0-9]+)$/i;
const KNOWN = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp'];
const NO_LIMIT: NonNullable<UploadLimits['size']> = { min: [1, 1], max: [Infinity, Infinity] };
const QUALITIES = [0.92, 0.84, 0.76, 0.68, 0.6];

/** In small letters and without the dot. */
export const endingOf = (name: string) => ENDING.exec(name)?.[1]!.toLowerCase() ?? '';
const withEnding = (name: string, ending: string) => `${name.replace(ENDING, '')}.${ending}`;
const px = ([width, height]: [number, number]) => `${width} x ${height}`;

/** Such as `webp`, also for `image/x-ms-bmp`, and nothing for what is no picture. */
function formatOf({ name, type }: Named): string {
  const format = /^image\/(?:.*[.-])?([a-z0-9]+)/.exec(type)?.[1];
  if (format || type) return format ?? '';
  return KNOWN.includes(endingOf(name)) ? endingOf(name) : '';
}
/** Whether it says it is one. Whether it can be opened only `prepare` knows. */
export const isPicture = (file: Named): boolean => formatOf(file) !== '';
const isJpg = (format: string) => format === 'jpg' || format === 'jpeg';
const nameOf = (format: string) => (isJpg(format) ? 'JPG' : format === 'webp' ? 'WebP' : format.toUpperCase());

/** `moves` is for another format than a gif, of which every one counts as moving. */
export function planFor(file: Named, size: [number, number], limits: UploadLimits, moves = false): Plan {
  const refuse = (why: string): Plan => ({ do: 'refuse', why });
  const format = formatOf(file);
  if (!format) return refuse(`${file.name} is not a picture.`);
  if (!file.size) return refuse('This file is empty.');
  if (!size[0] || !size[1]) return refuse(`${file.name} cannot be opened as a picture.`);

  const { min, max } = limits.size ?? NO_LIMIT;
  const isTooSmall = ([width, height]: [number, number]) => width < min[0] || height < min[1];
  if (isTooSmall(size)) return refuse(`This picture is ${px(size)} px. It has to be at least ${px(min)} px.`);

  const scale = Math.min(1, max[0] / size[0], max[1] / size[1]);
  const isHeavy = file.size > limits.bytes;
  const isTaken = limits.formats.includes(format);
  if (scale === 1 && !isHeavy && isTaken) return { do: 'keep' };
  if (format === 'gif' || moves) {
    const most = [limits.size && `${px(limits.size.max)} px`, weight(limits.bytes)].filter(Boolean).join(' and ');
    return refuse(isTaken
      ? `This ${nameOf(format)} is too large, and would stop moving when made smaller. At most ${most}.`
      : `GameBanana does not take ${/^[AEIO]/.test(nameOf(format)) ? 'an' : 'a'} ${nameOf(format)}, and this one would stop moving when converted. Use a GIF of at most ${most}.`);
  }

  const fitting: [number, number] = [Math.round(size[0] * scale), Math.round(size[1] * scale)];
  if (isTooSmall(fitting)) return refuse(`This picture is ${px(size)} px. Made smaller to fit in ${px(max)} px, it would be less than ${px(min)} px.`);
  const why = [
    isHeavy && `Made lighter, to stay below ${weight(limits.bytes)}`,
    scale < 1 && `Made smaller, from ${px(size)} to ${px(fitting)}`,
  ];
  return { do: 'convert', size: fitting, why: why.filter(Boolean).join('. ') };
}

/** Whether a webp or a png moves, which stands before its pictures. */
async function isMoving(file: File): Promise<boolean> {
  const read = async (from: number, length: number) => new DataView(await file.slice(from, from + length).arrayBuffer());
  const word = (view: DataView, at: number) => (view.byteLength < at + 4 ? '' : String.fromCharCode(...[0, 1, 2, 3].map((i) => view.getUint8(at + i))));
  const start = await read(0, 21);
  if (word(start, 0) === 'RIFF' && word(start, 8) === 'WEBP') return word(start, 12) === 'VP8X' && start.byteLength > 20 && (start.getUint8(20) & 2) !== 0;
  if (word(start, 0) !== '\x89PNG') return false;
  // Each part of a png has its length, its name, what is in it and a checksum.
  for (let at = 8; ; ) {
    const part = await read(at, 8);
    const name = word(part, 4);
    if (!/^[a-z]{4}$/i.test(name) || name === 'IDAT') return false;
    if (name === 'acTL') return true;
    at += 12 + part.getUint32(0);
  }
}

/** Draws it in this size. A png comes first where that can fit, because it loses nothing. */
async function draw(picture: ImageBitmap, [width, height]: [number, number], bytes: number, canBePng: boolean): Promise<{ drawn: Blob; isFilled: boolean } | null> {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(picture, 0, 0, width, height);
  if (canBePng) {
    const png = await canvas.convertToBlob({ type: 'image/png' });
    if (png.size <= bytes) return { drawn: png, isFilled: false };
  }
  const { data } = context.getImageData(0, 0, width, height);
  let isFilled = false;
  for (let i = 3; i < data.length && !isFilled; i += 4) isFilled = data[i]! < 255;
  // What is see-through would become black in a jpg.
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = 'white';
  context.fillRect(0, 0, width, height);
  for (const quality of QUALITIES) {
    const jpg = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    if (jpg.size <= bytes) return { drawn: jpg, isFilled };
  }
  return null;
}

/** The picture as it can be uploaded, and what was done to it. Throws an error with the reason when it cannot. */
export async function prepare(file: File, limits: UploadLimits): Promise<{ file: File; note: string }> {
  const format = formatOf(file);
  const picture = format ? await createImageBitmap(file).catch(() => null) : null;
  try {
    const plan = planFor(file, [picture?.width ?? 0, picture?.height ?? 0], limits, picture !== null && (await isMoving(file)));
    if (plan.do === 'refuse') throw new Error(plan.why);
    if (plan.do === 'keep') {
      // A browser also saves a jpg as `.jfif`, which GameBanana does not know.
      if (limits.formats.includes(endingOf(file.name))) return { file, note: '' };
      return { file: new File([file], withEnding(file.name, isJpg(format) ? 'jpg' : format), { type: file.type }), note: '' };
    }
    const isHeavyPng = format === 'png' && file.size > limits.bytes;
    const made = await draw(picture!, plan.size, limits.bytes, !isJpg(format) && !isHeavyPng);
    if (!made) throw new Error(`This picture stays heavier than ${weight(limits.bytes)}.`);
    const { drawn, isFilled } = made;
    const became = drawn.type === 'image/png' ? 'png' : 'jpg';
    const note = [
      nameOf(became) !== nameOf(format) && `Converted from ${nameOf(format)} to ${nameOf(became)}`,
      plan.why,
      isFilled && 'What was see-through is white now',
    ];
    return { file: new File([drawn], withEnding(file.name, became), { type: drawn.type }), note: note.filter(Boolean).join('. ') };
  } finally {
    picture?.close();
  }
}
