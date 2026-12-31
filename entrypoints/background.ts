import { isGameBanana } from '../src/origin';
import { type CssRequest, LONGEST_CSS } from '../src/style/cssFiles';

/** Reads a style file of GameBanana without the login. */
async function read(url: string): Promise<string | null> {
  if (!isGameBanana(url)) return null;
  const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(7000) });
  if (!response.ok || !isGameBanana(response.url) || !response.headers.get('content-type')?.startsWith('text/css')) return null;
  const text = await response.text();
  return text.length <= LONGEST_CSS ? text : null;
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message: Partial<CssRequest> | null, sender, answer) => {
    if (sender.id !== browser.runtime.id || typeof message?.readCss !== 'string') return;
    read(message.readCss).then(answer, () => answer(null));
    return true;
  });
});
