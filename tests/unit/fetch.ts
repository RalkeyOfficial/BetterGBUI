import { vi } from 'vitest';

/** Replaces the network. Each call gets the answer for its path, or a 404. */
export function stubFetch(answers: Record<string, () => Response | Promise<Response>>) {
  const fetch = vi.fn((url: string, init?: RequestInit) => {
    const path = new URL(url).pathname.replace('/apiv13/', '');
    const answer = answers[path]?.() ?? new Response('{"_sErrorCode":"NOT_FOUND"}', { status: 404 });
    return new Promise<Response>((resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal!.reason));
      Promise.resolve(answer).then(resolve, reject);
    });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

export const json = (value: unknown, status = 200) => () => new Response(JSON.stringify(value), { status });
