import { isGameBanana } from '../origin';

/** An address out of a member's style that is fine to load, or nothing. */
export function safeAddress(value: string, base?: string): string {
  if (!URL.canParse(value, base)) return '';
  const url = new URL(value, base);
  if (isGameBanana(url.href)) return url.href;
  // Browsers do the same with pictures on a secure page.
  if (url.protocol === 'http:') url.protocol = 'https:';
  return url.protocol === 'https:' ? url.href : '';
}
