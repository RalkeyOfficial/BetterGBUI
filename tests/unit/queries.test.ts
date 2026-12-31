import { flushPromises, mount } from '@vue/test-utils';
import { useQuery, VueQueryPlugin } from '@tanstack/vue-query';
import { afterEach, expect, test, vi } from 'vitest';
import { defineComponent } from 'vue';
import { kept, queryClient } from '../../src/queries/client';
import { keys } from '../../src/queries/keys';

afterEach(() => {
  queryClient.clear();
  vi.useRealTimers();
});

/** Something on the page that asks for one thing. */
function show(load: () => Promise<unknown>) {
  const part = defineComponent({
    setup() {
      const { data, error } = useQuery({ queryKey: ['test'], queryFn: load });
      return () => (error.value ? 'failed' : String(data.value));
    },
  });
  return mount(part, { global: { plugins: [[VueQueryPlugin, { queryClient }]] } });
}

test('a failure shows after one try', async () => {
  const load = vi.fn(() => Promise.reject(new Error('down')));
  const part = show(load);
  await flushPromises();
  expect(part.text()).toBe('failed');
  expect(load).toHaveBeenCalledTimes(1);
});

test('nothing is asked again when the visitor comes back to the tab or the connection returns', async () => {
  vi.useFakeTimers();
  const load = vi.fn(async () => 1);
  show(load);
  await vi.advanceTimersByTimeAsync(120_000);
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new Event('focus'));
  window.dispatchEvent(new Event('offline'));
  window.dispatchEvent(new Event('online'));
  await vi.advanceTimersByTimeAsync(1000);
  expect(load).toHaveBeenCalledTimes(1);
});

test('without a connection a request still fails instead of waiting for one', async () => {
  window.dispatchEvent(new Event('offline'));
  const part = show(() => Promise.reject(new Error('offline')));
  await flushPromises();
  expect(part.text()).toBe('failed');
  window.dispatchEvent(new Event('online'));
});

test('data shows at once again, and is refreshed when it is older than a minute', async () => {
  vi.useFakeTimers();
  let n = 0;
  const load = vi.fn(async () => ++n);
  show(load).unmount();
  await vi.advanceTimersByTimeAsync(0);
  queryClient.setQueryData(['test'], 1);
  await vi.advanceTimersByTimeAsync(59_000);
  const asked = load.mock.calls.length;
  const second = show(load);
  expect(second.text()).toBe('1');
  await vi.advanceTimersByTimeAsync(0);
  expect(load).toHaveBeenCalledTimes(asked);
  second.unmount();
  await vi.advanceTimersByTimeAsync(2000);
  const third = show(load);
  expect(third.text()).toBe('1');
  await vi.advanceTimersByTimeAsync(0);
  expect(load).toHaveBeenCalledTimes(asked + 1);
  third.unmount();
  await vi.advanceTimersByTimeAsync(600_001);
  expect(queryClient.getQueryData(['test'])).toBeUndefined();
});

test('what belongs to something starts with its key', () => {
  expect(keys.post('Mod', 7)).toEqual(['post', 'Mod', 7]);
  expect(keys.comments('Member', 5)).toEqual(['comments', 'Member', 5]);
  expect(keys.menu('bell')).toEqual(['menu', 'bell']);
});

test('what hardly changes is asked for once, and again after a failure', async () => {
  vi.useFakeTimers();
  const load = vi.fn(async () => 'answer').mockRejectedValueOnce(new Error('down'));
  await expect(kept(keys.kept('test'), load)).rejects.toThrow('down');
  expect(await Promise.all([kept(keys.kept('test'), load), kept(keys.kept('test'), load)])).toEqual(['answer', 'answer']);
  expect(load).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(7_200_000);
  await kept(keys.kept('test'), load);
  expect(load).toHaveBeenCalledTimes(2);
});

test('it is not cancelled when one of those who wanted it leaves', async () => {
  let answer!: (value: string) => void;
  const load = vi.fn(() => new Promise<string>((resolve) => (answer = resolve)));
  const part = mount(defineComponent({ setup: () => (useQuery({ queryKey: keys.kept('test'), queryFn: load }, queryClient), () => null) }));
  const other = kept(keys.kept('test'), load);
  part.unmount();
  answer('answer');
  expect(await other).toBe('answer');
});

test('something else that is known is given at once, however old, and forgotten in the end', async () => {
  vi.useFakeTimers();
  const load = vi.fn(async () => 'answer');
  await kept(['test'], load);
  await vi.advanceTimersByTimeAsync(300_000);
  await kept(['test'], load);
  expect(load).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(600_001);
  await kept(['test'], load);
  expect(load).toHaveBeenCalledTimes(2);
});
