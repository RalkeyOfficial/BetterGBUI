import { expect, test } from 'vitest';
import type { NeedState } from '../../src/form/values';
import { inWords, kindOf, NEEDS, newNeed, wordsOf } from '../../src/ui/form/needs';

test('each kind only has the words that fit it, and a new one starts with the first', () => {
  expect(Object.fromEntries(Object.entries(NEEDS).map(([kind, { words }]) => [kind, words]))).toEqual({
    mod: [['Installed', 'Uninstalled']],
    file: [['Present', 'Absent']],
    setting: [['On', 'Off'], ['Enabled', 'Disabled'], ['True', 'False']],
    other: [],
  });
  expect(newNeed('mod')).toMatchObject({ kind: 'mod', name: '', url: '', level: 'Required', state: 'Installed' });
  expect(newNeed('file').state).toBe('Present');
  expect(newNeed('setting').state).toBe('On');
  expect(newNeed('other')).toMatchObject({ level: 'Required', state: '' });
  expect(newNeed('mod').id).not.toBe(newNeed('mod').id);
});

test('other words keep the same side', () => {
  const turn = (state: NeedState, to: number) => inWords({ kind: 'setting', state }, to);
  expect([turn('On', 1), turn('Off', 1), turn('Disabled', 2), turn('True', 0), turn('False', 0), turn('Off', 0)]).toEqual(['Enabled', 'Disabled', 'False', 'On', 'Off', 'Off']);
  expect(wordsOf({ kind: 'setting', state: 'False' })).toEqual(['True', 'False']);
  expect(wordsOf({ kind: 'other', state: '' })).toBeNull();
});

test('the kind of something from before follows from its words', () => {
  expect((['Uninstalled', 'Absent', 'Off', 'Enabled', 'False'] as const).map((state) => kindOf({ level: 'Required', state }))).toEqual(['mod', 'file', 'setting', 'setting', 'setting']);
  // Our "Something else" has no second word. Most requirements have none at all, and those are mods.
  expect(kindOf({ level: 'Recommended', state: '' })).toBe('other');
  expect(kindOf({ level: '', state: '' })).toBe('mod');
});
