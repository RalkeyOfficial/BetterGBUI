import { onScopeDispose, type Ref, shallowRef, watch } from 'vue';

export interface Loaded<T> {
  data: Ref<T | null>;
  failed: Ref<boolean>;
  retry(): void;
}

/** One part of a page, which can fail and be tried again without the rest. Loads again when its key changes. */
export function useLoad<T>(load: () => Promise<T>, key: () => unknown = () => 0): Loaded<T> {
  const data = shallowRef<T | null>(null);
  const failed = shallowRef(false);
  let turn = 0;

  async function start() {
    const mine = ++turn;
    failed.value = false;
    try {
      const found = await load();
      if (mine === turn) data.value = found;
    } catch {
      if (mine === turn) failed.value = true;
    }
  }

  watch(key, () => {
    data.value = null;
    start();
  });
  start();
  onScopeDispose(() => turn++);
  return { data, failed, retry: () => void start() };
}
