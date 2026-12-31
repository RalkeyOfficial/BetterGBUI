import { flushPromises } from '@vue/test-utils';
import { effectScope, nextTick, ref } from 'vue';
import { afterEach, expect, test } from 'vitest';
import { madeOld } from '../../src/queries/changes';
import { queryClient } from '../../src/queries/client';
import { useLoad } from '../../src/ui/browse/useLoad';

let scopes: ReturnType<typeof effectScope>[] = [];
afterEach(() => {
  scopes.forEach((scope) => scope.stop());
  scopes = [];
  queryClient.clear();
});

/** One part of a page, answered when the test wants. */
function setup(wanted?: () => boolean) {
  const key = ref('a');
  const calls: { key: string; signal: AbortSignal; answer: (value: string) => void; fail: () => void }[] = [];
  const scope = effectScope();
  scopes.push(scope);
  const part = scope.run(() =>
    useLoad(
      (signal) => new Promise<string>((resolve, reject) => calls.push({ key: key.value, signal, answer: resolve, fail: () => reject(new Error('down')) })),
      () => ['test', key.value],
      wanted,
    ),
  )!;
  return { key, calls, ...part, leave: () => scope.stop() };
}

test('what is known shows at once and is not asked for', async () => {
  const first = setup();
  expect([first.data.value, first.failed.value]).toEqual([null, false]);
  first.calls[0]!.answer('one');
  await flushPromises();
  expect(first.data.value).toBe('one');
  first.leave();
  const second = setup();
  expect(second.data.value).toBe('one');
  await flushPromises();
  expect(second.calls).toHaveLength(0);
});

test('for another key nothing of the previous one shows', async () => {
  const { key, calls, data } = setup();
  calls[0]!.answer('one');
  await flushPromises();
  key.value = 'b';
  await nextTick();
  expect(data.value).toBeNull();
  expect(calls[1]!.key).toBe('b');
  calls[1]!.answer('two');
  await flushPromises();
  expect(data.value).toBe('two');
});

test('a failure says so and can be tried again', async () => {
  const { calls, data, failed, retry } = setup();
  calls[0]!.fail();
  await flushPromises();
  expect(failed.value).toBe(true);
  retry();
  await flushPromises();
  expect(failed.value).toBe(false);
  calls[1]!.answer('one');
  await flushPromises();
  expect([data.value, failed.value]).toEqual(['one', false]);
});

test('a refresh that fails changes nothing', async () => {
  const first = setup();
  first.calls[0]!.answer('one');
  await flushPromises();
  first.leave();
  await madeOld([['test']]);
  const { calls, data, failed } = setup();
  calls[0]!.fail();
  await flushPromises();
  expect([data.value, failed.value]).toEqual(['one', false]);
});

test('leaving cancels it', () => {
  const { calls, leave } = setup();
  expect(calls[0]!.signal.aborted).toBe(false);
  leave();
  expect(calls[0]!.signal.aborted).toBe(true);
});

test('it waits until it is wanted', async () => {
  const wanted = ref(false);
  const { calls, data, failed } = setup(() => wanted.value);
  await flushPromises();
  expect([calls.length, data.value, failed.value]).toEqual([0, null, false]);
  wanted.value = true;
  await nextTick();
  expect(calls).toHaveLength(1);
});
