import { shallowRef } from 'vue';
import { apiPatch } from '../api/client';
import { originalHref, showOriginal } from '../mode';
import { type Account, cachedAccount, loadAccount, rememberAccount } from '../session';

/** The visitor, shared by everything we draw. Null until the tab or the feed knows. */
export const account = shallowRef<Account | null>(cachedAccount());

let loading: Promise<Account> | undefined;

/** Asks the feed once per page, or again after it failed. */
export function refreshAccount(): Promise<Account> {
  loading ??= loadAccount(location.pathname).then((fresh) => (account.value = fresh));
  loading.catch(() => (loading = undefined));
  return loading;
}

/** Asks again, after something changed on the account. */
export function reloadAccount(): void {
  loading = undefined;
  refreshAccount().catch(() => {});
}

// Back can restore a page from before the visitor logged in or out.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) reloadAccount();
});

export function forgetDot(kind: keyof Account['unseen']): void {
  if (!account.value) return;
  account.value = { ...account.value, unseen: { ...account.value.unseen, [kind]: false } };
  rememberAccount(account.value);
}

/** Tells GameBanana that something was seen and takes our own dot away. Does nothing without a dot. */
export function markSeen(kind: keyof Account['unseen'], path: string, body?: object): void {
  if (!account.value?.unseen[kind]) return;
  forgetDot(kind);
  // If it fails, GameBanana shows the dot again on the next page.
  apiPatch(path, body).catch(() => {});
}

/** Shows GameBanana's own pages in this tab, starting with the one closest to this one. */
export function openOriginal(): void {
  showOriginal(sessionStorage);
  const href = originalHref(new URL(location.href), account.value);
  if (href === location.href) location.reload();
  else location.assign(href);
}
