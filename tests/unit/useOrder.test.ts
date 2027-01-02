import { reactive, ref } from 'vue';
import { expect, test } from 'vitest';
import { useOrder } from '../../src/ui/form/useOrder';

const items = (ids: string) => [...ids].map((id) => ({ id }));
const idsOf = (list: { id: string }[]) => list.map((one) => one.id).join('');

function one(ids = 'abcd') {
  const list = ref(items(ids));
  return { list, order: useOrder(list), now: () => idsOf(list.value) };
}
/** Headings with their people. */
function several(...groups: string[]) {
  const heads = reactive(groups.map((ids, i) => ({ id: String(i + 1), people: items(ids) })));
  return { heads, order: useOrder(() => heads.map(({ id, people }) => ({ id, items: people }))), now: () => heads.map((head) => idsOf(head.people)) };
}

test.each([
  ['a', 'c', 'bcad'],
  ['a', 'b', 'bacd'],
  ['d', 'b', 'adbc'],
  ['d', 'a', 'dabc'],
  ['b', 'b', 'abcd'],
])('dragging %s over %s', (from, to, after) => {
  const { order, now } = one();
  order.start(from);
  order.over(to);
  order.end();
  expect(now()).toBe(after);
});

test('the order follows the mouse from one to the next, and back', () => {
  const { order, now } = one();
  order.start('a');
  expect(['b', 'a', 'c', 'a', 'c', 'a', 'b'].map((id) => (order.over(id), now()))).toEqual(['bacd', 'bacd', 'bcad', 'bcad', 'bacd', 'bacd', 'abcd']);
});

test('what the mouse stays on does not go back and forth', () => {
  const { order, now } = one();
  order.start('a');
  for (let i = 0; i < 4; i++) order.over('b');
  expect(now()).toBe('bacd');
});

test('nothing moves before a start, after an end, or for something that is not there', () => {
  const { list, order, now } = one();
  order.over('b');
  order.start('a');
  order.over('x');
  order.over('');
  order.end();
  order.over('c');
  order.start('x');
  order.over('c');
  order.end();
  expect(now()).toBe('abcd');
  // Removed while it was dragged, such as an upload that was refused.
  order.start('a');
  list.value = items('bcd');
  order.over('c');
  expect(now()).toBe('bcd');
});

test('dragging that is stopped puts it back where it was', () => {
  const { list, order, now } = one();
  order.start('b');
  order.over('c');
  order.over('d');
  order.end(true);
  expect(now()).toBe('abcd');
  order.end(true);
  order.start('b');
  order.over('a');
  // Taken out meanwhile.
  list.value = items('acd');
  order.end(true);
  expect(now()).toBe('acd');

  const groups = several('ab', '', 'cd');
  groups.order.start('a');
  groups.order.over('2');
  groups.order.over('d');
  expect(groups.now()).toEqual(['b', '', 'cad']);
  groups.order.end(true);
  expect(groups.now()).toEqual(['ab', '', 'cd']);
});

test('the same can be dragged to the same place again', () => {
  const { order, now } = one('ab');
  for (const after of ['ba', 'ab']) {
    order.start('a');
    order.over('b');
    order.end();
    expect(now()).toBe(after);
  }
});

test('buttons move one place, and stop at both ends', () => {
  const { order, now } = one('abc');
  order.by('a', 1);
  expect(now()).toBe('bac');
  order.by('c', -1);
  expect(now()).toBe('bca');
  order.by('b', -1);
  order.by('a', 1);
  order.by('x', 1);
  expect(now()).toBe('bca');
});

test('someone dragged to another heading takes the place of who is there', () => {
  const { order, now } = several('ab', 'cd');
  order.start('a');
  order.over('d');
  expect(now()).toEqual(['b', 'cad']);
  order.over('d');
  expect(now()).toEqual(['b', 'cad']);
  order.over('a');
  order.over('d');
  expect(now()).toEqual(['b', 'cda']);
});

test('a heading without people takes someone by its own id', () => {
  const { order, now } = several('ab', '', 'c');
  order.start('a');
  order.over('3');
  expect(now()).toEqual(['ab', '', 'c']);
  order.over('2');
  order.over('2');
  expect(now()).toEqual(['b', 'a', 'c']);
});

test('the arrow keys go on in the next heading', () => {
  const { heads, order, now } = several('ab', '', 'cd');
  const steps = (id: string, step: number, times: number) => Array.from({ length: times }, () => (order.by(id, step), now().join()));
  expect(steps('a', 1, 6)).toEqual(['ba,,cd', 'b,a,cd', 'b,,acd', 'b,,cad', 'b,,cda', 'b,,cda']);
  expect(steps('c', -1, 4)).toEqual(['b,c,da', 'bc,,da', 'cb,,da', 'cb,,da']);
  // Headings themselves are a list like any other.
  useOrder(ref(heads)).by('3', -1);
  expect(heads.map((head) => head.id)).toEqual(['1', '3', '2']);
});
