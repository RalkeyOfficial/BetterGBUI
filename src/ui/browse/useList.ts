import { type InfiniteData, keepPreviousData, type Query, type QueryFunctionContext, type QueryKey, useInfiniteQuery } from '@tanstack/vue-query';
import { computed, nextTick, type Ref, shallowRef, watch } from 'vue';
import { unique } from '../../api/entries';
import type { ListSource, Page, SectionCount } from '../../api/lists';
import { put, write } from '../../queries/changes';
import { FRESH, queryClient } from '../../queries/client';
import { cameBack, pagesToShow, rememberPages, useAddress } from '../views/router';
import type { Loaded } from './useLoad';

export type ListState = 'loading' | 'ready' | 'failed' | 'done';

export interface List<T> {
  items: Readonly<Ref<T[]>>;
  total: Readonly<Ref<number>>;
  sections: Readonly<Ref<SectionCount[]>>;
  state: Readonly<Ref<ListState>>;
  /** How many pages are on screen. */
  pages: Readonly<Ref<number>>;
  /** The items still belong to the previous order or filter. */
  stale: Readonly<Ref<boolean>>;
  error: Readonly<Ref<unknown>>;
  more(): void;
  retry(): void;
  /** Waits for a refresh that is under way. False when what is shown could not be made new. */
  settled(): Promise<boolean>;
  /** Asks for the first page again, while what is there stays. */
  reload(): void;
  /** Takes out an item that is no longer in the list. */
  drop(key: string | number): void;
  /** Puts an item on top. */
  add(item: T): void;
  /** Replaces the item with the same key. */
  change(item: T): void;
}

interface Item {
  key: string | number;
}
interface Ask {
  page: number;
  /** How many pages before it to read again, because items that left moved others to them. */
  back: number;
  /** How many had left by then. */
  left: number;
}
interface Known<T> extends Page<T> {
  /** What left it since it was read. */
  dropped?: (string | number)[];
  /** From `Ask`. */
  left?: number;
}
type Pages<T> = InfiniteData<Known<T>, Ask>;

const droppedFrom = <T>(pages: Known<T>[]) => pages.flatMap((page) => page.dropped ?? []);

function nextAsk<T>(last: Known<T>, pages: Known<T>[]): Ask | undefined {
  if (last.done) return undefined;
  const left = droppedFrom(pages).length;
  const perPage = Math.max(1, pages[0]!.items.length + (pages[0]!.dropped?.length ?? 0));
  return { page: pages.length + 1, back: Math.min(pages.length, Math.ceil((left - (last.left ?? 0)) / perPage)), left };
}

/** Leaves only the first page. */
function trim<T>(query: Query<Pages<T>>): void {
  const known = query.state.data;
  if (known && known.pages.length > 1) put(query, { pages: known.pages.slice(0, 1), pageParams: known.pageParams.slice(0, 1) });
}

/** Loads several pages at the same time, where TanStack would wait for each before the next. */
function loadTogether<T extends Item>(queryKey: QueryKey, load: ListSource<T>, count: number): void {
  let started: Promise<Known<T>>[] | undefined;
  const queryFn = ({ pageParam, signal }: QueryFunctionContext<QueryKey, Ask>) => {
    started ??= Array.from({ length: count }, (_, i) => load(i + 1, signal));
    // The first that fails is enough to know.
    for (const page of started) page.catch(() => {});
    return started[pageParam.page - 1]!;
  };
  queryClient
    .fetchInfiniteQuery({ queryKey, queryFn, initialPageParam: { page: 1, back: 0, left: 0 }, getNextPageParam: nextAsk<T>, pages: count, staleTime: 0 })
    .catch(() => {});
}

function usePages<T extends Item>(key: () => QueryKey, source: () => ListSource<T>, { open, enabled, placeholder, always }: { open?: () => void; enabled?: () => boolean; placeholder?: boolean; always?: boolean }) {
  const settings = () => {
    const load = source();
    const wanted = enabled?.() ?? true;
    const known = queryClient.getQueryCache().find<Pages<T>>({ queryKey: key() })?.state;
    const madeOld = known?.isInvalidated;
    const length = known?.data?.pages.length ?? 0;
    if (cameBack() && madeOld && wanted && !always && length > 1 && known!.fetchStatus === 'idle') loadTogether(key(), load, length);
    return {
      queryKey: key(),
      queryFn: async ({ pageParam: { page, back, left }, signal }: QueryFunctionContext<QueryKey, Ask>): Promise<Known<T>> => {
        const read = await Promise.all(Array.from({ length: back + 1 }, (_, i) => load(page - back + i, signal)));
        return { ...read[0]!, items: read.flatMap(({ items }) => items), done: read.some(({ done }) => done), left };
      },
      initialPageParam: { page: 1, back: 0, left: 0 },
      getNextPageParam: nextAsk<T>,
      enabled: wanted,
      ...(placeholder && { placeholderData: keepPreviousData }),
      ...(always && { refetchOnMount: 'always' as const }),
      // Back shows what was there, without asking for all of it again, unless something changed it.
      staleTime: cameBack() && !madeOld && !always ? ('static' as const) : FRESH,
    };
  };
  open?.();
  const options = shallowRef(settings());
  const settle = () => nextTick(() => (options.value = { ...options.value, staleTime: FRESH }));
  settle();
  watch([() => JSON.stringify(key()), () => enabled?.()], () => {
    open?.();
    options.value = settings();
    settle();
  });
  return useInfiniteQuery(options, queryClient);
}

