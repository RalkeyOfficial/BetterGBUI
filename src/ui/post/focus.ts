import { nextTick, type Ref, watch } from 'vue';

const focusIn = (near: Element) => (near.getRootNode() as ShadowRoot).activeElement as HTMLElement | null;

/** Whether nothing on the page has the focus, or only something that was turned off meanwhile. */
export function unfocused(near: Element): boolean {
  const now = focusIn(near);
  return now ? now.matches(':disabled') : document.activeElement === document.body;
}

/**
 * Keeps the focus in a list whose rows, marked with `data-row`, move, go away or are off for a moment. `moved` is what the rows follow.
 * Gives a function that puts the focus on `part` of a row, until `until` is done and unless someone goes elsewhere.
 */
export function useRowFocus(root: Readonly<Ref<HTMLElement | null>>, moved: () => unknown) {
  const rows = () => [...root.value!.querySelectorAll<HTMLElement>('[data-row]')];
  let held: { key: string; part: string; at: number; still: boolean } | null = null;

  function refocus(): void {
    if (!held || !root.value || !unfocused(root.value)) return;
    const { key, part, at, still } = held;
    const all = rows();
    const row = all.find(({ dataset }) => dataset.row === key);
    // When it is gone, the one that took its place.
    const to = row ? row.querySelector<HTMLElement>(part) : (all[Math.min(at, all.length - 1)] ?? root.value).querySelector<HTMLElement>('input, button');
    to?.focus({ preventScroll: still });
  }

  /** What moves to another place loses the focus, also while someone types in it. */
  let before: HTMLElement | null = null;
  watch(moved, () => (before = root.value && focusIn(root.value)));
  watch(moved, () => {
    if (before?.isConnected && unfocused(before)) before.focus({ preventScroll: true });
    refocus();
  }, { flush: 'post' });

  return async (row: number, part: string, until?: Promise<unknown>): Promise<void> => {
    const key = String(row);
    // Only the keyboard takes the page along.
    const mine = { key, part, at: rows().findIndex(({ dataset }) => dataset.row === key), still: !focusIn(root.value!)?.matches(':focus-visible') };
    held = mine;
    await until;
    await nextTick();
    if (held !== mine) return;
    refocus();
    held = null;
  };
}
