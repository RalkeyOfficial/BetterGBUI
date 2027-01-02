import { size as weight } from '../ui/format';
import type { UploadLimits } from './copy';

// Makes a picture fit what GameBanana takes, in the browser.

export type Plan = { do: 'keep' } | { do: 'convert'; size: [number, number]; why: string } | { do: 'refuse'; why: string };
type Named = { name: string; type: string; size: number };

const ENDING = /\.([a-z0-9]+)$/i;
const KNOWN = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp'];
const NO_LIMIT: NonNullable<UploadLimits['size']> = { min: [1, 1], max: [Infinity, Infinity] };
const QUALITIES = [0.92, 0.84, 0.76, 0.68, 0.6];

const endingOf = (name: string) => ENDING.exec(name)?.[1]!.toLowerCase() ?? '';
const withEnding = (name: string, ending: string) => `${name.replace(ENDING, '')}.${ending}`;
const px = ([width, height]: [number, number]) => `${width} x ${height}`;

/** Such as `webp`, also for `image/x-ms-bmp`, and nothing for what is no picture. */
function formatOf({ name, type }: Named): string {
  const format = /^image\/(?:.*[.-])?([a-z0-9]+)/.exec(type)?.[1];
  if (format || type) return format ?? '';
  return KNOWN.includes(endingOf(name)) ? endingOf(name) : '';
}
const isJpg = (format: string) => format === 'jpg' || format === 'jpeg';

export function planFor(file: Named, size: [number, number], limits: UploadLimits): Plan {
  const refuse = (why: string): Plan => ({ do: 'refuse', why });
  const format = formatOf(file);
  if (!format) return refuse(`${file.name} is not a picture.`);
  if (!size[0] || !size[1]) return refuse(`${file.name} cannot be opened as a picture.`);

  const { min, max } = limits.size ?? NO_LIMIT;
  const isTooSmall = ([width, height]: [number, number]) => width < min[0] || height < min[1];
  if (isTooSmall(size)) return refuse(`This picture is ${px(size)} px. It has to be at least ${px(min)} px.`);

  const scale = Math.min(1, max[0] / size[0], max[1] / size[1]);
  const isHeavy = file.size > limits.bytes;
  const isTaken = limits.formats.includes(format);
  if (scale === 1 && !isHeavy && isTaken) return { do: 'keep' };
  if (format === 'gif') {
    const most = [limits.size && `${px(limits.size.max)} px`, weight(limits.bytes)].filter(Boolean).join(' and ');
    return refuse(`This GIF is too large, and would stop moving when made smaller. At most ${most}.`);
  }

  const fitting: [number, number] = [Math.round(size[0] * scale), Math.round(size[1] * scale)];
  if (isTooSmall(fitting)) return refuse(`This picture is ${px(size)} px. Made smaller to fit in ${px(max)} px, it would be less than ${px(min)} px.`);
  const why = [
    !isTaken && `Converted from ${format === 'webp' ? 'WebP' : format.toUpperCase()}`,
    isTaken && isHeavy && `${isJpg(format) ? 'Made lighter' : 'Converted to JPG'}, to stay below ${weight(limits.bytes)}`,
    scale < 1 && `Made smaller, from ${px(size)} to ${px(fitting)}`,
  ];
  return { do: 'convert', size: fitting, why: why.filter(Boolean).join('. ') };
}

/** Draws it in this size. A png comes first where that can fit, because it loses nothing. */
async function draw(picture: ImageBitmap, [width, height]: [number, number], bytes: number, canBePng: boolean): Promise<Blob | null> {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(picture, 0, 0, width, height);
  if (canBePng) {
    const png = await canvas.convertToBlob({ type: 'image/png' });
    if (png.size <= bytes) return png;
  }
  // What is see-through would become black in a jpg.
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = 'white';
  context.fillRect(0, 0, width, height);
  for (const quality of QUALITIES) {
    const jpg = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    if (jpg.size <= bytes) return jpg;
  }
  return null;
}

/** The picture as it can be uploaded, and what was done to it. Throws an error with the reason when it cannot. */
export async function prepare(file: File, limits: UploadLimits): Promise<{ file: File; note: string }> {
  const format = formatOf(file);
  const picture = format ? await createImageBitmap(file).catch(() => null) : null;
  try {
    const plan = planFor(file, [picture?.width ?? 0, picture?.height ?? 0], limits);
    if (plan.do === 'refuse') throw new Error(plan.why);
    if (plan.do === 'keep') {
      // A browser also saves a jpg as `.jfif`, which GameBanana does not know.
      if (limits.formats.includes(endingOf(file.name))) return { file, note: '' };
      return { file: new File([file], withEnding(file.name, isJpg(format) ? 'jpg' : format), { type: file.type }), note: '' };
    }
    const drawn = await draw(picture!, plan.size, limits.bytes, file.size <= limits.bytes && !isJpg(format));
    if (!drawn) throw new Error(`This picture stays heavier than ${weight(limits.bytes)}.`);
    return { file: new File([drawn], withEnding(file.name, drawn.type === 'image/png' ? 'png' : 'jpg'), { type: drawn.type }), note: plan.why };
  } finally {
    picture?.close();
  }
}
