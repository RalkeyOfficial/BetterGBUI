import { flushPromises } from '@vue/test-utils';
import { QueryObserver } from '@tanstack/vue-query';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { after, write } from '../../src/queries/changes';
import { queryClient } from '../../src/queries/client';
import { listenToTabs, tellTabs } from '../../src/queries/tabs';

let stop = () => {};
const reload = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  stop = listenToTabs(reload);
});
afterEach(() => {
  stop();
  queryClient.clear();
  reload.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** What another tab gets to see from now on. */
function watchSent(): string[] {
  const all: string[] = [];
  vi.stubGlobal('localStorage', { setItem: (_key: string, value: string) => all.push(value), removeItem: () => {} });
  return all;
}
const receive = (newValue: string | null, key = 'bgbui:old') => window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
const settle = async () => {
  await vi.advanceTimersByTimeAsync(200);
  await flushPromises();
};
function look(state: 'visible' | 'hidden') {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
}
/** Something on screen in this tab. */
function onScreen(queryKey: (string | number | object)[]) {
  const queryFn = vi.fn(async () => 'answer');
  const leave = new QueryObserver(queryClient, { queryKey, queryFn }).subscribe(() => {});
  return { queryFn, leave };
}

test('only keys are sent, and nothing is left behind', () => {
  queryClient.setQueryData(['post', 'Mod', 1], { name: 'Secret' });
  tellTabs([['account']]);
  expect(localStorage.length).toBe(0);
  const sent = watchSent();
  tellTabs([['post', 'Mod', 1], ['account']]);
  tellTabs([]);
  expect(sent).toEqual(['[["post","Mod",1],["account"]]']);
});

test('what is written is told by its key', async () => {
  queryClient.setQueryData(['post', 'Mod', 1], { name: 'Secret' });
  const sent = watchSent();
  await write(['post', 'Mod', 1], (old: object) => ({ ...old, likes: 1 }));
  await write(['post', 'Mod', 2], (old: object) => ({ ...old, likes: 1 }));
  expect(sent).toEqual(['[["post","Mod",1]]']);
});

test('what is on screen is asked again at once, and once for several messages', async () => {
  const { queryFn, leave } = onScreen(['post', 'Mod', 1]);
  await settle();
  receive('[["post","Mod",1]]');
  receive('[["post"],["member",5,"likes"]]');
  await settle();
  expect(queryFn).toHaveBeenCalledTimes(2);
  leave();
});

test('what is not on screen is only marked old', async () => {
  const { queryFn, leave } = onScreen(['member', 5, 'likes']);
  await settle();
  leave();
  receive('[["member",5]]');
  await settle();
  expect(queryFn).toHaveBeenCalledTimes(1);
  expect(queryClient.getQueryState(['member', 5, 'likes'])!.isInvalidated).toBe(true);
});

test('a new post is told to the lists it can be in, and to no others', async () => {
  const lists = [{ model: 'Mod', game: 3 }, { model: 'Mod', game: 4 }, { model: 'Tool', game: 3 }, { model: 'Tool', game: 4 }].map((of) => onScreen(['feed', 'section', of]));
  await settle();
  const sent = watchSent();
  tellTabs(after.posted('Mod', 3, 1));
  receive(sent[0]!);
  await settle();
  expect(lists.map(({ queryFn }) => queryFn.mock.calls.length)).toEqual([2, 2, 2, 1]);
  lists.forEach(({ leave }) => leave());
});

test('a hidden tab waits until it is looked at, and then asks once', async () => {
  look('hidden');
  const { queryFn, leave } = onScreen(['post', 'Mod', 1]);
  await settle();
  receive('[["post","Mod",1]]');
  receive('[["account"]]');
  await settle();
  receive('[["post","Mod",1],["account"]]');
  await settle();
  expect(queryFn).toHaveBeenCalledTimes(1);
  expect(reload).not.toHaveBeenCalled();
  look('visible');
  await settle();
  expect(queryFn).toHaveBeenCalledTimes(2);
  expect(reload).toHaveBeenCalledTimes(1);
  look('hidden');
  look('visible');
  await settle();
  expect(queryFn).toHaveBeenCalledTimes(2);
  leave();
});

test('anything that is no list of our keys is ignored', async () => {
  const { queryFn, leave } = onScreen(['post', 'Mod', 1]);
  await settle();
  for (const odd of ['', 'x', '{}', 'null', '5', '["post"]', '[[]]', '[[null]]', '[["toString"]]', '[["constructor"]]', '[[["post"]]]', '[{"0":"post"}]', '[["else"],["post"]]', '[["post",{"a":1}]]', null]) receive(odd);
  receive('[["post"]]', 'other');
  await settle();
  expect(queryFn).toHaveBeenCalledTimes(1);
  leave();
});

test('without a memory of the browser nothing breaks', () => {
  vi.stubGlobal('localStorage', undefined);
  expect(() => tellTabs([['account']])).not.toThrow();
  vi.stubGlobal('localStorage', { setItem: () => { throw new Error('full'); } });
  expect(() => tellTabs([['account']])).not.toThrow();
});
