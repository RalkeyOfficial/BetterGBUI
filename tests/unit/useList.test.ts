import { flushPromises } from '@vue/test-utils';
import { effectScope, nextTick, ref } from 'vue';
import { afterEach, expect, test, vi } from 'vitest';
import type { ListSource } from '../../src/api/lists';
import { madeOld } from '../../src/queries/changes';
import { queryClient } from '../../src/queries/client';
import { useFirstPage, useList } from '../../src/ui/browse/useList';
import * as router from '../../src/ui/views/router';

interface Item { key: number; name?: string }
let scopes: ReturnType<typeof effectScope>[] = [];
afterEach(() => {
  scopes.forEach((scope) => scope.stop());
  scopes = [];
  queryClient.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
/** The visitor came with Back, to a list of this length. */
function comeBack(pages: number) {
  vi.spyOn(router, 'cameBack').mockReturnValue(true);
  vi.spyOn(router, 'pagesToShow').mockReturnValue(pages);
}

/** A list of `last` pages with two items each, answered in the order the test wants. */
function setup(last = 3, comesBack = true) {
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
  const scope = effectScope();
  scopes.push(scope);
  const list = scope.run(() => useList(() => ['test', key.value], source, comesBack))!;
  /** Answers what is asked for, and what comes after it. */
  const answer = async (from = 0) => {
    calls.slice(from).forEach((c) => c.answer());
    await flushPromises();
  };
  return { key, calls, list, answer, keys: () => list.items.value.map((i) => i.key), leave: () => scope.stop() };
}
/** Reads this many pages and leaves. */
async function read(pages: number, last = 3) {
  const list = setup(last);
  await list.answer();
  for (let n = 1; n < pages; n++) {
    list.list.more();
    await list.answer(n);
  }
  list.leave();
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
  comeBack(2);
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
  await flushPromises();
  expect(keys()).toEqual([3]);
  expect(list.total.value).toBe(5);
  list.drop(2);
  await flushPromises();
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

test('a list that is known shows at once and asks nothing', async () => {
  await read(1);
  const { list, calls, keys } = setup();
  expect(keys()).toEqual([2, 3]);
  expect([list.state.value, list.stale.value, list.total.value, list.pages.value]).toEqual(['ready', false, 6, 1]);
  await flushPromises();
  expect(calls).toHaveLength(0);
});

test('from a link it starts at its first page, and only that is refreshed when it is old', async () => {
  await read(3);
  expect(setup().keys()).toEqual([2, 3]);
  scopes.pop()!.stop();
  await read(2);
  await madeOld([['test']]);
  const { calls, keys, list, answer } = setup();
  expect(keys()).toEqual([2, 3]);
  await flushPromises();
  expect(calls.map((c) => c.page)).toEqual([1]);
  expect(list.state.value).toBe('ready');
  await answer();
  expect(calls).toHaveLength(1);
});

test('Back shows all of it from memory and asks nothing, also after a while', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  await read(3);
  vi.setSystemTime(Date.now() + 5 * 60_000);
  comeBack(3);
  const remember = vi.spyOn(router, 'rememberPages');
  const { list, calls, keys } = setup();
  expect(keys()).toEqual([2, 3, 4, 5, 6, 7]);
  expect(list.state.value).toBe('done');
  expect(remember).toHaveBeenLastCalledWith(3);
  await flushPromises();
  expect(calls).toHaveLength(0);
});

test('Back to a list that a change made old shows it, and asks all its pages again together', async () => {
  await read(3);
  await madeOld([['test']]);
  comeBack(3);
  const { list, calls, keys, answer } = setup();
  expect(keys()).toEqual([2, 3, 4, 5, 6, 7]);
  await flushPromises();
  expect(calls.map((c) => c.page)).toEqual([1, 2, 3]);
  await answer();
  expect(calls).toHaveLength(3);
  expect(keys()).toEqual([2, 3, 4, 5, 6, 7]);
  expect(list.state.value).toBe('done');
});

test('Back to a list below the one a page is about asks it again when a change made it old', async () => {
  await read(3);
  await madeOld([['test']]);
  comeBack(3);
  const { calls, keys } = setup(3, false);
  expect(keys()).toEqual([2, 3]);
  await flushPromises();
  expect(calls.map((c) => c.page)).toEqual([1]);
});

test('the number of a long list that a change made old asks its pages together too', async () => {
  await read(3);
  await madeOld([['test']]);
  comeBack(3);
  const { calls, answer } = setup();
  const scope = effectScope();
  scopes.push(scope);
  scope.run(() => useFirstPage(() => ['test', 'a'], () => () => Promise.reject(new Error('not this one'))));
  await answer();
  expect(calls.map((c) => c.page)).toEqual([1, 2, 3]);
});

test('Back to a list that was opened anew in between makes it as long as it was', async () => {
  await read(1);
  comeBack(3);
  const { calls, keys, answer } = setup();
  expect(keys()).toEqual([2, 3]);
  expect(calls.map((c) => c.page)).toEqual([1, 2, 3]);
  await answer();
  expect(keys()).toEqual([2, 3, 4, 5, 6, 7]);
  expect(calls).toHaveLength(3);
});

test('a list within a page starts at its first page after Back too', async () => {
  await read(2);
  comeBack(2);
  const remember = vi.spyOn(router, 'rememberPages');
  expect(setup(3, false).keys()).toEqual([2, 3]);
  expect(remember).not.toHaveBeenCalled();
});

test('a refresh that fails changes nothing', async () => {
  await read(1);
  await madeOld([['test']]);
  const { list, calls, keys } = setup();
  await flushPromises();
  calls[0]!.fail();
  await flushPromises();
  expect(keys()).toEqual([2, 3]);
  expect(list.state.value).toBe('ready');
});

test('the next page waits for a refresh instead of ending it', async () => {
  await read(1);
  await madeOld([['test']]);
  const { list, calls, keys, answer } = setup();
  await flushPromises();
  list.more();
  expect(list.state.value).toBe('loading');
  expect(calls).toHaveLength(1);
  await answer();
  expect(calls.map((c) => c.page)).toEqual([1, 2]);
  await answer(1);
  expect(keys()).toEqual([2, 3, 4, 5]);
});

test('what left stays away when the list is opened again, and nothing after it is skipped', async () => {
  const first = setup();
  await first.answer();
  first.list.drop(3);
  await flushPromises();
  first.leave();
  const { list, calls, keys, answer } = setup();
  expect(keys()).toEqual([2]);
  list.more();
  expect(calls.map((c) => c.page)).toEqual([1, 2]);
  await answer();
  expect(keys()).toEqual([2, 4, 5]);
});

test('what leaves while the next page is on its way does not come back, and that page still comes', async () => {
  const { list, calls, keys, answer } = setup();
  await answer();
  list.more();
  list.drop(2);
  await flushPromises();
  expect(keys()).toEqual([3]);
  await answer(1);
  expect(keys()).toEqual([3, 4, 5]);
  expect(list.state.value).toBe('ready');
  expect(calls.length).toBeGreaterThan(2);
});

test('something can be put on top and be changed, and stays so', async () => {
  const first = setup();
  await first.answer();
  first.list.add({ key: 50 });
  first.list.change({ key: 3, name: 'new' });
  await flushPromises();
  expect(first.list.total.value).toBe(7);
  first.leave();
  expect(setup().list.items.value).toEqual([{ key: 50 }, { key: 2 }, { key: 3, name: 'new' }]);
});

test('what is put on top while the list has it already is not counted twice', async () => {
  const { list, answer, keys } = setup();
  list.add({ key: 3 });
  await answer();
  expect(keys()).toEqual([3, 2]);
  expect(list.total.value).toBe(6);
});

test('asking again gives the first page and leaves what is there until then', async () => {
  const { calls, list, answer, keys } = setup();
  await answer();
  list.more();
  await answer(1);
  list.reload();
  await flushPromises();
  expect(keys()).toEqual([2, 3]);
  expect(calls.map((c) => c.page)).toEqual([1, 2, 1]);
  await answer(2);
  expect(list.state.value).toBe('ready');
  expect(calls).toHaveLength(3);
});

test('another order shows the old one until it is there, and a known one at once', async () => {
  const { key, list, calls, keys, answer } = setup();
  await answer();
  key.value = 'b';
  await nextTick();
  expect([keys(), list.stale.value, list.state.value]).toEqual([[2, 3], true, 'loading']);
  await answer(1);
  expect([keys(), list.stale.value, list.state.value]).toEqual([[102, 103], false, 'ready']);
  key.value = 'a';
  await nextTick();
  expect([keys(), list.stale.value, list.state.value]).toEqual([[2, 3], false, 'ready']);
  expect(calls).toHaveLength(2);
});

test('leaving cancels what was asked for', async () => {
  let signal: AbortSignal | undefined;
  const scope = effectScope();
  scope.run(() => useList<Item>(() => ['test'], () => (_, given) => new Promise(() => (signal = given))));
  expect(signal!.aborted).toBe(false);
  scope.stop();
  expect(signal!.aborted).toBe(true);
});

test('the first page can be read without changing the list', async () => {
  await read(3);
  const { calls, list } = setup();
  await flushPromises();
  list.more();
  await flushPromises();
  calls.forEach((c) => c.answer());
  await flushPromises();
  const scope = effectScope();
  scopes.push(scope);
  const load = vi.fn();
  const first = scope.run(() => useFirstPage<Item>(() => ['test', 'a'], () => load, () => true))!;
  expect(first.data.value).toMatchObject({ total: 6, items: [{ key: 2 }, { key: 3 }] });
  expect(list.pages.value).toBe(2);
  expect(load).not.toHaveBeenCalled();
});

test('a first page says when it fails, and is not asked for when it is not wanted', async () => {
  const scope = effectScope();
  scopes.push(scope);
  const wanted = ref(false);
  const load = vi.fn(() => Promise.reject(new Error('down')));
  const first = scope.run(() => useFirstPage<Item>(() => ['test'], () => load, () => wanted.value))!;
  await flushPromises();
  expect([first.data.value, first.failed.value, load.mock.calls.length]).toEqual([null, false, 0]);
  wanted.value = true;
  await flushPromises();
  expect([first.data.value, first.failed.value, load.mock.calls.length]).toEqual([null, true, 1]);
});

test('the next page does not make the ones before it newer', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const first = setup();
  await first.answer();
  vi.setSystemTime(Date.now() + 50_000);
  first.list.more();
  await first.answer(1);
  expect(first.keys()).toEqual([2, 3, 4, 5]);
  expect(first.list.state.value).toBe('ready');
  first.leave();
  vi.setSystemTime(Date.now() + 20_000);
  const { calls } = setup();
  await flushPromises();
  expect(calls.map((c) => c.page)).toEqual([1]);
});

test('a refresh that is under way can be waited for', async () => {
  await read(1);
  await madeOld([['test']]);
  const { list, calls } = setup();
  await flushPromises();
  let worked: boolean | undefined;
  list.settled().then((answer) => (worked = answer));
  await flushPromises();
  expect(worked).toBeUndefined();
  calls[0]!.fail();
  await flushPromises();
  expect(worked).toBe(false);
  list.reload();
  calls[1]!.answer();
  await flushPromises();
  expect(await list.settled()).toBe(true);
});

test('waiting for a refresh ends when the list is left', async () => {
  await read(1);
  await madeOld([['test']]);
  const { list, leave } = setup();
  await flushPromises();
  const settled = list.settled();
  leave();
  expect(await settled).toBe(false);
});
