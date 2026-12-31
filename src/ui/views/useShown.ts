import { hashKey, type QueryKey } from '@tanstack/vue-query';
import { nextTick, type Ref, shallowReactive, shallowRef, watch } from 'vue';
import { write } from '../../queries/changes';
import type { Loaded } from '../browse/useLoad';

interface Page {
  root: Readonly<Ref<HTMLElement | null>>;
  /** For another one than before. */
  opened(): void;
  failed(error: unknown): void;
}

/**
 * What a page is about. A refresh changes it in place, so its parts can keep it and follow what it says.
 * Another one is a new object, for which the parts are drawn anew.
 */
export function useShown<T extends object>(loaded: Loaded<T>, keyOf: (one: T) => QueryKey, page: Page) {
  const shown = shallowRef<T | null>(null);
  /** Whether "Loading" has the focus, which the title should then get. */
  const waiting = () => !!page.root.value && (page.root.value.getRootNode() as ShadowRoot).activeElement === page.root.value.querySelector('[data-focus]');

  /** What is known already shows at once, so call this when the page is ready for `opened`. */
  function start(): void {
    watch(
      loaded.data,
      (now) => {
        if (!now) return;
        if (shown.value && hashKey(keyOf(shown.value)) === hashKey(keyOf(now))) return void Object.assign(shown.value, now);
        const focus = waiting();
        shown.value = shallowReactive({ ...now });
        if (focus) nextTick(() => page.root.value?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true }));
        page.opened();
      },
      { immediate: true },
    );
    watch(loaded.failed, (failed) => failed && page.failed(loaded.error.value), { immediate: true });
  }

  /** Changes this one and what is remembered of it. On screen that is at once, so a second click sees it. */
  function change(one: T, patch: Partial<T>): void {
    Object.assign(one, patch);
    write<T>(keyOf(one), (old) => ({ ...old, ...patch }));
  }
  return { shown, start, change };
}
