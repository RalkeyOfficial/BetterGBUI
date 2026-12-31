import { textOn } from '../ui/readable';
import { BLACK, brightness, contrast, legible, mix, over, parseColor, type Rgba, WHITE, writeColor } from './color';
import { bare, theirs } from './fonts';
import type { Measured, Values } from './measure';
import { type Paint, safeShadow, toPaint } from './paint';

/** What our page takes over from the style of a member. */
export interface Dress {
  /** Our own variables, with the colours, frames and fonts of the member. */
  vars: Record<string, string>;
  light: boolean;
  /** The colour texts stand on. */
  ground: string;
  /** Behind the whole page. */
  page: Paint;
  /** Behind the boxes. */
  wrap: Paint;
  /** Above the head. */
  banner: Paint | null;
  /** Titles stand on a bar of their own colour. */
  bar: boolean;
  /** There is a picture behind the boxes. */
  pictured: boolean;
}

const TEXT = 7;
const OTHER = 4.5;
/** How far the colour of a button goes from that of its box. */
const FURTHEST = 0.2;
const WIDEST_FRAME = 5;
const ROUNDEST = 18;
/** How solid a box above a picture is at least. */
const SOLID = 0.86;
/** Behind a style that gives no colour itself. */
const DARK: Rgba = [12, 12, 14, 1];
const LIGHT: Rgba = [244, 244, 240, 1];

const STATUS = { '--danger': '#ff8f80', '--red': '#ff9c8f', '--green': '#9bd48b', '--blue': '#8fbfe8', '--orange': '#ffb98a', '--purple': '#cda6ee' };

