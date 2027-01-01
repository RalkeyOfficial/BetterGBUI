import { expect, test } from 'vitest';
import type { UpdateForm } from '../../src/api/logs';
import { clashesOf, editsOf, newerOf } from '../../src/ui/posting/edits';

const THERE: UpdateForm = { title: 'Big', version: '2.0', changes: [{ kind: 'Bugfix', text: 'Fixed' }], text: '<p>Hi</p>', files: [31, 1], significant: false };
const mine = (more: Partial<UpdateForm>): UpdateForm => ({ ...THERE, ...more });

test('only the parts that differ are kept, with what they were', () => {
  expect(editsOf(mine({}), THERE)).toEqual({ now: {}, was: {} });
  const changes = [...THERE.changes, { kind: '', text: 'More' }];
  expect(editsOf(mine({ version: '', changes, significant: true }), THERE)).toEqual({ now: { version: '', changes, significant: true }, was: { version: '2.0', changes: THERE.changes, significant: false } });
  expect(editsOf(mine({ title: 'Big ', text: '<p>Hi</p> ', files: [1] }), THERE)).toEqual({ now: { title: 'Big ', text: '<p>Hi</p> ', files: [1] }, was: { title: 'Big', text: '<p>Hi</p>', files: [31, 1] } });
});

test('a line without words and another order of files are no change', () => {
  expect(editsOf(mine({ changes: [...THERE.changes, { kind: 'Addition', text: ' ' }], files: [1, 31] }), THERE)).toEqual({ now: {}, was: {} });
  expect(editsOf(mine({ changes: [{ kind: 'Tweak', text: 'Fixed' }] }), THERE).now).toEqual({ changes: [{ kind: 'Tweak', text: 'Fixed' }] });
});

test('what a part was when someone began stays, until it is the same again', () => {
  const was = { version: '1.9', title: 'Old' };
  expect(editsOf(mine({ version: '2.1' }), THERE, was)).toEqual({ now: { version: '2.1' }, was: { version: '1.9' } });
});

test('what nobody touched follows GameBanana', () => {
  const there = mine({ version: '3.0', text: '<p>Theirs</p>', files: [1, 31] });
  expect(newerOf(THERE, there, { version: '2.0' })).toEqual({ text: '<p>Theirs</p>' });
  expect(newerOf(THERE, there, {})).toEqual({ version: '3.0', text: '<p>Theirs</p>' });
});

test('parts that others changed too are named as in the dialog', () => {
  expect(clashesOf({ version: '2.0', files: [1, 31] }, THERE)).toEqual([]);
  expect(clashesOf({ text: '', title: '', significant: true, files: [], changes: [], version: '1.9' }, THERE)).toEqual(['Version', 'What changed', 'Files', 'Is this a significant update?', 'Title', 'Blurb']);
});
