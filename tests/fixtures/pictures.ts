// Made-up pictures to upload.
import { crc32, deflateSync } from 'node:zlib';

/** 640 x 360, of which the left half is red and the right half see-through. */
export const WEBP = Buffer.from('UklGRjIAAABXRUJQVlA4TCYAAAAvf8JZEA8Q8x/zHwwyYQj9S/sJsIj+T0BnM8t//Md//Md//Md/Nw==', 'base64');

/** 400 x 100, red and then blue. */
export const MOVING_WEBP = Buffer.from('UklGRoQAAABXRUJQVlA4WAoAAAACAAAAjwEAYwAAQU5JTQYAAAAAAAAAAABBTk1GKAAAAAAAAAAAAI8BAGMAAMgAAAJWUDhMDwAAAC+PwRgABxD9j/4HIqL/AQBBTk1GKAAAAAAAAAAAAI8BAGMAAMgAAABWUDhMDwAAAC+PwRgABxDR//4HIqL/AQA=', 'base64');

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]);
  const [length, check] = [Buffer.alloc(4), Buffer.alloc(4)];
  length.writeUInt32BE(data.length);
  check.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, check]);
}

/** A png with a color for each pixel, as red, green, blue and how solid it is. */
export function png(width: number, height: number, color: (x: number, y: number) => [number, number, number, number]): Buffer {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 6], 8);
  const rows = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) rows.set(color(x, y), y * (width * 4 + 1) + 1 + x * 4);
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}
/** The same png as one that moves, with a single frame. */
export function moving(still: Buffer): Buffer {
  const end = 8 + 25;
  const [count, frame] = [Buffer.alloc(8), Buffer.alloc(26)];
  count.writeUInt32BE(1);
  // The width and height of the frame, and how long it shows.
  still.copy(frame, 4, 16, 24);
  frame.writeUInt16BE(1, 20);
  // Something before it, as most programs write.
  return Buffer.concat([still.subarray(0, end), chunk('tEXt', Buffer.from('Comment\0IDAT')), chunk('acTL', count), chunk('fcTL', frame), still.subarray(end)]);
}
/** Red on the left, blue on the right. */
export const halves = (width: number, height: number): Buffer => png(width, height, (x) => (x < width / 2 ? [255, 0, 0, 255] : [0, 0, 255, 255]));
/** Hardly becomes smaller as a png. The left half is see-through. */
export const heavy = (width: number, height: number): Buffer => png(width, height, (x) => (x < width / 2 ? [0, 0, 0, 0] : [Math.random() * 256, Math.random() * 256, Math.random() * 256, 255]));

/** Runs in the page: the size of a picture, and the color in the middle of its left and its right half. */
export async function look(base64: string): Promise<{ size: number[]; left: number[]; right: number[] }> {
  const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0));
  const picture = await createImageBitmap(new Blob([bytes]));
  const context = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!;
  context.drawImage(picture, 0, 0);
  const at = (part: number) => [...context.getImageData(Math.round(picture.width * part), Math.round(picture.height / 2), 1, 1).data];
  return { size: [picture.width, picture.height], left: at(0.25), right: at(0.75) };
}
