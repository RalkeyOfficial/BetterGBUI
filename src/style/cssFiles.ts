import { isGameBanana } from '../origin';

/** What the content script asks of the background script. */
export interface CssRequest {
  readCss: string;
}

/** No style is longer than this, so what is may be anything. */
export const LONGEST_CSS = 1_000_000;

/** In Firefox the `fetch` of an extension cannot go to sites it has no permission for, but that of the page can. */
const pageFetch: typeof fetch = (...request) => ((globalThis as { content?: { fetch: typeof fetch } }).content ?? globalThis).fetch(...request);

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
