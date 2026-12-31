import { onScopeDispose, type Ref, shallowRef, watch } from 'vue';
import { type ListSource, type Page, type SectionCount } from '../../api/lists';
import { unique } from '../../api/entries';
import { pagesToShow, rememberPages } from '../views/router';

export type ListState = 'loading' | 'ready' | 'failed' | 'done';

export interface List<T> {
  items: Ref<T[]>;
  total: Ref<number>;
  sections: Ref<SectionCount[]>;
  state: Ref<ListState>;
  /** How many pages are on screen. */
  pages: Ref<number>;
  /** The items still belong to the previous order or filter. */
  stale: Ref<boolean>;
  error: Ref<unknown>;
  more(): void;
  retry(): void;
  /** Takes out an item that is no longer in the list. */
  drop(key: string | number): void;
}

/** A list that grows page by page and starts over when its key changes. The one list a page is about comes back as long as it was, others do not. */
export function useList<T extends { key: string | number }>(key: () => string, source: () => ListSource<T>, comesBack = true): List<T> {
  const items = shallowRef<T[]>([]);
  const total = shallowRef(0);
  const sections = shallowRef<SectionCount[]>([]);
  const state = shallowRef<ListState>('loading');
  const stale = shallowRef(false);
  const error = shallowRef<unknown>(null);
  let load: ListSource<T>;
  const shown = shallowRef(0);
  let turn = 0;
  let perPage = 0;
  const dropped = new Set<string | number>();
  /** How many items moved to a page that was already read, because others left. */
  let moved = 0;

  async function add(count: number) {
    const mine = turn;
    state.value = 'loading';
    const making = moved;
    const back = making ? Math.min(shown.value, Math.ceil(making / Math.max(1, perPage))) : 0;
    let pages: Page<T>[];
    try {
      pages = await Promise.all(Array.from({ length: back + count }, (_, i) => load(shown.value - back + i + 1)));
    } catch (reason) {
      if (mine !== turn) return;
      if (shown.value === 0) items.value = [];
      stale.value = false;
      error.value = reason;
      state.value = 'failed';
      return;
    }
    if (mine !== turn) return;
    // Things move up a page while someone reads, so the next page can repeat a few.
    const before = shown.value === 0 ? [] : items.value;
    if (shown.value === 0) perPage = pages[0]!.items.length;
    shown.value += count;
    moved -= making;
    items.value = [...before, ...unique(pages.flatMap((page) => page.items), before).filter((item) => !dropped.has(item.key))];
    total.value = pages[0]!.total;
    if (pages[0]!.sections) sections.value = pages[0]!.sections;
    stale.value = false;
    if (comesBack) rememberPages(shown.value);
    state.value = !moved && pages.some((page) => page.done) ? 'done' : 'ready';
  }

  function drop(key: string | number) {
    const left = items.value.filter((item) => item.key !== key);
    if (left.length === items.value.length) return;
    dropped.add(key);
    moved++;
    items.value = left;
    total.value = Math.max(0, total.value - 1);
  }

  function start(count: number) {
    turn++;
    shown.value = 0;
    moved = 0;
    dropped.clear();
    load = source();
    stale.value = items.value.length > 0;
    add(count);
  }

  watch(key, () => start(1));
  start(comesBack ? pagesToShow() : 1);
  onScopeDispose(() => turn++);

  return {
    items,
    total,
    sections,
    state,
    pages: shown,
    stale,
    error,
    more: () => void (state.value === 'ready' && add(1)),
    retry: () => void (state.value === 'failed' && add(1)),
    drop,
  };
}
