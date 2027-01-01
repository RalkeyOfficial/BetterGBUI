import { expect, test } from 'vitest';
import { legible, mix, over, parseColor, writeColor, contrast } from '../../src/style/color';
import { safeImage, safeShadow, toPaint } from '../../src/style/paint';

test.each([
  ['url("https://pictures.example/a.png")', 'url("https://pictures.example/a.png")'],
  ['url("http://pictures.example/a.png")', 'url("https://pictures.example/a.png")'],
  ['url("data:image/png;base64,iVBORw0KGgo=")', 'url("data:image/png;base64,iVBORw0KGgo=")'],
  ['url("data:image/svg+xml,%3Csvg xmlns=\'x\' width=\'4\'/%3E")', 'url("data:image/svg+xml,%3Csvg xmlns=\'x\' width=\'4\'/%3E")'],
  [String.raw`url("data:image/svg+xml,<svg width=\"4\"/>")`, 'url("data:image/svg+xml,<svg width=%224%22/>")'],
  ['url("data:text/html,<b>x</b>")', 'none'],
  ['url("javascript:alert(1)")', 'none'],
  ['image-set(url("https://pictures.example/a.png") 1x)', 'none'],
  ['element(#thing)', 'none'],
  ['linear-gradient(to right, rgb(0, 0, 128), rgb(17, 132, 208))', 'linear-gradient(to right, rgb(0, 0, 128), rgb(17, 132, 208))'],
  ['url("javascript:x"), url("https://pictures.example/b.png")', 'none, url("https://pictures.example/b.png")'],
  ['url("https://pictures.example/a,b(1).png"), none', 'url("https://pictures.example/a,b(1).png"), none'],
  ['none', 'none'],
  ['', 'none'],
])('of the picture %s, %s is used', (value, safe) => {
  expect(safeImage(value)).toBe(safe);
});

test('an address cannot end its own quotes', () => {
  expect(safeImage(String.raw`url("data:image/png,a\"); background: url(\"https://x.example")`)).not.toContain('"); background');
});

test('a background keeps its size and place, but nothing that is not one', () => {
  const values = { backgroundColor: 'rgba(1, 2, 3, 0.5)', backgroundImage: 'none', backgroundSize: 'cover', backgroundPosition: '50% 0px', backgroundRepeat: 'no-repeat' };
  expect(toPaint(values)).toEqual({ color: 'rgb(1 2 3 / 0.5)', image: 'none', size: 'cover', position: '50% 0px', repeat: 'no-repeat' });
  expect(toPaint({ backgroundColor: 'red; x: y', backgroundSize: 'url(x)' })).toEqual({ color: 'rgb(0 0 0 / 0)', image: 'none', size: 'auto', position: '0% 0%', repeat: 'repeat' });
});

test('a shadow stays close to what it belongs to', () => {
  expect(safeShadow('rgba(255, 26, 47, 0.55) 0px 0px 10px 0px, rgb(1, 2, 3) 2px 2px 0px 0px inset')).toBe('rgb(255 26 47 / 0.55) 0px 0px 10px 0px, rgb(1 2 3) 2px 2px 0px 0px inset');
  expect(safeShadow('rgb(0, 0, 0) 900px -900px 900px 900px')).toBe('rgb(0 0 0) 8px -8px 40px 8px');
  expect(safeShadow('none')).toBe('none');
  expect(safeShadow('url(x) 1px 1px')).toBe('none');
});

test('colours as browsers write them', () => {
  expect(parseColor('#1a1a1a')).toEqual([26, 26, 26, 1]);
  expect(parseColor('#fff')).toEqual([255, 255, 255, 1]);
  expect(parseColor('rgba(1, 2, 3, 0.5)')).toEqual([1, 2, 3, 0.5]);
  expect(parseColor('rgb(1 2 3 / 50%)')).toEqual([1, 2, 3, 0.5]);
  expect(parseColor('color(srgb 1 0 0.2 / 0.5)')).toEqual([255, 0, 51, 0.5]);
  expect(parseColor('something else')).toEqual([0, 0, 0, 0]);
  expect(writeColor([1.4, 2, 3, 0.5])).toBe('rgb(1 2 3 / 0.5)');
  expect(writeColor([1, 2, 3, 1])).toBe('rgb(1 2 3)');
  expect(over([255, 255, 255, 0.5], [0, 0, 0, 1])).toEqual([127.5, 127.5, 127.5, 1]);
  expect(mix([0, 0, 0, 1], [200, 100, 0, 1], 0.5)).toEqual([100, 50, 0, 1]);
});

test('a colour that can be read stays, another one moves only as far as needed', () => {
  expect(legible([255, 255, 255, 1], [0, 0, 0, 1], 7)).toEqual([255, 255, 255, 1]);
  const lighter = legible([80, 0, 0, 1], [0, 0, 0, 1], 4.5);
  expect(contrast(lighter, [0, 0, 0, 1])).toBeGreaterThanOrEqual(4.5);
  expect(contrast(lighter, [0, 0, 0, 1])).toBeLessThan(5.5);
  expect(legible([118, 118, 118, 0], [250, 250, 250, 1], 7)).toEqual([0, 0, 0, 1]);
});
