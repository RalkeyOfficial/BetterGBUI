import { ORIGIN } from '../origin';
import type { NavLink } from './links';

// A parsed document is never shown and does not run scripts or load pictures.
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

/** What starts a new line, and so also ends a word. */
const BREAKS = /<(?:br|\/?(?:p|div|li|h[1-6]|blockquote|pre|tr|td))\b/gi;

/** GameBanana sends some texts as HTML. We only ever show their text. */
export const plainText = (html: string | undefined): string =>
  (parse((html ?? '').replace(BREAKS, ' $&')).body.textContent ?? '').replace(/\s+/g, ' ').trim();

/** A name, which can hold a "<" of its own. */
export function plainName(name: string | undefined): string {
  const given = name?.trim() ?? '';
  if (!/[<&]/.test(given)) return given;
  return plainText(/<\/?[a-z][^<>]*>/i.test(given) ? given : given.replaceAll('<', '&lt;')) || given;
}

export function linksIn(html: string | undefined): NavLink[] {
  return [...parse(html ?? '').querySelectorAll('a[href]')].flatMap((a) => {
    const href = a.getAttribute('href')!;
    if (!URL.canParse(href, ORIGIN)) return [];
    const url = new URL(href, ORIGIN);
    if (!/^https?:$/.test(url.protocol)) return [];
    const name = a.textContent?.trim() || a.querySelector('img')?.alt || url.host + url.pathname;
    return [{ name, href: url.href }];
  });
}

/** The first email address in it that is a link, without anything that would fill in the message. */
export function mailIn(html: string): string {
  const href = parse(html).querySelector('a[href^="mailto:"]')?.getAttribute('href') ?? '';
  return /^mailto:[^\s?@]+@[^\s?@]+/.exec(href)?.[0] ?? '';
}
