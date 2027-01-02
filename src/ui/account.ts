import { shallowRef } from 'vue';
import { apiPatch } from '../api/client';
import { originalHref, showOriginal } from '../mode';
import { forgetOthers, madeOld } from '../queries/changes';
import { queryClient } from '../queries/client';
import { keys } from '../queries/keys';
import { tellTabs } from '../queries/tabs';
import { type Account, cachedAccount, lastVisitor, loadAccount, rememberAccount } from '../session';
import { leave } from './views/router';

/** The visitor, shared by everything we draw. Null until the tab or the feed knows. */
export const account = shallowRef<Account | null>(cachedAccount());

async function ask(): Promise<Account> {
  const before = account.value ?? lastVisitor();
  const fresh = await loadAccount(location.pathname);
  account.value = fresh;
  if (before && before.id !== fresh.id) {
    await forgetOthers();
    tellTabs([keys.account]);
  }
  return fresh;
}

/** Asks the feed once per page, or again after it failed. */
export const refreshAccount = (): Promise<Account> => queryClient.fetchQuery({ queryKey: keys.account, queryFn: ask, staleTime: Infinity, gcTime: Infinity });

/** Asks again, after something changed on the account. */
export async function reloadAccount(): Promise<void> {
  // An answer that is on its way can be from before the change.
  for (const queryKey of [keys.account, keys.config(location.pathname)]) await queryClient.getQueryCache().find({ queryKey, fetchStatus: 'fetching' })?.promise?.catch(() => {});
  await madeOld([keys.account]);
  await refreshAccount().catch(() => {});
}

// Back can restore a page from before the visitor logged in or out.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) reloadAccount();
});

export function forgetDot(kind: keyof Account['unseen']): void {
  if (!account.value) return;
  account.value = { ...account.value, unseen: { ...account.value.unseen, [kind]: false } };
  rememberAccount(account.value);
  queryClient.setQueryData(keys.account, account.value);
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
  leave(() => {
    showOriginal(sessionStorage);
    const href = originalHref(new URL(location.href), account.value);
    if (href === location.href) location.reload();
    else location.assign(href);
  });
}
