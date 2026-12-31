import { flushPromises, mount } from '@vue/test-utils';
import { useQuery, VueQueryPlugin } from '@tanstack/vue-query';
import { afterEach, expect, test, vi } from 'vitest';
import { defineComponent } from 'vue';
import { queryClient } from '../../src/queries/client';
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
