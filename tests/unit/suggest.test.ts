import { expect, test } from 'vitest';
import { nextVersions, readLines } from '../../src/ui/posting/suggest';

test.each([
  ['1.2', ['1.2.1', '1.3', '2.0']],
  ['1.2.29', ['1.2.30', '1.3', '2.0']],
  ['v1.2', ['v1.2.1', 'v1.3', 'v2.0']],
  ['0.9', ['0.9.1', '0.10', '1.0']],
  ['3', ['3.1', '4.0']],
  ['', []],
  ['beta 2', []],
  ['1.2b', []],
  ['1.2.3.4', []],
  ['2026.12.30', []],
  ['30.12.2026', []],
  ['2026', []],
  ['1.05', []],
])('after version "%s" come %j', (now, next) => {
  expect(nextVersions(now).map((v) => v.version)).toEqual(next);
});

test('each version says what it is for', () => {
  expect(nextVersions('1.2').map((v) => v.about)).toEqual(['small fix', 'something new', 'big change']);
  expect(nextVersions('3').map((v) => v.about)).toEqual(['something new', 'big change']);
});

test('a list is read line by line, with the kind behind the last comma', () => {
  expect(readLines('- A small size, Addition\n* No more flicker,bugfix\r\n\n   \n+ Red, green and blue\nFaster, Loading\n-5 degrees at night\n, Addition')).toEqual([
    { kind: 'Addition', text: 'A small size' },
    { kind: 'Bugfix', text: 'No more flicker' },
    { kind: '', text: 'Red, green and blue' },
    { kind: '', text: 'Faster, Loading' },
    { kind: '', text: '-5 degrees at night' },
    { kind: '', text: ', Addition' },
  ]);
  expect(readLines(' \n')).toEqual([]);
});
