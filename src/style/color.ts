/** Red, green and blue from 0 to 255, and how solid it is from 0 to 1. */
export type Rgba = [number, number, number, number];

export const BLACK: Rgba = [0, 0, 0, 1];
export const WHITE: Rgba = [255, 255, 255, 1];

/** Reads a colour as members or browsers write it. One we do not know counts as see-through. */
export function parseColor(value: string): Rgba {
  const hex = /^#(?:([\da-f]{3})|([\da-f]{6}))$/i.exec(value.trim());
  if (hex) {
    const full = hex[2] ?? hex[1]!.replace(/./g, '$&$&');
    return [...[0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16)), 1] as Rgba;
  }
  const [, kind, inner] = /^(rgba?|color)\(([^()]*)\)$/.exec(value.trim()) ?? [];
  if (!kind || (kind === 'color' && !/^srgb /.test(inner!))) return [0, 0, 0, 0];
  const parts = inner!.replace('srgb ', '').split(/[\s,/]+/).filter(Boolean);
  const [r, g, b, a = 1] = parts.map((part) => parseFloat(part) / (part.endsWith('%') ? 100 : 1));
  if (![r, g, b, a].every(Number.isFinite)) return [0, 0, 0, 0];
  const most = kind === 'color' ? 255 : 1;
  return [r! * most, g! * most, b! * most, a];
}

export function writeColor([r, g, b, a]: Rgba): string {
  const parts = [r, g, b].map(Math.round).join(' ');
  return a < 1 ? `rgb(${parts} / ${Number(a.toFixed(3))})` : `rgb(${parts})`;
}

/** What a see-through colour looks like on another one. */
export function over(top: Rgba, under: Rgba): Rgba {
  const a = top[3] + under[3] * (1 - top[3]);
  if (!a) return [0, 0, 0, 0];
  return [...[0, 1, 2].map((i) => (top[i]! * top[3] + under[i]! * under[3] * (1 - top[3])) / a), a] as Rgba;
}

/** A solid colour between two others, `part` of the way to the second. */
export const mix = (one: Rgba, two: Rgba, part: number): Rgba => [...[0, 1, 2].map((i) => one[i]! * (1 - part) + two[i]! * part), 1] as Rgba;

export function brightness(color: Rgba): number {
  const [r, g, b] = color.map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)) as Rgba;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(one: Rgba, two: Rgba): number {
  const [low, high] = [brightness(one), brightness(two)].sort((a, b) => a - b) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

const STEP = 0.05;

/** Moves a colour towards white or black until it can be read on a ground, or up to white or black when even those cannot. */
export function legible(color: Rgba, ground: Rgba, least: number): Rgba {
  const end = contrast(WHITE, ground) >= contrast(BLACK, ground) ? WHITE : BLACK;
  if (color[3] < 0.5) return end;
  for (let part = 0; part < 1; part += STEP) {
    const next = part ? (mix(color, end, part).map(Math.round) as Rgba) : ([...color.slice(0, 3), 1] as Rgba);
    if (contrast(next, ground) >= least) return next;
  }
  return end;
}
