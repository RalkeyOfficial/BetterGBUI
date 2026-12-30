import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readDraft, writeDraft } from '../../src/ui/editor/draft';

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.restoreAllMocks());

const draft = { text: '<p>Half a thought</p>', pictures: [{ file: 'a.png', url: 'https://x.example/a.png', raw: {} }] };

test('a draft is kept for its own place', () => {
  writeDraft('Mod/7', draft);
  expect(readDraft('Mod/7')).toEqual(draft);
  expect(readDraft('Mod/8')).toBeNull();
});

test('an empty draft is none', () => {
  writeDraft('Mod/7', draft);
  writeDraft('Mod/7', { text: '', pictures: [] });
  expect(readDraft('Mod/7')).toBeNull();
  expect(sessionStorage.length).toBe(0);
});

test('what is broken or cannot be kept does no harm', () => {
  sessionStorage.setItem('bgbui.draft.Mod/7', '{"text":5}');
  expect(readDraft('Mod/7')).toBeNull();
  sessionStorage.setItem('bgbui.draft.Mod/7', 'nonsense');
  expect(readDraft('Mod/7')).toBeNull();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full');
  });
  expect(() => writeDraft('Mod/7', draft)).not.toThrow();
});
