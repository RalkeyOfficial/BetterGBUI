import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { h } from 'vue';
import TagsField from '../../src/ui/form/fields/TagsField.vue';
import { tagOf } from '../../src/ui/form/tags';
import { type Form, startForm } from '../../src/ui/form/useForm';

vi.mock('../../src/form/unfinished', () => ({ keepUnfinished: async () => true, dropUnfinished: async () => true, keepFile: async () => true, dropFile: async () => true }));
vi.mock('../../src/form/frame', async (original) => ({ ...(await original<object>()), openForm: () => new Promise(() => {}) }));
vi.mock('../../src/form/suggest', () => ({ tagsFor: async () => [['Style', ['Style: Dark']]] }));
vi.mock('../../src/ui/account', async () => ({ account: (await import('vue')).shallowRef({ id: 1 }), reloadAccount: async () => {} }));

const A = 'a'.repeat(25);
test.each([
  [' UI ', 'UI'],
  ['Software Used:  My Own Program ', 'Software Used: My Own Program'],
  [`${A}: ${A}`, `${A}: ${A}`],
  [': UI', 'UI'],
  ['16:9', '16:9'],
  ['Style: a: b', 'Style: a: b'],
  ['  ', ''],
])('"%s" is a tag as GameBanana has it', (text, tag) => expect(tagOf(text)).toEqual({ tag, why: '' }));
test.each([
  [`${A}a`, 'This has 26 letters, and a tag can have 25. Only with a title, such as "Software Used: Blender", both sides can have 25.'],
  [`${A}a: b`, 'The title, before the colon, has 26 letters and can have 25.'],
  [`b: ${A}a`, 'What comes after the colon has 26 letters and can have 25.'],
])('"%s" is too long', (text, why) => expect(tagOf(text).why).toBe(why));

let page: VueWrapper;
let form: Form;
beforeEach(async () => {
  const begin = { model: 'Mod', account: 1, draft: 'aaaaaaaa', was: '', game: { id: 3, name: 'Celeste', icon: '' }, isOwn: true, found: null };
  page = mount({ setup: () => ((form = startForm(begin)), () => h(TagsField)) }, { attachTo: document.body });
  await flushPromises();
});
afterEach(() => {
  page.unmount();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
const input = () => page.get<HTMLInputElement>('input');
const settle = async () => {
  await new Promise((done) => setTimeout(done, 5));
  await flushPromises();
};

test('a tag is not done when only the window loses the focus', async () => {
  await input().setValue('cut');
  const focus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
  await input().trigger('blur');
  await settle();
  expect([form.values.value.tags, input().element.value]).toEqual([[], 'cut']);
  focus.mockReturnValue(true);
  await input().trigger('blur');
  await settle();
  expect([form.values.value.tags, input().element.value, form.values.value.typedTag]).toEqual([['cut'], '', '']);
});

test('nothing moves while the mouse is pressed', async () => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  await input().setValue('cute');
  window.dispatchEvent(new Event('pointerdown'));
  await input().trigger('blur');
  await settle();
  expect(form.values.value.tags).toEqual([]);
  window.dispatchEvent(new Event('pointerup'));
  // The click comes right after this.
  expect(form.values.value.tags).toEqual([]);
  await settle();
  expect(form.values.value.tags).toEqual(['cute']);
});

test('what was typed is also added when the click takes the field away', async () => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  await input().setValue('cute');
  window.dispatchEvent(new Event('pointerdown'));
  await input().trigger('blur');
  page.unmount();
  expect(form.values.value.tags).toEqual(['cute']);
});
