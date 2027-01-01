import { safeAddress } from './address';
import { parseColor, writeColor } from './color';
import type { Values } from './measure';

/** A background that is safe to use, as values for our own CSS. */
export interface Paint {
  color: string;
  image: string;
  size: string;
  position: string;
  repeat: string;
}

/** Cuts a value at its commas, but not at those within brackets or quotes. */
function layersOf(value: string): string[] {
  const layers = [''];
  let depth = 0;
  let quoted = false;
  for (let i = 0; i < value.length; i++) {
    let char = value[i]!;
    if (char === '\\') char += value[++i] ?? '';
    else if (char === '"') quoted = !quoted;
    else if (!quoted && char === '(') depth++;
    else if (!quoted && char === ')') depth--;
    if (char === ',' && !quoted && !depth) layers.push('');
    else layers[layers.length - 1] += char;
  }
  return layers.map((layer) => layer.trim());
}

const ADDRESS = /^url\("((?:[^"\\]|\\.)*)"\)$/;
const GRADIENT = /^(repeating-)?(linear|radial|conic)-gradient\([\w\s(),.%/+-]*\)$/;
const WRITTEN_OUT = /^data:image\/[\w.+-]+[;,][^"\\\r\n]*$/;

function safeLayer(layer: string): string {
  if (GRADIENT.test(layer)) return layer;
  const address = ADDRESS.exec(layer)?.[1]?.replace(/\\(.)/g, '$1') ?? '';
  const written = address.replaceAll('"', '%22');
  const safe = WRITTEN_OUT.test(written) ? written : address.startsWith('data:') ? '' : safeAddress(address);
  return safe ? `url("${safe}")` : 'none';
}

/** The pictures and gradients of a background that may be shown, with `none` in place of every other one. */
export const safeImage = (value: string): string => layersOf(value).map(safeLayer).join(', ');

/** The same background as CSS for an element. */
export const cssOf = ({ color, image, size, position, repeat }: Paint): Record<string, string> => ({
  backgroundColor: color,
  backgroundImage: image,
  backgroundSize: size,
  backgroundPosition: position,
  backgroundRepeat: repeat,
});

const only = (value: string | undefined, otherwise: string): string => (/^[\w\s,.%()+-]+$/.test(value ?? '') && !/url|var|attr/i.test(value!) ? value! : otherwise);

export const toPaint = (values: Values): Paint => ({
  color: writeColor(parseColor(values.backgroundColor ?? '')),
  image: safeImage(values.backgroundImage ?? ''),
  size: only(values.backgroundSize, 'auto'),
  position: only(values.backgroundPosition, '0% 0%'),
  repeat: only(values.backgroundRepeat, 'repeat'),
});

const SHADOW = /^((?:rgba?|color)\([^()]*\))((?: -?[\d.]+px){2,4})( inset)?$/;
const FURTHEST = 8;
const BLURRIEST = 40;

/** A shadow that cannot reach over what is next to it. */
export function safeShadow(value: string): string {
  const layers = layersOf(value).flatMap((layer) => {
    const [, color, lengths, inset = ''] = SHADOW.exec(layer) ?? [];
    if (!color) return [];
    const kept = lengths!.trim().split(' ').map((length, i) => {
      const most = i === 2 ? BLURRIEST : FURTHEST;
      return `${Math.max(-most, Math.min(most, parseFloat(length)))}px`;
    });
    return `${writeColor(parseColor(color))} ${kept.join(' ')}${inset}`;
  });
  return layers.join(', ') || 'none';
}
