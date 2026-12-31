import { contrast as between, legible, parseColor } from '../style/color';

export const contrast = (one: string, two: string): number => between(parseColor(one), parseColor(two));

const BACKGROUND = '#1a1a1a';
const LEAST = 3;
/** For a page with the look of a member, where the colours around it do not help. */
const LEAST_DRESSED = 4.5;

/** A colour chosen by a member, moved towards white or black when it is hard to read on our background or on `ground`. */
export function readable(color: string, ground?: string): string {
  const [on, least] = [ground ?? BACKGROUND, ground ? LEAST_DRESSED : LEAST];
  if (contrast(color, on) >= least) return color;
  const better = legible(parseColor(color), parseColor(on), least);
  return `#${better.slice(0, 3).map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
}

/** The colour for text on a colour chosen by a member. */
export const textOn = (color: string): string => (contrast(color, '#ffffff') > contrast(color, '#111111') ? '#ffffff' : '#111111');
