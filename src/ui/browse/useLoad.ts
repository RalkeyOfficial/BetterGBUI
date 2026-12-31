import { type QueryKey, useQuery } from '@tanstack/vue-query';
import { computed, type Ref } from 'vue';
import { asks, queryClient } from '../../queries/client';

export interface Loaded<T> {
  /** Null until it is there. */
  data: Readonly<Ref<T | null>>;
  /** There is nothing to show. A refresh that fails leaves what is there. */
  failed: Readonly<Ref<boolean>>;
  error: Readonly<Ref<unknown>>;
  retry(): void;
}

/** One part of a page, which can fail and be tried again without the rest. With `always` it asks again each time it opens, while what is known shows. */
export function useLoad<T>(load: (signal: AbortSignal) => Promise<T>, key: () => QueryKey, wanted: () => boolean = () => true, always = false): Loaded<T> {
  const { data, error, isLoadingError, refetch } = useQuery<T>(() => ({ queryKey: key(), queryFn: asks(load), enabled: wanted(), ...(always && { refetchOnMount: 'always' as const }) }), queryClient);
  return { data: computed(() => data.value ?? null), failed: isLoadingError, error, retry: () => void refetch() };
}
