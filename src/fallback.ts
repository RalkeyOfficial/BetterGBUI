import { fallBackOnce, originalHref } from './mode';
import { gb } from './origin';

/** Leaves for GameBanana's own version of this page. Back then skips the page that failed. */
export function openOriginalAfterFailure(visitor: { id: number | null } | null): void {
  const href = originalHref(new URL(location.href), visitor);
  try {
    fallBackOnce(href, sessionStorage);
    // Replacing an address with itself only scrolls when it has a hash.
    if (href === location.href) location.reload();
    else location.replace(href);
  } catch {
    // Without storage the original address would bring us right back here.
    location.replace(gb('/'));
  }
}

export const openLogin = (): void => location.replace(gb('/members/account/login'));

/** Brings GameBanana's bars back when ours is not there a while after the document is ready. */
export function watchBar(isShown: () => boolean, undo: () => void, ms = 3000): void {
  const check = () => {
    try {
      if (isShown()) return;
    } catch {
      // Then it is not shown.
    }
    undo();
  };
  const start = () => setTimeout(check, ms);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