// How GameBanana looks by itself.
const PATTERN = /^url\("data:image\/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs/;
const GROUNDS = ['rgb(19, 26, 32)', 'rgb(21, 29, 35)'];
const YELLOW = 'rgb(255, 224, 51)';
const GREY = 'rgb(226, 226, 226)';

const at = (values: Values, name: string): string => values[name] ?? '';
const colorOf = (values: Values, name = 'backgroundColor'): Rgba => parseColor(at(values, name));
const hasImage = (values: Values): boolean => at(values, 'backgroundImage') !== 'none';
const painted = (values: Values): boolean => colorOf(values)[3] > 0.02 || hasImage(values);
const isOwn = (values: Values): boolean => PATTERN.test(at(values, 'backgroundImage')) && GROUNDS.includes(at(values, 'backgroundColor'));
const px = (values: Values, name: string): number => parseFloat(at(values, name)) || 0;

const GENERIC = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[\w-]+|math|emoji)$/;
/** The fonts of a value as computed by the browser, without the general kinds and GameBanana's own. */
export const familiesOf = (value: string): string[] =>
  value.split(',').map(bare).filter((name) => /^[^"'\\;{}()]+$/.test(name) && !GENERIC.test(name) && name !== 'Open Sans');
/** Their fonts, and ours for as long as those are not there. */
const fontsOf = (values: Values): string =>
  [...familiesOf(at(values, 'fontFamily')).flatMap((name) => [`"${theirs(name)}"`, `"${name}"`]), 'Geist', 'system-ui', 'sans-serif'].join(', ');

const only = (value: string, allowed: string[], otherwise: string): string => (allowed.includes(value) ? value : otherwise);

function isUntouched(look: Measured, page: Values, framed: boolean): boolean {
  const behind = look.wrap.find(painted);
  return (
    isOwn(page) && (!behind || isOwn(behind)) && !framed && ![look.module, look.content, look.head].some(painted) &&
    at(look.link, 'color') === YELLOW && [look.text, look.h1].every((values) => at(values, 'color') === GREY) &&
    [look.h1, look.h2].every((values) => /^"?Open Sans/.test(at(values, 'fontFamily')))
  );
}

/** Turns the measured style of a member into the few things our page can take over. What could not be read is corrected. */
export function toDress(look: Measured): Dress | null {
  const page = painted(look.html) && hasImage(look.html) ? look.html : look.body;
  const { module } = look;
  const framed = at(module, 'borderTopStyle') !== 'none' && px(module, 'borderTopWidth') > 0;
  if (isUntouched(look, page, framed)) return null;

  const pictured = hasImage(page) && !isOwn(page);
  const wrap = look.wrap.find((values) => painted(values) && (!isOwn(values) || isOwn(page)));
  const wrapColor: Rgba = wrap ? colorOf(wrap) : [0, 0, 0, 0];
  const said = colorOf(look.text, 'color');

  // What a box looks like with everything that shines through it.
  const floor = brightness(said) > 0.18 ? DARK : LIGHT;
  const behind = over(colorOf(page), floor);
  const layer = over(wrapColor, pictured ? floor : behind);
  const box = colorOf(look.content)[3] > 0.5 ? look.content : module;
  const gradient = (at(box, 'backgroundImage').match(/rgba?\([^()]+\)/g) ?? []).map(parseColor).find((color) => color[3] > 0.5);
  const boxColor = gradient ?? colorOf(box);
  const ground = over(boxColor, layer);
  const solid = 1 - (1 - wrapColor[3]) * (1 - boxColor[3]);
  const panel: Rgba = [ground[0], ground[1], ground[2], pictured ? Math.max(SOLID, solid) : 1];

  const text = legible(said, ground, TEXT);
  const accent = legible(colorOf(look.link, 'color'), ground, OTHER);
  const title = colorOf(look.h2, 'color');
  const name = colorOf(look.h1, 'color');
  const barColor = colorOf(look.h2);
  const bar = barColor[3] > 0.6 && contrast(barColor, ground) > 1.4 ? over(barColor, ground) : null;
  /** A little beside the colour of the box, on the side where the text can still be read. */
  const away = contrast(text, mix(ground, text, FURTHEST)) >= OTHER ? text : contrast(text, WHITE) > contrast(text, BLACK) ? WHITE : BLACK;
  const towards = (part: number) => mix(ground, away, part);
  const beside = (part: number) => writeColor(towards(part));
  // The harder of the two to read on.
  const under = contrast(text, towards(0.12)) < contrast(text, ground) ? towards(0.12) : ground;
  const frame = framed
    ? `${Math.min(WIDEST_FRAME, px(module, 'borderTopWidth'))}px ${only(at(module, 'borderTopStyle'), ['solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset'], 'solid')} ${writeColor(colorOf(module, 'borderTopColor'))}`
    : `1px solid ${writeColor(mix(ground, text, 0.16))}`;

  const banner = toPaint(look.head);
  return {
    vars: {
      '--text': writeColor(text),
      '--muted': writeColor(legible(mix(text, ground, 0.32), under, OTHER)),
      '--bright': writeColor(text),
      '--dim': writeColor(text),
      '--accent': writeColor(accent),
      '--accent-hover': writeColor(mix(accent, text, 0.2)),
      '--on-accent': textOn(writeColor(accent)),
      ...Object.fromEntries(Object.entries(STATUS).map(([key, color]) => [key, writeColor(legible(parseColor(color), ground, OTHER))])),
      '--bg': writeColor(ground),
      '--card': beside(0.06),
      '--hover': beside(0.08),
      '--raised': beside(0.12),
      '--lift': beside(0.2),
      '--over': beside(0.17),
      '--line': writeColor(mix(ground, text, 0.22)),
      '--sunk': beside(0.12),
      '--tint': writeColor(mix(ground, accent, 0.2)),
      '--notice': writeColor(mix(ground, accent, 0.15)),
      '--notice-bad': writeColor(mix(ground, parseColor(STATUS['--danger']), 0.15)),
      '--panel': writeColor(panel),
      '--frame': frame,
      '--corner': `${Math.min(ROUNDEST, px(module, 'borderTopLeftRadius') || 4)}px`,
      '--shadow': safeShadow(at(module, 'boxShadow')),
      '--heading': writeColor(legible(title, bar ?? ground, OTHER)),
      ...(bar && { '--heading-bar': writeColor(bar) }),
      '--heading-font': fontsOf(look.h2),
      '--heading-case': only(at(look.h2, 'textTransform'), ['uppercase', 'lowercase', 'capitalize'], 'none'),
      // A name drawn with a gradient has no colour itself.
      '--name': writeColor(legible(name[3] < 0.5 ? title : name, ground, OTHER)),
      '--name-font': fontsOf(look.h1),
      '--name-shadow': safeShadow(at(look.h1, 'textShadow')),
    },
    light: contrast(ground, BLACK) > contrast(ground, WHITE),
    ground: writeColor(ground),
    page: { ...toPaint(page), color: writeColor(behind) },
    wrap: wrap && !isOwn(wrap) ? toPaint(wrap) : { ...toPaint({}), color: writeColor([layer[0], layer[1], layer[2], wrapColor[3]]) },
    banner: banner.image.includes('url(') && !isOwn(look.head) ? banner : null,
    bar: Boolean(bar),
    pictured,
  };
}
