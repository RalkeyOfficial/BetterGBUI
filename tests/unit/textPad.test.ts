import { mount, type VueWrapper } from '@vue/test-utils';
import type { Editor } from '@tiptap/core';
import { afterEach, expect, test } from 'vitest';
import { h, nextTick, reactive } from 'vue';
import TextPad from '../../src/ui/editor/TextPad.vue';

const FRAME = '<p>One <b>two</b></p><iframe src="https://x.example/a"></iframe>';
const NOTE = 'Our editor does not know everything in this text: <iframe>. So you see its source, and GameBanana gets it exactly as it is here.';

const PICTURE = 'https://x.example/a.png';

let page: VueWrapper;
let pad: VueWrapper<any>;
let given: { label: string; start: string; modelValue: string; exact?: boolean; locked?: boolean };
afterEach(() => page.unmount());

async function open(start: string, more: { modelValue?: string; exact?: boolean; locked?: boolean } = {}) {
  given = reactive({ label: 'Blurb', start, modelValue: start, ...more });
  page = mount(() => h(TextPad, { ...given, 'onUpdate:modelValue': (text: string) => (given.modelValue = text) }), { attachTo: document.body });
  pad = page.findComponent(TextPad);
  await nextTick();
}
const model = (): string => given.modelValue;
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
  expect(model()).toBe('<p>Three</p>');
});

test('goes on with what was written before, and knows what it started from', async () => {
  await open('<p>Old</p>', { modelValue: '<p>New</p>' });
  expect(sheet().textContent).toBe('New');
  expect(model()).toBe('<p>New</p>');
  await edit((e) => e.commands.setContent('<p>Old</p>'));
  expect(model()).toBe('<p>Old</p>');
});

test.each([
  ['<p><font size="5">hello</font></p>', '<p>hello</p>', '<p>hello</p>', false],
  ['<p>H<sub>2</sub></p>', '<p>H2</p>', '<p>H2</p>', false],
  ['<p>x</p><p></p><p></p>', '<p>x</p>', '<p>x</p>', false],
  ['<p><a class="y" href="https://x.example/">x</a></p>', '<p><a href="https://x.example/">x</a></p>', '<p><a target="_blank" rel="noopener noreferrer nofollow" href="https://x.example/">x</a></p>', true],
])('what is taken out of the source of %s stays away', async (start, typed, made, exact) => {
  await open(start, { exact });
  await button('Source').trigger('click');
  await pad.get('textarea').setValue(typed);
  expect(finish()).toBe(exact ? typed : made);
  await button('Write').trigger('click');
  expect([model(), finish()]).toEqual([made, made]);
  await edit((e) => e.commands.insertContent('!'));
  expect(model()).toContain('!');
  await edit((e) => e.commands.deleteRange({ from: e.state.selection.from - 1, to: e.state.selection.from }));
  expect(model()).toBe(made);
  page.unmount();

  await open(start, { exact, modelValue: typed });
  expect([model(), finish()]).toEqual([made, made]);
});

test('a source that is put back as it was gives the text as it was', async () => {
  const start = '<p>H<sub>2</sub></p>';
  await open(start);
  for (const typed of ['<p>H2</p>', start]) {
    await button('Source').trigger('click');
    await pad.get('textarea').setValue(typed);
    await button('Write').trigger('click');
    expect([model(), finish()]).toEqual([typed, typed]);
  }
});

