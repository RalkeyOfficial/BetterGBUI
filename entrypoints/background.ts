import { isGameBanana } from '../src/origin';
import type { CssRequest } from '../src/style/cssFiles';

const MOST = 1_000_000;

/** Reads a style file of GameBanana without the login. */
async function read(url: string): Promise<string | null> {
  if (!isGameBanana(url)) return null;
  const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(7000) });
  if (!response.ok || !isGameBanana(response.url) || !response.headers.get('content-type')?.startsWith('text/css')) return null;
  const text = await response.text();
  return text.length <= MOST ? text : null;
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message: Partial<CssRequest> | null, sender, answer) => {
    if (sender.id !== browser.runtime.id || typeof message?.readCss !== 'string') return;
    read(message.readCss).then(answer, () => answer(null));
    return true;
  });
});
