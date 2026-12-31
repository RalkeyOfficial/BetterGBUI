import { QueryClient, type QueryKey } from '@tanstack/vue-query';

/** For this long an answer counts as fresh, so nothing is asked again. */
export const FRESH = 60_000;
/** What nobody looks at is forgotten after this long. */
export const KEPT = 600_000;

/** Everything GameBanana answered on this page, shared by the bar and the page below it. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: FRESH,
      gcTime: KEPT,
      // A failure should show at once, with a way to try again or the original page.
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      networkMode: 'always',
      shallow: true,
    },
    mutations: { networkMode: 'always' },
  },
});
queryClient.setQueryDefaults(['kept'], { staleTime: 'static', gcTime: Infinity });

/** Only what takes the signal is cancelled when nobody on screen wants it any more. */
export const asks =
  <T>(load: (signal: AbortSignal) => Promise<T>) =>
  (context: { signal: AbortSignal }): Promise<T> =>
    load.length ? load(context.signal) : (load as () => Promise<T>)();

/** Gives what is known, however old, and loads it otherwise. */
export const kept = <T>(queryKey: QueryKey, load: (signal: AbortSignal) => Promise<T>): Promise<T> => queryClient.fetchQuery({ queryKey, queryFn: asks(load), staleTime: 'static' });
