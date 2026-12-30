import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { resolveItems } from '../../src/nav/places';
import { watchBar } from '../../src/fallback';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test('GameBanana\'s bars return when ours is not there in time', () => {
  const undo = vi.fn();
  watchBar(() => false, undo);
  vi.advanceTimersByTime(2999);
  expect(undo).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(undo).toHaveBeenCalledTimes(1);
});

test('nothing changes when our bar is there', () => {
  const undo = vi.fn();
  watchBar(() => true, undo);
  vi.advanceTimersByTime(10_000);
  expect(undo).not.toHaveBeenCalled();
});

test('a check that fails counts as no bar', () => {
  const undo = vi.fn();
  watchBar(() => { throw new Error('gone'); }, undo);
  vi.advanceTimersByTime(3000);
  expect(undo).toHaveBeenCalledTimes(1);
});

test('a settings list we cannot read is an error, not an empty page', () => {
  expect(() => resolveItems({ nope: 1 } as any)).toThrow();
  expect(() => resolveItems({ _aCategories: {} })).toThrow();
  expect(() => resolveItems({ _aCategories: { A: [{ _sTitle: 'x', _sUrl: null as any }] } })).toThrow();
});
