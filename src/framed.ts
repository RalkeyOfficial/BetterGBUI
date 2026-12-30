import { barSpace, sideSpace } from './ui/barSpace';

export const isGameBananaPage = (): boolean => document.querySelector('#PrimaryNav') !== null;

/** Resolves as soon as the page turns out to be GameBanana's, or false once it is complete and is not. */
export function waitForGameBananaPage(): Promise<boolean> {
  return new Promise((resolve) => {
    const finish = (found: boolean) => {
      observer.disconnect();
      document.removeEventListener('DOMContentLoaded', onReady);
      resolve(found);
    };
    const onReady = () => finish(isGameBananaPage());
    const observer = new MutationObserver(() => isGameBananaPage() && finish(true));
    if (document.readyState !== 'loading') return onReady();
    observer.observe(document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', onReady);
  });
}

function addStyle(css: string): () => void {
  const style = document.createElement('style');
  style.textContent = css;
  (document.head ?? document.documentElement).append(style);
  return () => style.remove();
}

/** Hides GameBanana's bars and makes room for ours. Returns the way to undo it. */
export function hideOriginalBars(): () => void {
  return addStyle(`
    #PrimaryNav, #SecondaryNav, #SiteMenu { display: none !important }
    ${barSpace('body:has(#PrimaryNav)')}`);
}

export const makeRoomForSections = (): (() => void) => addStyle(sideSpace);
