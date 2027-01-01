import { type QueryKey, useMutation } from '@tanstack/vue-query';
import { type Ref, shallowRef } from 'vue';
import { ApiError } from '../../api/client';
import { gb } from '../../origin';
import { madeOld } from '../../queries/changes';
import { queryClient } from '../../queries/client';
import { keys } from '../../queries/keys';
import { tellTabs } from '../../queries/tabs';
import { account, refreshAccount, reloadAccount } from '../account';

export interface Act {
  busy: Ref<boolean>;
  /** Why it did not work, in GameBanana's words if it gave any. */
  failed: Ref<string>;
  /** Tells whether it worked. */
  run(): Promise<boolean>;
}

/** Without a clear no, GameBanana may have done it all the same. */
export const refused = (error: unknown): boolean => error instanceof ApiError && (error.reason !== '' || (error.kind === 'http' && error.status! < 500));

function whyNot(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Try again in a moment.';
  if (error.reason) return error.reason;
  if (refused(error)) return 'GameBanana did not accept that. Try again in a moment.';
  return 'GameBanana gave no answer, so it may have worked. Check that before you try again.';
}

/**
 * Something a member does with one click. It runs once at a time, and sends guests to the login page.
 * `changes` tells what else shows it, from `after`, and gets the id of the visitor.
 */
export function useAct(act: () => Promise<void>, changes: (me: number) => QueryKey[] = () => []): Act {
  const busy = shallowRef(false);
  const failed = shallowRef('');
  const { mutateAsync } = useMutation(
    {
      mutationFn: act,
      onSettled: async (_, error) => {
        if (error && refused(error)) return;
        const old = changes(account.value!.id!);
        // Whether it worked can only be found out by asking again.
        await madeOld(error ? [[]] : old);
        tellTabs(old);
        if (old.includes(keys.account)) reloadAccount();
      },
    },
    queryClient,
  );

  async function run(): Promise<boolean> {
    // The state of a mutation arrives a moment later, when a second click can have come through.
    if (busy.value) return false;
    busy.value = true;
    failed.value = '';
    try {
      if (!(account.value ?? (await refreshAccount())).loggedIn) {
        location.assign(gb('/members/account/login'));
        return false;
      }
      await mutateAsync();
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
