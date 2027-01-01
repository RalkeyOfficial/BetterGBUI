import { watch } from 'vue';
import type { List } from './useList';

/** Only the first answer decides whether there is a page at all. Later the list itself says that it failed. */
export function firstAnswer({ state, error }: List<any>, ready: () => void, failed: (error: unknown) => void): void {
  let settled = false;
  watch(
    state,
    (now) => {
      if (now === 'loading' || settled) return;
      settled = true;
      if (now === 'failed') failed(error.value);
      else ready();
    },
    { immediate: true },
  );
}
