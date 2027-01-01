import { readCss } from './cssFiles';
import type { Colors } from './colors';
import { type Kind, skeleton } from './skeleton';

const PROPS = [
  ...['backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat'],
  ...['color', 'fontFamily', 'textTransform', 'textShadow'],
  ...['borderTopWidth', 'borderTopStyle', 'borderTopColor', 'borderTopLeftRadius', 'boxShadow'],
] as const;
/** What the browser made of the styles for one element. */
export type Values = Record<string, string>;

const PLACES = {
  html: 'html',
  body: 'body',
  head: '#Headline',
  h1: 'h1',
  h2: '#CoreStatsModule h2',
  module: '#CoreStatsModule',
  content: '#CoreStatsModule .Content',
  link: '#SubFeedModule .Content a',
  text: '#CoreStatsModule .Content p',
} as const;
/** What is around the boxes, from the outside in. */
const AROUND = ['#BodyWrapper', '#MainContent', '#MainContentWrapper', '#ContentGrid', 'row', 'column'];

export type Measured = Record<keyof typeof PLACES, Values> & { wrap: Values[] };

const LONGEST = 7000;
/** After this long without an answer a style is asked for once more. */
const STUCK = 2500;

function valuesOf(page: Document, selector: string): Values {
  const style = page.defaultView!.getComputedStyle(page.querySelector(selector)!);
  return Object.fromEntries(PROPS.map((name) => [name, style[name as keyof CSSStyleDeclaration] as string]));
}

/**
 * Adds the member's style last. Tells whether there was one, also when something it imports is missing.
 * While an import is on its way browsers apply nothing of it, so then there is nothing to read.
 */
async function addStyle(page: Document, href: string, limit: Promise<void>): Promise<boolean> {
  const ask = (address: string) =>
    new Promise<'loaded' | 'failed'>((resolve) => {
      const link = page.createElement('link');
      link.rel = 'stylesheet';
      link.href = address;
      link.onload = () => resolve('loaded');
      link.onerror = () => resolve('failed');
      page.head.append(link);
    });
  // What is not drawn has no colours to change slowly from, so everything is read as it ends up.
  page.documentElement.style.setProperty('display', 'none', 'important');
  // Chromium sometimes never finishes a style with imports, also when asked again, unless the address differs.
  const again = new URL(href);
  again.searchParams.set('again', '1');
  let timer: ReturnType<typeof setTimeout>;
  const second = new Promise<'loaded' | 'failed'>((resolve) => (timer = setTimeout(() => ask(again.href).then(resolve), STUCK)));
  const end = await Promise.race([ask(href), second, limit]);
  clearTimeout(timer!);
  page.documentElement.style.removeProperty('display');
  return end === 'loaded' || (end === 'failed' && (await readCss(href)) !== '');
}

/** Lets the browser apply a style and simple colours to an empty copy of GameBanana's page, and reads the result. Null when the style did not arrive. */
export async function measureStyle(gameBananaCss: string[], kind: Kind, style: string, colors: Colors): Promise<Measured | null> {
  const frame = document.createElement('iframe');
  // Styles are made for a desktop window, also when this one is that of a phone.
  frame.style.cssText = 'position: fixed; left: -3000px; top: 0; width: 1440px; height: 1000px; border: 0; visibility: hidden';
  frame.setAttribute('sandbox', 'allow-same-origin');
  frame.setAttribute('aria-hidden', 'true');
  frame.inert = true;
  frame.srcdoc = skeleton(gameBananaCss, kind);
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<void>((resolve) => (timer = setTimeout(resolve, LONGEST)));
  try {
    const ready = new Promise<void>((resolve) => (frame.onload = () => resolve()));
    document.body.append(frame);
    await Promise.race([ready, limit]);
    const page = frame.contentDocument!;
    for (const [name, color] of Object.entries(colors)) page.documentElement.style.setProperty(`--${name}`, color);
    if (style && !(await addStyle(page, style, limit))) return null;
    const one = Object.fromEntries(Object.entries(PLACES).map(([name, selector]) => [name, valuesOf(page, selector)]));
    return { ...one, wrap: AROUND.map((selector) => valuesOf(page, selector)) } as Measured;
  } catch {
    return null;
  } finally {
    clearTimeout(timer!);
    frame.remove();
  }
}
