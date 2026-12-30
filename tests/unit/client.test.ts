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
  await expect(apiGet('x', 20)).rejects.toMatchObject({ kind: 'timeout' });
});

test('changes are sent as json', async () => {
  const fetch = stubFetch({ x: json({}) });
  await apiPatch('x', { _sPane: 'Messages' });
  const [, init] = fetch.mock.calls[0]!;
  expect(init).toMatchObject({ method: 'PATCH', body: '{"_sPane":"Messages"}', credentials: 'include' });
  expect(new Headers(init!.headers).get('content-type')).toBe('application/json');
});
