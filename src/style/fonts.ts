import { safeAddress } from './address';
import { readCss } from './cssFiles';

export interface FontSource {
  family: string;
  weight: string;
  style: string;
  /** The characters it is for, or nothing for all. */
  range: string;
  url: string;
}

const MOST_FILES = 10;
const DEEPEST = 2;
// Members write these files themselves, so what they leave open may not make a pattern look for its end again and again.
const COMMENT = /\/\*[\s\S]*?(?:\*\/|$)/g;
const IMPORT = /@import\s+(?:url\(\s*([^\s()"']+)|(?:url\(\s*)?(?:"([^"]*)"|'([^']*)'))/gi;
const FACE = /@font-face\s*{([^{}]*)}/gi;
const SOURCE = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s()"']*))\s*\)/gi;
const addressIn = (match: RegExpMatchArray): string => match[1] ?? match[2] ?? match[3] ?? '';

const valueOf = (rules: string, name: string): string => new RegExp(`(?:^|[;\\s])${name}\\s*:\\s*([^;]+)`, 'i').exec(rules)?.[1]?.trim() ?? '';
const only = (value: string, pattern: RegExp, otherwise: string): string => (pattern.test(value) ? value : otherwise);
export const bare = (family: string): string => family.trim().replace(/^["']|["']$/g, '');

function toSource(rules: string, base: string): FontSource | null {
  const family = bare(valueOf(rules, 'font-family'));
  const url = [...rules.matchAll(SOURCE)]
    .map(addressIn)
    .filter((address) => !/\.(eot|svg)\b|^data:/i.test(address))
    .map((address) => safeAddress(address, base))
    .find(Boolean);
  if (!family || !url) return null;
  return {
    family,
    weight: only(valueOf(rules, 'font-weight'), /^(normal|bold|\d{1,4}( \d{1,4})?)$/, 'normal'),
    style: only(valueOf(rules, 'font-style'), /^(normal|italic)$/, 'normal'),
    range: only(valueOf(rules, 'unicode-range'), /^[U+\dA-F?,\s-]+$/i, ''),
    url,
  };
}

/** Where a style gets these fonts from, also through the styles it imports. */
export async function fontSources(style: string, families: string[], read = readCss): Promise<FontSource[]> {
  const wanted = new Set(families.map((f) => f.toLowerCase()));
  const seen = new Set<string>();
  const found: FontSource[] = [];
  let next = [style];
  for (let depth = 0; depth <= DEEPEST && next.length; depth++) {
    const now = [...new Set(next)].filter((url) => !seen.has(url)).slice(0, MOST_FILES - seen.size);
    now.forEach((url) => seen.add(url));
    next = [];
    const texts = await Promise.all(now.map(read));
    texts.forEach((text, i) => {
      const css = text.replace(COMMENT, '');
      next.push(...[...css.matchAll(IMPORT)].map((m) => safeAddress(addressIn(m), now[i])).filter(Boolean));
      found.push(...[...css.matchAll(FACE)].map((m) => toSource(m[1]!, now[i]!)).filter((f) => f !== null));
    });
  }
  return found.filter((f) => wanted.has(f.family.toLowerCase()));
}

/** The name we load a member's font under, so it can never take the place of one of ours. */
export const theirs = (family: string): string => `Their ${family}`;

/** Lets the page use these fonts, and gives the way to take them out again. */
export function loadFonts(sources: FontSource[]): () => void {
  const faces = sources.map(({ family, url, weight, style, range }) => {
    const face = new FontFace(theirs(family), `url(${JSON.stringify(url)})`, { weight, style, ...(range && { unicodeRange: range }) });
    document.fonts.add(face);
    return face;
  });
  return () => faces.forEach((face) => document.fonts.delete(face));
}
