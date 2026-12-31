import { queryClient } from '../queries/client';
import { keys } from '../queries/keys';
import { apiGet } from './client';
import type { UiConfig } from './types';

/** Who is visiting, and what GameBanana's own page at this path looks like. What needs it at the same time shares one request, and an answer younger than `staleTime` is used again. */
export const loadConfig = (path: string, staleTime = 0): Promise<UiConfig> =>
  queryClient.fetchQuery({ queryKey: keys.config(path), queryFn: () => apiGet<UiConfig>(`Member/UiConfig?_sUrl=${encodeURIComponent(path)}`), staleTime });
