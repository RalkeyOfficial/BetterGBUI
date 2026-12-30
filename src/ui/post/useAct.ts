import { type Ref, shallowRef } from 'vue';
import { ApiError } from '../../api/client';
import { gb } from '../../origin';
import { account, refreshAccount } from '../account';

export interface Act {
  busy: Ref<boolean>;
  /** Why it did not work, in GameBanana's words if it gave any. */
  failed: Ref<string>;
  /** Tells whether it worked. */
  run(): Promise<boolean>;
}

/** Something a member does with one click. It runs once at a time, and sends guests to the login page. */
export function useAct(act: () => Promise<void>): Act {
  const busy = shallowRef(false);
  const failed = shallowRef('');

  async function run(): Promise<boolean> {
    if (busy.value) return false;
    busy.value = true;
    failed.value = '';
    try {
      if (!(account.value ?? (await refreshAccount())).loggedIn) {
        location.assign(gb('/members/account/login'));
        return false;
      }
      await act();
      return true;
    } catch (error) {
      failed.value = (error instanceof ApiError && error.reason) || 'GameBanana did not accept that. Try again in a moment.';
      return false;
    } finally {
      busy.value = false;
    }
  }
  return { busy, failed, run };
}
