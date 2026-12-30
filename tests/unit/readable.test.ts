import { expect, test } from 'vitest';
import { contrast, readable } from '../../src/ui/readable';

test('contrast', () => {
  expect(contrast('#ffffff', '#000000')).toBeCloseTo(21);
  expect(contrast('#1a1a1a', '#1a1a1a')).toBe(1);
});

test.each(['#001633', '#c20000', '#000000', '#0033FF', '#202020', '#003'])('%s is made light enough to read', (color) => {
  const light = readable(color);
  expect(contrast(light, '#1a1a1a')).toBeGreaterThanOrEqual(3);
  // Not lighter than needed.
  expect(contrast(light, '#1a1a1a')).toBeLessThan(3.6);
});

test('a colour that can be read stays as it is', () => {
  expect(readable('#F2AD6C')).toBe('#F2AD6C');
  expect(readable('#fff')).toBe('#fff');
});
