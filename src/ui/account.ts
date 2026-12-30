import { shallowRef } from 'vue';
import { type Account, cachedAccount, loadAccount } from '../session';

/** The visitor, shared by everything we draw. Null until the tab or the feed knows. */
export const account = shallowRef<Account | null>(cachedAccount());

let loading: Promise<Account> | undefined;

/** Asks the feed once per page. */
export function refreshAccount(): Promise<Account> {
  loading ??= loadAccount(location.pathname).then((fresh) => (account.value = fresh));
  return loading;
}
