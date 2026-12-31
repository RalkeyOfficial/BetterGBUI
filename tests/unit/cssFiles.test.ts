import { afterEach, expect, test, vi } from 'vitest';
import { readCss } from '../../src/style/cssFiles';

afterEach(() => vi.unstubAllGlobals());

test("in Firefox a style on another site is read with the page's own fetch, because the extension's may not go there", async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('NetworkError when attempting to fetch resource.')));
  const page = { fetch: vi.fn(async () => new Response('a { color: red }')) };
  vi.stubGlobal('content', page);
  expect(await readCss('https://fonts.example/a.css')).toBe('a { color: red }');
  expect(page.fetch).toHaveBeenCalledWith('https://fonts.example/a.css', expect.objectContaining({ credentials: 'omit' }));
});

test('without that, and when it fails, there is no text', async () => {
  vi.stubGlobal('fetch', async () => new Response('gone', { status: 404 }));
  expect(await readCss('https://fonts.example/a.css')).toBe('');
});

test('a style on another site that is far too long is not read', async () => {
  vi.stubGlobal('fetch', async () => new Response('a'.repeat(3_000_000)));
  expect(await readCss('https://fonts.example/a.css')).toBe('');
});
