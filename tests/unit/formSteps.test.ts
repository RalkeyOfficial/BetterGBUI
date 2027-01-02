import { expect, test } from 'vitest';
import type { FormCopy } from '../../src/form/copy';
import { emptyValues } from '../../src/form/values';
import { isRequired, STEPS } from '../../src/ui/form/parts';
import { hashOf, isEmpty, placeAt } from '../../src/ui/form/steps';

test('each step has an address of its own', () => {
  expect(STEPS.map((_, i) => hashOf(i))).toEqual(['#files', '#installing', '#pictures', '#text', '#credits', '#license', '#settings', '#check']);
  STEPS.forEach((_, i) => expect(placeAt(hashOf(i))).toEqual({ step: i, part: null }));
});

test.each([
  ['#Requirements', 1, 'reqs'],
  ['#Files', 0, 'files'],
  ['#License', 5, 'license'],
  ['#LicenseChecklist', 5, 'license'],
  ['#WhoIsTheCreator', 4, 'authors'],
  ['#AnalyticsToggle', 6, 'locked'],
  ['#Status', 7, null],
] as const)('%s is a part of GameBanana, and opens its step', (hash, step, part) => expect(placeAt(hash)).toEqual({ step, part }));

test.each(['', '#', '#nothing', '#FILES', '#%E0%A4%A', '#constructor'])('"%s" is no place in the form', (hash) => expect(placeAt(hash)).toBeNull());

test('what is required comes from the form, and before that from the nine we know', () => {
  const copy = { parts: [{ id: 'Version', required: true }, { id: 'Name', required: false }, { id: 'WhoIsTheCreator', required: true }] } as FormCopy;
  expect([isRequired('title', null), isRequired('version', null), isRequired('authors', null)]).toEqual([true, false, true]);
  expect([isRequired('title', copy), isRequired('version', copy), isRequired('authors', copy)]).toEqual([false, true, true]);
});

test('anything that was typed or chosen counts as filled in', () => {
  expect(isEmpty(emptyValues())).toBe(true);
  expect(isEmpty({ ...emptyValues(), body: '<p>a</p>' })).toBe(false);
  expect(isEmpty({ ...emptyValues(), plain: { Jam: '0' } })).toBe(false);
  expect(isEmpty({ ...emptyValues(), files: [{ id: 'a', name: 'a.zip', size: 1, about: '', version: '' }] })).toBe(false);
});
