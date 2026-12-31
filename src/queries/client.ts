import { QueryClient } from '@tanstack/vue-query';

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
