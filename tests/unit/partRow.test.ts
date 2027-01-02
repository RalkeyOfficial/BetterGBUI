import { mount } from '@vue/test-utils';
import { expect, test, vi } from 'vitest';
import { nextTick } from 'vue';
import { emptyValues } from '../../src/form/values';
import PartRow from '../../src/ui/form/PartRow.vue';
import { missing, type PartKey, wanted } from '../../src/ui/form/parts';

vi.mock('../../src/ui/form/useForm', async () => {
  const { computed, reactive, ref, shallowRef } = await import('vue');
  const values = ref();
  const form = {
    values, copy: shallowRef(null), said: ref({}), game: { id: 3 }, tried: reactive(new Set()), unfolded: reactive(new Set()), target: shallowRef(null),
    open: computed(() => missing(values.value, null)), advice: computed(() => wanted(values.value, [], null, 1)), whyOf: () => 'Not done yet.',
  };
  return { useForm: () => form };
});
/** One field that is the only one of its part, and one of several. */
vi.mock('../../src/ui/form/fields', async () => {
  const { useHelp } = await import('../../src/ui/form/fields/useHelp');
  const is = { setup: () => ({ help: useHelp() }), template: '<input v-bind="help" />' };
  return { FIELDS: { title: { is }, reqs: { is, several: true }, files: { is, several: true } } };
});
const { useForm } = await import('../../src/ui/form/useForm');
const form = useForm();

const open = (part: PartKey) => mount(PartRow, { props: { part, whenGone: () => {} }, attachTo: document.body });
type Page = ReturnType<typeof open>;
const described = (page: Page, selector: string) => (page.get(selector).attributes('aria-describedby') ?? '').split(' ').filter(Boolean).map((id) => document.getElementById(id)!.textContent.trim());

test('the only field of a part is tied to everything its part says', async () => {
  form.values.value = { ...emptyValues(), title: 'THE BEST MOD' };
  const page = open('title');
  expect(page.find('[role=group]').exists()).toBe(false);
  expect(page.get('input').attributes('aria-required')).toBe('true');
  expect(described(page, 'input')).toEqual(['A title in capitals is hard to read in a list.']);
  form.said.value = { Name: 'Someone has this title.' };
  await nextTick();
  expect(described(page, 'input')).toEqual(['Someone has this title.', 'A title in capitals is hard to read in a list.']);
  page.unmount();
});

test('with several fields that belongs to the group around them', async () => {
  form.values.value = emptyValues();
  form.tried.add(1);
  const page = open('reqs');
  expect(page.get('[role=group]').attributes('aria-label')).toBe('Requirements');
  expect(described(page, '[role=group]')).toEqual(['Say whether people need something else first. Otherwise they only find out when it does not work.']);
  expect(page.get('input').attributes()).toEqual({});
  page.unmount();
  const files = open('files');
  expect(described(files, '[role=group]')).toEqual(['Required']);
  files.unmount();
});
