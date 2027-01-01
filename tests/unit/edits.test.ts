import { expect, test } from 'vitest';
import type { UpdateForm } from '../../src/api/logs';
import { clashesOf, editsOf, newerOf, settled } from '../../src/ui/posting/edits';

const THERE: UpdateForm = { title: 'Big', version: '2.0', changes: [{ kind: 'Bugfix', text: 'Fixed' }], text: '<p>Hi</p>', files: [31, 1], significant: false };
const mine = (more: Partial<UpdateForm>): UpdateForm => ({ ...THERE, ...more });
const BLANK = { kind: 'Addition', text: ' ' };

test('only the parts that differ are kept, with what they were', () => {
  expect(editsOf(mine({}), THERE, THERE)).toEqual({ now: {}, was: {} });
  const changes = [...THERE.changes, { kind: '', text: 'More' }];
  expect(editsOf(mine({ version: '', changes, significant: true }), THERE, THERE)).toEqual({ now: { version: '', changes, significant: true }, was: { version: '2.0', changes: THERE.changes, significant: false } });
  expect(editsOf(mine({ title: 'Big ', text: '<p>Hi</p> ', files: [1] }), THERE, THERE)).toEqual({ now: { title: 'Big ', text: '<p>Hi</p> ', files: [1] }, was: { title: 'Big', text: '<p>Hi</p>', files: [31, 1] } });
});

test('a line without words and another order of files are no change', () => {
  expect(editsOf(mine({ changes: [...THERE.changes, BLANK], files: [1, 31] }), THERE, THERE)).toEqual({ now: {}, was: {} });
  expect(editsOf(mine({ changes: [{ kind: 'Tweak', text: 'Fixed' }] }), THERE, THERE).now).toEqual({ changes: [{ kind: 'Tweak', text: 'Fixed' }] });
});

test('a part counts from what someone began with, and not when GameBanana has it too', () => {
  const from = mine({ version: '1.9', title: 'Old' });
  // Only looked at, changed, and the same by now.
  expect(editsOf(mine({ version: '1.9', title: 'Older' }), from, THERE)).toEqual({ now: { title: 'Older' }, was: { title: 'Old' } });
  expect(editsOf(mine({}), from, THERE)).toEqual({ now: {}, was: {} });
  expect(settled(mine({ version: '2.1' }), from, THERE)).toEqual(mine({ version: '1.9' }));
});

test('what nobody touched follows GameBanana, but not where someone is', () => {
  const there = mine({ version: '3.0', text: '<p>Theirs</p>', files: [1, 31], changes: [] });
  expect(newerOf(mine({ version: '2.1' }), THERE, there)).toEqual({ text: '<p>Theirs</p>', changes: [] });
  expect(newerOf(THERE, THERE, there, 'text')).toEqual({ version: '3.0', changes: [] });
  expect(newerOf(mine({ changes: [...THERE.changes, BLANK] }), THERE, there, 'text')).toEqual({ version: '3.0' });
});

test('parts that others changed too are named as in the dialog', () => {
  expect(clashesOf({ version: '2.0', files: [1, 31] }, THERE)).toEqual([]);
  expect(clashesOf({ text: '', title: '', significant: true, files: [], changes: [], version: '1.9' }, THERE)).toEqual(['Version', 'What changed', 'Files', 'Is this a significant update?', 'Title', 'Blurb']);
});
