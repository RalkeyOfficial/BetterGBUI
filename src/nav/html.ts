import { gb } from '../origin';
import type { NavLink } from './links';

// A parsed document is never shown and does not run scripts or load pictures.
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

/** GameBanana sends some texts as HTML. We only ever show their text. */
export const plainText = (html: string | undefined): string =>
  (parse(html ?? '').body.textContent ?? '').replace(/\s+/g, ' ').trim();

export function linksIn(html: string | undefined): NavLink[] {
  return [...parse(html ?? '').querySelectorAll('a[href]')].flatMap((a) => {
    const url = new URL(gb(a.getAttribute('href')!));
    if (!/^https?:$/.test(url.protocol)) return [];
    const name = a.textContent?.trim() || a.querySelector('img')?.alt || url.host + url.pathname;
    return [{ name, href: url.href }];
  });
}
