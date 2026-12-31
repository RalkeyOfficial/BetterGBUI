import { flushPromises } from '@vue/test-utils';
import { effectScope, nextTick, ref } from 'vue';
import { afterEach, expect, test, vi } from 'vitest';
import type { ListSource } from '../../src/api/lists';
import { useList } from '../../src/ui/browse/useList';
import * as router from '../../src/ui/views/router';

interface Item { key: number }
const scope = effectScope();
afterEach(() => vi.restoreAllMocks());

/** A list of `last` pages with two items each, answered in the order the test wants. */
function setup(last = 3) {
  const key = ref('a');
  const calls: { key: string; page: number; answer: () => void; fail: () => void }[] = [];
  const source = (): ListSource<Item> => {
    const mine = key.value;
    return (page) =>
      new Promise((resolve, reject) => {
        const base = mine === 'a' ? 0 : 100;
        calls.push({
          key: mine,
          page,
          answer: () => resolve({ items: [{ key: base + page * 2 }, { key: base + page * 2 + 1 }], total: last * 2, done: page >= last }),
          fail: () => reject(new Error('down')),
        });
      });
  };
  const list = scope.run(() => useList(() => key.value, source))!;
  return { key, calls, list, keys: () => list.items.value.map((i) => i.key) };
}

test('loads page after page until the end', async () => {
  const { list, calls, keys } = setup(2);
  expect(list.state.value).toBe('loading');
  calls[0]!.answer();
  await flushPromises();
  expect(keys()).toEqual([2, 3]);
  expect(list.state.value).toBe('ready');
  list.more();
  list.more();
  expect(calls).toHaveLength(2);
  calls[1]!.answer();
  await flushPromises();
  expect(keys()).toEqual([2, 3, 4, 5]);
  expect(list.state.value).toBe('done');
  list.more();
  expect(calls).toHaveLength(2);
});

test('a slow answer to an earlier question is ignored', async () => {
  const { key, list, calls, keys } = setup();
  key.value = 'b';
  await nextTick();
  calls[1]!.answer();
  await flushPromises();
  calls[0]!.answer();
  await flushPromises();
  expect(keys()).toEqual([102, 103]);
  expect(list.state.value).toBe('ready');
});

test('a failed page keeps the others and can be tried again', async () => {
  const { list, calls, keys } = setup();
  calls[0]!.answer();
  await flushPromises();
  list.more();
  calls[1]!.fail();
  await flushPromises();
  expect(list.state.value).toBe('failed');
  expect(keys()).toEqual([2, 3]);
  list.more();
  expect(calls).toHaveLength(2);
  list.retry();
  expect(calls[2]!.page).toBe(2);
  calls[2]!.answer();
  await flushPromises();
  expect(keys()).toEqual([2, 3, 4, 5]);
});

test('coming back loads as many pages as before', async () => {
  vi.spyOn(router, 'pagesToShow').mockReturnValueOnce(2);
  const { calls, keys } = setup();
  expect(calls.map((c) => c.page)).toEqual([1, 2]);
  calls[1]!.answer();
  calls[0]!.answer();
  await flushPromises();
  expect(keys()).toEqual([2, 3, 4, 5]);
});

test('an item can leave the list, and nothing is skipped because the rest moved up', async () => {
  const { list, calls, keys } = setup(3);
  calls[0]!.answer();
  await flushPromises();
  list.drop(2);
  expect(keys()).toEqual([3]);
  expect(list.total.value).toBe(5);
  list.drop(2);
  expect(list.total.value).toBe(5);
  list.more();
  // The first page is asked for again, because something of the second is on it now.
  expect(calls.slice(1).map((c) => c.page)).toEqual([1, 2]);
  calls.slice(1).forEach((c) => c.answer());
  await flushPromises();
  // A late answer that still has it does not bring it back.
  expect(keys()).toEqual([3, 4, 5]);
  list.more();
  expect(calls.slice(3).map((c) => c.page)).toEqual([3]);
});
