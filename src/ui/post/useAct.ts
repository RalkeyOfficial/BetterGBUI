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

/** Without a clear no, GameBanana may have done it all the same. */
function whyNot(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Try again in a moment.';
  if (error.reason) return error.reason;
  if (error.kind === 'http' && error.status! < 500) return 'GameBanana did not accept that. Try again in a moment.';
  return 'GameBanana gave no answer, so it may have worked. Check that before you try again.';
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
      failed.value = whyNot(error);
      return false;
    } finally {
      busy.value = false;
    }
  }
  return { busy, failed, run };
}
