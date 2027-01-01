import { mount, type VueWrapper } from '@vue/test-utils';
import type { Editor } from '@tiptap/core';
import { afterEach, expect, test } from 'vitest';
import { nextTick } from 'vue';
import TextPad from '../../src/ui/editor/TextPad.vue';

const FRAME = '<p>One <b>two</b></p><iframe src="https://x.example/a"></iframe>';
const NOTE = 'Our editor does not know everything in this text: <iframe>. So you see its source, and GameBanana gets it exactly as it is here.';

let pad: VueWrapper<any>;
afterEach(() => pad.unmount());

async function open(start: string, more: { modelValue?: string; exact?: boolean; locked?: boolean } = {}) {
  pad = mount(TextPad, {
    attachTo: document.body,
    props: { label: 'Blurb', start, modelValue: start, ...more, 'onUpdate:modelValue': (text: string) => pad.setProps({ modelValue: text }) },
  });
  await nextTick();
}
const model = (): string => pad.props('modelValue');
const finish = (): string => pad.vm.finish();
const sheet = () => pad.get('.sheet').element as HTMLElement & { editor: Editor };
const isSource = () => pad.find('textarea').exists();
const button = (name: string) => pad.findAll('button').find((b) => b.text() === name)!;
async function edit(act: (editor: Editor) => void) {
  act(sheet().editor);
  await nextTick();
}

test.each([
  '<p>One <b>two</b><sub>3</sub></p>\n<p>four</p>',
  '<table><tbody><tr><td>cell</td></tr></tbody></table>',
  '',
])('what was typed and taken away leaves the text as it was: %s', async (start) => {
  await open(start);
  expect([model(), finish()]).toEqual([start, start]);
  await edit((e) => e.commands.insertContent('!'));
  expect(model()).toContain('!');
  expect(finish()).toBe(model());
  await edit((e) => e.commands.undo());
  expect([model(), finish()]).toEqual([start, start]);
});

test('reading the source changes nothing, and what is typed there goes through the editor', async () => {
  await open('<p>One <b>two</b></p>');
  await button('Source').trigger('click');
  expect(pad.get('textarea').element.value).toBe('<p>One <b>two</b></p>');
  await button('Write').trigger('click');
  expect(model()).toBe('<p>One <b>two</b></p>');
  await button('Source').trigger('click');
  await pad.get('textarea').setValue('<p onclick="x()">Three</p>');
  expect(finish()).toBe('<p>Three</p>');
  await nextTick();
  expect(model()).toBe('<p>Three</p>');
});

test('goes on with what was written before, and knows what it started from', async () => {
  await open('<p>Old</p>', { modelValue: '<p>New</p>' });
  expect(sheet().textContent).toBe('New');
  expect(model()).toBe('<p>New</p>');
  await edit((e) => e.commands.setContent('<p>Old</p>'));
  expect(model()).toBe('<p>Old</p>');
});

test('nobody types in it while it is locked', async () => {
  await open('<p>One</p>', { locked: true });
  expect(sheet().getAttribute('contenteditable')).toBe('false');
  await pad.setProps({ locked: false });
  expect(sheet().getAttribute('contenteditable')).toBe('true');
});

test('a text the editor does not know opens as source, which is kept letter for letter', async () => {
  await open(FRAME, { exact: true });
  expect(pad.text()).toContain(NOTE);
  expect(pad.get('textarea').element.value).toBe(FRAME);
  expect([model(), finish()]).toEqual([FRAME, FRAME]);
  await pad.get('textarea').setValue(`${FRAME}<b>x</b>`);
  expect([model(), finish()]).toEqual([`${FRAME}<b>x</b>`, `${FRAME}<b>x</b>`]);
});

test('without `exact` it opens in the editor, also with what that does not know', async () => {
  await open(FRAME);
  expect(isSource()).toBe(false);
  expect(pad.text()).not.toContain('does not know');
});

test('the editor is used after saying what goes away, and that stays away', async () => {
  await open(FRAME, { exact: true });
  await pad.get('textarea').setValue(`${FRAME}<p>H<sub>2</sub></p>`);
  await button('Use the editor').trigger('click');
  expect([isSource(), model()]).toEqual([true, `${FRAME}<p>H<sub>2</sub></p>`]);
  await button('This takes out <iframe>, <sub>. Go on?').trigger('click');
  expect([isSource(), model()]).toEqual([false, '<p>One <strong>two</strong></p><p>H2</p>']);
  await edit((e) => e.commands.setContent('<p>One <strong>two</strong></p>'));
  expect([model(), finish()]).toEqual(['<p>One <strong>two</strong></p>', '<p>One <strong>two</strong></p>']);
});

test('what the editor does not know can also be typed or taken out as source', async () => {
  await open('<p>One</p>', { exact: true });
  expect(isSource()).toBe(false);
  await button('Source').trigger('click');
  await pad.get('textarea').setValue(FRAME);
  expect(finish()).toBe(FRAME);
  await button('Write').trigger('click');
  expect([isSource(), model()]).toEqual([true, FRAME]);
  expect(pad.text()).toContain(NOTE);
  await pad.get('textarea').setValue('<p>Two</p>');
  await button('Use the editor').trigger('click');
  expect([isSource(), model()]).toEqual([false, '<p>Two</p>']);
});

test('a kept text is looked at anew', async () => {
  await open(FRAME, { exact: true, modelValue: '<p>One <strong>two</strong></p>' });
  expect(isSource()).toBe(false);
  expect(finish()).toBe('<p>One <strong>two</strong></p>');
});

test('Escape in a panel does not also close the dialog around the field', async () => {
  await open('');
  await pad.get('[aria-label="Link"]').trigger('click');
  const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  pad.get('.tool-panel input').element.dispatchEvent(escape);
  await nextTick();
  expect([pad.find('.tool-panel').exists(), escape.defaultPrevented]).toEqual([false, true]);
});
