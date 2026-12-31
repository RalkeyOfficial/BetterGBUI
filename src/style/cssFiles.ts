import { isGameBanana } from '../origin';

/** What the content script asks of the background script. */
export interface CssRequest {
  readCss: string;
}

/** The text of a style file, or nothing. GameBanana's file servers do not let pages read theirs, so the background script does. */
export async function readCss(url: string): Promise<string> {
  try {
    if (isGameBanana(url)) return (await browser.runtime.sendMessage({ readCss: url } satisfies CssRequest)) || '';
    const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(7000) });
    return response.ok ? await response.text() : '';
  } catch {
    return '';
  }
}
