import { afterEach, expect, test, vi } from 'vitest';
import { apiGet, apiPatch } from '../../src/api/client';
import { json, stubFetch } from './fetch';

afterEach(() => vi.unstubAllGlobals());

test('answers are parsed, with the visitor\'s own login', async () => {
  const fetch = stubFetch({ 'Member/UiConfig': json({ _bIsLoggedIn: true }) });
  expect(await apiGet('Member/UiConfig?_sUrl=%2Fmods')).toEqual({ _bIsLoggedIn: true });
  expect(fetch).toHaveBeenCalledWith(
    'https://gamebanana.com/apiv13/Member/UiConfig?_sUrl=%2Fmods',
    expect.objectContaining({ credentials: 'include' }),
  );
});

test('http errors carry their status', async () => {
  stubFetch({ x: json({}, 403) });
  await expect(apiGet('x')).rejects.toMatchObject({ kind: 'http', status: 403 });
});

test('a web page instead of data is a shape error', async () => {
  stubFetch({ x: () => new Response('<html>') });
  await expect(apiGet('x')).rejects.toMatchObject({ kind: 'shape' });
});

test('a connection that breaks while the answer is read is a network error', async () => {
  const json = (error: Error) => () => ({ ok: true, status: 200, json: () => Promise.reject(error) }) as unknown as Response;
  stubFetch({ x: json(new TypeError('network error')), y: json(new DOMException('', 'TimeoutError')) });
  await expect(apiGet('x')).rejects.toMatchObject({ kind: 'network' });
  await expect(apiGet('y')).rejects.toMatchObject({ kind: 'timeout' });
});

test('an error body is an error', async () => {
  stubFetch({ x: json({ _sErrorCode: 'NOPE' }) });
  await expect(apiGet('x')).rejects.toMatchObject({ kind: 'http', status: 200 });
});

test('no connection is a network error', async () => {
  stubFetch({ x: () => Promise.reject(new TypeError('Failed to fetch')) });
  await expect(apiGet('x')).rejects.toMatchObject({ kind: 'network' });
});

test('slow answers time out', async () => {
  stubFetch({ x: () => new Promise<Response>(() => {}) });
  await expect(apiGet('x', { timeoutMs: 20 })).rejects.toMatchObject({ kind: 'timeout' });
});

test('changes are sent as json', async () => {
  const fetch = stubFetch({ x: json({}) });
  await apiPatch('x', { _sPane: 'Messages' });
  const [, init] = fetch.mock.calls[0]!;
  expect(init).toMatchObject({ method: 'PATCH', body: '{"_sPane":"Messages"}', credentials: 'include' });
  expect(new Headers(init!.headers).get('content-type')).toBe('application/json');
});

test('five requests at most run at once, the rest wait their turn', async () => {
  let running = 0;
  let most = 0;
  const open: (() => void)[] = [];
  vi.stubGlobal('fetch', () => {
    most = Math.max(most, ++running);
    return new Promise((resolve) => open.push(() => (running--, resolve(new Response('{}')))));
  });
  const all = Array.from({ length: 12 }, (_, i) => apiGet(`Mod/${i}`));
  await vi.waitFor(() => expect(open).toHaveLength(5));
  while (open.length) {
    open.shift()!();
    await new Promise((resolve) => setTimeout(resolve));
  }
  await Promise.all(all);
  expect(most).toBe(5);
});

test('a request that fails makes room for the next', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
  const all = await Promise.allSettled(Array.from({ length: 8 }, () => apiGet('Mod/1')));
  expect(all.every((r) => r.status === 'rejected')).toBe(true);
});

/** Requests that stay open until the test closes them. */
function openRequests() {
  const open: { path: string; close: () => void }[] = [];
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    new Promise((resolve, reject) => {
      init.signal!.addEventListener('abort', () => reject(init.signal!.reason));
      open.push({ path: url.split('/apiv13/')[1]!, close: () => resolve(new Response('{}')) });
    }),
  );
  return open;
}

test('a request can be cancelled, which is not a failure of GameBanana', async () => {
  const open = openRequests();
  const control = new AbortController();
  const answer = apiGet('Mod/1', { signal: control.signal });
  await vi.waitFor(() => expect(open).toHaveLength(1));
  control.abort();
  await expect(answer).rejects.toBe(control.signal.reason);
  await expect(apiGet('Mod/2', { signal: control.signal })).rejects.toBe(control.signal.reason);
  expect(open).toHaveLength(1);
});

test('one that is cancelled while it waits for its turn is never sent, and takes no place', async () => {
  const open = openRequests();
  const waits = new AbortController();
  const runs = new AbortController();
  const settled = Promise.allSettled([
    apiGet('run/0', { signal: runs.signal }),
    ...[1, 2, 3, 4].map((i) => apiGet(`run/${i}`)),
    apiGet('cancelled', { signal: waits.signal }),
    apiGet('next'),
  ]);
  await vi.waitFor(() => expect(open).toHaveLength(5));
  waits.abort();
  runs.abort();
  await vi.waitFor(() => expect(open.map((one) => one.path)).toEqual(['run/0', 'run/1', 'run/2', 'run/3', 'run/4', 'next']));
  open.forEach((one) => one.close());
  await settled;
  // Every place is free again.
  const again = Promise.all([1, 2, 3, 4, 5].map((i) => apiGet(`again/${i}`)));
  await vi.waitFor(() => expect(open.filter((one) => one.path.startsWith('again'))).toHaveLength(5));
  open.forEach((one) => one.close());
  await again;
});