test('nobody types in it while it is locked', async () => {
  await open('<p>One</p>', { locked: true });
  expect(sheet().getAttribute('contenteditable')).toBe('false');
  given.locked = false;
  await nextTick();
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

test('what someone agreed to take out is gone, also without another change', async () => {
  await open(FRAME, { exact: true });
  await button('Use the editor').trigger('click');
  await button('This takes out <iframe>. Go on?').trigger('click');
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

test.each(['<p>Old</p>', `${FRAME}<p>Old</p>`])('a kept text that the editor does not know opens as source, letter for letter: %s', async (start) => {
  await open(start, { exact: true, modelValue: FRAME });
  expect([isSource(), model(), finish()]).toEqual([true, FRAME, FRAME]);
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

const START = '<h2>What is in it</h2><ul><li><br></li></ul>';
const near = () => sheet().editor.state.selection.$from.parent.type.name + sheet().editor.state.selection.$from.depth;

// After a list the editor adds an empty line to type on.
test('a start comes at the end, with the cursor where someone goes on', async () => {
  await open('', { exact: true });
  pad.vm.append(START);
  expect(model()).toBe('<h2>What is in it</h2><ul><li><p></p></li></ul><p></p>');
  expect(near()).toBe('paragraph3');
  await edit((e) => e.commands.insertContent('Skins'));
  pad.vm.append('<h2>By hand</h2><ol><li>Unpack it.</li></ol>');
  expect(model()).toBe('<h2>What is in it</h2><ul><li><p>Skins</p></li></ul><h2>By hand</h2><ol><li><p>Unpack it.</p></li></ol><p></p>');
  await edit((e) => e.commands.insertContent('First: '));
  expect(model()).toContain('<p>First: Unpack it.</p>');
});

test('a start leaves what stands there, also while the source is open', async () => {
  await open('<p>One</p>', { exact: true });
  pad.vm.append(START);
  expect(model()).toBe('<p>One</p><h2>What is in it</h2><ul><li><p></p></li></ul><p></p>');
  await button('Source').trigger('click');
  await pad.get('textarea').setValue(FRAME);
  pad.vm.append(START);
  expect(model()).toBe(`${FRAME}${START}`);
});

test('a picture comes where the cursor is, or at the end of a source', async () => {
  await open('<p>One two</p>', { exact: true });
  await edit((e) => e.commands.setTextSelection(4));
  pad.vm.putPicture('https://x.example/a.png?b=1&c=2');
  expect(model()).toBe('<p>One<img src="https://x.example/a.png?b=1&amp;c=2"> two</p>');
  await button('Source').trigger('click');
  await pad.get('textarea').setValue(FRAME);
  pad.vm.putPicture('https://x.example/a.png?b=1&c=2');
  expect(model()).toBe(`${FRAME}<img src="https://x.example/a.png?b=1&amp;c=2">`);
});

test.each([
  ['a word', (e: Editor) => e.commands.setTextSelection({ from: 1, to: 4 }), `<p>One<img src="${PICTURE}"> two</p><p>Three</p>`, '<p>x'],
  ['all of it', (e: Editor) => e.commands.selectAll(), `<p>One two</p><p>Three<img src="${PICTURE}"></p>`, `<img src="${PICTURE}">x</p>`],
])('a picture that arrives while %s is selected comes behind that', async (_, select, made, typed) => {
  await open('<p>One two</p><p>Three</p>');
  await edit(select);
  pad.vm.putPicture(PICTURE);
  expect(model()).toBe(made);
  await edit((e) => e.view.dispatch(e.state.tr.insertText('x')));
  expect(model()).toContain(PICTURE);
  expect(model()).toContain(typed);
});

test('a video that is selected stays when a picture arrives', async () => {
  await open('<p>One</p><p>Two</p>');
  await edit((e) => e.commands.insertContentAt(5, { type: 'youtube', attrs: { src: 'https://www.youtube.com/watch?v=acY0lgw8T2E' } }));
  await edit((e) => e.commands.setNodeSelection(5));
  expect(sheet().editor.state.selection.toJSON()).toEqual({ type: 'node', anchor: 5 });
  pad.vm.putPicture(PICTURE);
  expect(model()).toMatch(/One.*youtube.*<img src="https:\/\/x\.example\/a\.png">.*Two/);
});

test('two pictures come in the order in which they arrive', async () => {
  await open('<p>One</p>');
  pad.vm.putPicture(PICTURE);
  pad.vm.putPicture(`${PICTURE}2`);
  expect(model()).toBe(`<p>One<img src="${PICTURE}"><img src="${PICTURE}2"></p>`);
});
