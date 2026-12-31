import { type QueryKey, useQuery } from '@tanstack/vue-query';
import { computed, type Ref } from 'vue';
import { asks, queryClient } from '../../queries/client';

export interface Loaded<T> {
  /** Null until it is there. */
  data: Readonly<Ref<T | null>>;
  /** There is nothing to show. A refresh that fails leaves what is there. */
  failed: Readonly<Ref<boolean>>;
  retry(): void;
}

/** One part of a page, which can fail and be tried again without the rest. */
export function useLoad<T>(load: (signal: AbortSignal) => Promise<T>, key: () => QueryKey, wanted: () => boolean = () => true): Loaded<T> {
  const { data, isLoadingError, refetch } = useQuery<T>(() => ({ queryKey: key(), queryFn: asks(load), enabled: wanted() }), queryClient);
  return { data: computed(() => data.value ?? null), failed: isLoadingError, retry: () => void refetch() };
}
