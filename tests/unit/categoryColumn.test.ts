import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import CategoryColumn from '../../src/ui/browse/CategoryColumn.vue';
import { queryClient } from '../../src/queries/client';

/** The parents that were asked for, and the answers that are waited for. */
let asked: number[] = [];
let waiting: (() => void)[] = [];
/** Every category has one inside, with a number ten times as high. */
beforeEach(() => {
  asked = [];
  waiting = [];
  vi.useFakeTimers({ toFake: ['setTimeout'] });
  vi.stubGlobal('fetch', async (address: string) => {
    const { searchParams } = new URL(address);
    const game = Number(searchParams.get('_idGameRow'));
    const parent = Number(searchParams.get('_idCategoryRow'));
    if (parent) {
      asked.push(parent);
      await new Promise<void>((resolve) => waiting.push(resolve));
    }
    const id = parent ? parent * 10 : game;
    return new Response(JSON.stringify([{ _idRow: id, _sName: `Hats ${id}`, _nItemCount: 5, _nCategoryCount: 1 }]));
  });
});
afterEach(() => {
  queryClient.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function answer() {
  waiting.splice(0).forEach((resolve) => resolve());
  await flushPromises();
}
async function search(column: ReturnType<typeof open>) {
  await column.get('input[type=search]').setValue('hats');
  await vi.advanceTimersByTimeAsync(300);
  await flushPromises();
}
const open = (game: number) => mount(CategoryColumn, { props: { game, model: 'Mod', path: [], total: 5 } });
const found = (column: ReturnType<typeof open>) => column.findAll('.found a span').map((one) => one.element.firstChild!.textContent);

test('leaving the page stops the search through categories', async () => {
  const column = open(1);
  await flushPromises();
  await search(column);
  await answer();
  expect(asked).toEqual([1, 10]);
  column.unmount();
  await answer();
  expect(asked).toEqual([1, 10]);
});

test('another game stops it too, and can be searched at once', async () => {
  const column = open(1);
  await flushPromises();
  await search(column);
  await column.setProps({ game: 2 });
  await flushPromises();
  await search(column);
  expect(asked).toEqual([1, 2]);
  await answer();
  expect(asked).toEqual([1, 2, 20]);
  expect(found(column)).toEqual(['Hats 2', 'Hats 20']);
  column.unmount();
});
