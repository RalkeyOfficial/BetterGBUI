import { pageFetch } from '../api/client';
import { isGameBanana } from '../origin';

/** What the content script asks of the background script. */
export interface CssRequest {
  readCss: string;
}

/** No style is longer than this, so what is may be anything. */
export const LONGEST_CSS = 1_000_000;

/** The text of a style file, or nothing. GameBanana's file servers do not let pages read theirs, so the background script does. */
export async function readCss(url: string): Promise<string> {
  try {
    if (isGameBanana(url)) return (await browser.runtime.sendMessage({ readCss: url } satisfies CssRequest)) || '';
    const response = await pageFetch(url, { credentials: 'omit', signal: AbortSignal.timeout(7000) });
    const text = response.ok ? await response.text() : '';
    return text.length <= LONGEST_CSS ? text : '';
  } catch {
    return '';
  }
}