const totalOf = <T>(pages: Known<T>[]) => pages.at(-1)?.total ?? 0;

/** A list that grows page by page and starts over when its key changes. The one list a page is about comes back as long as it was, others do not. With `always` it asks again each time it opens. */
export function useList<T extends Item>(key: () => QueryKey, source: () => ListSource<T>, comesBack = true, always = false): List<T> {
  const find = () => queryClient.getQueryCache().find<Pages<T>>({ queryKey: key() });
  const address = useAddress();
  let at: URL | null = null;
  /** Counts the times something was asked for, so only the last one says when it is done. */
  let turn = 0;
  const asking = shallowRef(false);

  const { data, error, isPlaceholderData, isFetchingNextPage, isFetchNextPageError, fetchNextPage, refetch } = usePages(key, source, {
    placeholder: true,
    always,
    open() {
      turn++;
      asking.value = false;
      const back = comesBack && cameBack() && at !== address.value;
      at = address.value;
      const query = find();
      const known = query?.state.data;
      const count = back ? pagesToShow() : 1;
      if (query && !back) trim(query);
      if (count > (known?.pages.length ?? 0) && count > 1 && !known?.pages.at(-1)!.done) loadTogether(key(), source(), count);
    },
  });

  const pages = computed(() => data.value?.pages ?? []);
  const shown = computed(() => (isPlaceholderData.value ? 0 : pages.value.length));
  if (comesBack) watch(shown, (count) => count && rememberPages(count), { immediate: true });

  const state = computed<ListState>(() => {
    if (asking.value || isFetchingNextPage.value || isPlaceholderData.value) return 'loading';
    if (!data.value) return error.value ? 'failed' : 'loading';
    if (isFetchNextPageError.value) return 'failed';
    return pages.value.at(-1)!.done ? 'done' : 'ready';
  });

  async function next(): Promise<void> {
    const mine = ++turn;
    asking.value = true;
    const query = find()!;
    const count = shown.value;
    // A refresh that is under way would end when the next page is asked for.
    if (query.state.fetchStatus !== 'idle') await query.promise?.catch(() => {});
    const { isInvalidated, dataUpdatedAt } = query.state;
    if (mine === turn && query.state.data?.pages.length === count) await fetchNextPage({ cancelRefetch: false });
    // The pages before it did not get newer.
    const now = query.state.data;
    if (now && now.pages.length > count) queryClient.setQueryData(query.queryKey, now, { updatedAt: dataUpdatedAt });
    if (isInvalidated) query.invalidate();
    if (mine === turn) asking.value = false;
  }

  async function edit(change: (pages: Known<T>[]) => Known<T>[]): Promise<void> {
    const query = find();
    if (!query) return;
    if (!query.state.data) await query.promise?.catch(() => {});
    const cut = query.state.fetchStatus !== 'idle' && !!query.state.fetchMeta?.fetchMore;
    await write<Pages<T>>(query.queryKey, (old) => ({ ...old, pages: change(old.pages) }));
    if (cut && find() === query) next();
  }
  const counted = (all: Known<T>[], more: number) => all.map((page, i) => (i === all.length - 1 ? { ...page, total: Math.max(0, page.total + more) } : page));

  return {
    items: computed(() => {
      const gone = new Set(droppedFrom(pages.value));
      // Things move up a page while someone reads, so a page can repeat a few of the one before.
      return unique(pages.value.flatMap((page) => page.items)).filter((item) => !gone.has(item.key));
    }),
    total: computed(() => totalOf(pages.value)),
    sections: computed(() => pages.value.findLast((page) => page.sections)?.sections ?? []),
    state,
    pages: shown,
    stale: isPlaceholderData,
    error,
    more: () => void (state.value === 'ready' && next()),
    retry: () => void (state.value === 'failed' && (data.value ? next() : refetch())),
    async settled() {
      const query = find();
      if (query && query.state.fetchStatus !== 'idle' && !query.state.fetchMeta?.fetchMore) {
        const worked = await query.promise?.then(() => true, () => false);
        if (!worked) return false;
      }
      return query?.state.status === 'success';
    },
    reload() {
      const query = find();
      if (query) trim(query);
      refetch();
    },
    drop: (gone) =>
      void edit((all) => {
        const from = all.findIndex((page) => page.items.some(({ key }) => key === gone));
        if (from < 0) return all;
        const left = all.map((page, i) => ({ ...page, items: page.items.filter(({ key }) => key !== gone), ...(i === from && { dropped: [...(page.dropped ?? []), gone] }) }));
        return counted(left, -1);
      }),
    add: (item) =>
      void edit((all) => {
        const [first, ...rest] = all;
        const more = all.some((page) => page.items.some(({ key }) => key === item.key)) ? 0 : 1;
        return counted([{ ...first!, items: [item, ...first!.items.filter(({ key }) => key !== item.key)] }, ...rest], more);
      }),
    change: (item) => void edit((all) => all.map((page) => ({ ...page, items: page.items.map((one) => (one.key === item.key ? item : one)) }))),
  };
}

/** The first page of a list, which can also be on screen as a list. */
export function useFirstPage<T extends Item>(key: () => QueryKey, source: () => ListSource<T>, wanted?: () => boolean): Loaded<Page<T>> {
  const { data, error, isLoadingError, refetch } = usePages(key, source, { enabled: wanted });
  return {
    data: computed(() => (data.value ? { ...data.value.pages[0]!, total: totalOf(data.value.pages) } : null)),
    failed: isLoadingError,
    error,
    retry: () => void refetch(),
  };
}
