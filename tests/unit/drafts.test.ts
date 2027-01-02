import { afterEach, expect, test, vi } from 'vitest';
import { draftsOf, dropDraft, keepDraft, readDraftOf, readDrafts } from '../../src/drafts';

// How drafts are kept is tested in the browser, because there is no IndexedDB here.
afterEach(() => vi.unstubAllGlobals());

const draft = { at: 5, sent: false, value: { title: 'Half a thought' } };
const fails = (happens: string) => () => {
  const request: Record<string, unknown> = { error: new Error('no') };
  queueMicrotask(() => (request[happens] as () => void)());
  return request;
};

test.each([
  ['is not there', undefined],
  ['throws', { open: () => { throw new Error('SecurityError'); } }],
  ['refuses', { open: fails('onerror') }],
])('a browser where the storage %s keeps nothing, and says so', async (_, storage) => {
  vi.stubGlobal('indexedDB', storage);
  expect(await keepDraft(1, 'Mod/7/Update', draft)).toBe(false);
  expect(await keepDraft(1, 'Mod/7/Update', null)).toBe(false);
  expect(await readDraftOf(1, 'Mod/7/Update')).toBeNull();
  expect(await draftsOf(1, 'New/')).toEqual([]);
  await expect(readDrafts(1, 'New/')).rejects.toThrow();
  expect(await dropDraft(1, 'New/k3f9x2ab')).toBe(false);
});
