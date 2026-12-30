type Rgb = [number, number, number];

const parse = (hex: string): Rgb => {
  const full = hex.length === 4 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1);
  return [0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16)) as Rgb;
};
const write = (color: Rgb): string => `#${color.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

function light(color: Rgb): number {
  const [r, g, b] = color.map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(one: string, two: string): number {
  const [low, high] = [light(parse(one)), light(parse(two))].sort((a, b) => a - b) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

const BACKGROUND = '#1a1a1a';
const LEAST = 3;

/** A colour chosen by a member, made lighter when it is too dark to read on our background. */
export function readable(color: string): string {
  if (contrast(color, BACKGROUND) >= LEAST) return color;
  const from = parse(color);
  for (let part = 0.05; part < 1; part += 0.05) {
    const lighter = write(from.map((c) => c + (255 - c) * part) as Rgb);
    if (contrast(lighter, BACKGROUND) >= LEAST) return lighter;
  }
  return '#ffffff';
}

/** The colour for text on a colour chosen by a member. */
export const textOn = (color: string): string => (contrast(color, '#ffffff') > contrast(color, '#111111') ? '#ffffff' : '#111111');
