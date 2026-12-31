import { expect, test } from 'vitest';
import { toEntry } from '../../src/api/entries';
import { toLook } from '../../src/api/look';
import { contrast } from '../../src/ui/readable';
import { titleStyle } from '../../src/ui/titleLook';
import { record } from '../fixtures/lists';

const look = (more: object = {}) => toLook({ _sFont: 'Verdana', _sTextColor: '#F2AD6C', _sTextHoverColor: '#ED9477', _sBorderStyle: 'Glow', _sBorderColor: '#750000', _sBorderHoverColor: '#ffe0f6', ...more });

test.each([
  ['Stroke', '-1px -1px 0 #750000, 1px -1px 0 #750000, -1px 1px 0 #750000, 1px 1px 0 #750000'],
  ['Drop Shadow', '1px 1px #750000'],
  ['Glow', '0 0 3px #750000'],
  ['Drop Glow', '1px 1px 1px #750000'],
  ['Something new', undefined],
])('the border %s', (border, shadow) => {
  const style = titleStyle(look({ _sBorderStyle: border }))!;
  expect(style['--edge']).toBe(shadow);
  expect(style['--edge-hover']).toBe(shadow?.replaceAll('#750000', '#ffe0f6'));
});

test('the font and colours, and what is missing', () => {
  expect(titleStyle(look())).toMatchObject({ fontFamily: '"Verdana", Geist, system-ui, sans-serif', '--title': '#F2AD6C', '--title-hover': '#ED9477' });
  const bare = titleStyle(look({ _sFont: 'default', _sTextHoverColor: '', _sBorderColor: undefined, _sBorderHoverColor: undefined }))!;
  expect(bare).toEqual({ '--title': '#F2AD6C', '--title-hover': '#F2AD6C' });
  expect(titleStyle(null)).toBeUndefined();
});

test('a dark colour is made light enough to read, also while the mouse is on it', () => {
  const style = titleStyle(look({ _sTextColor: '#000033', _sTextHoverColor: '#000000' }))!;
  expect(contrast(style['--title']!, '#1a1a1a')).toBeGreaterThanOrEqual(3);
  expect(contrast(style['--title-hover']!, '#1a1a1a')).toBeGreaterThanOrEqual(3);
});

test('entries have the look of who made them, games do not', () => {
  const by = { _aSubmitter: { _idRow: 1, _sName: 'Someone', _aSubjectShaper: { _sTextColor: '#ff0000' } } };
  expect(toEntry({ ...record('Mod', 1), ...by })!.look).toMatchObject({ color: '#ff0000' });
  expect(toEntry({ ...record('Game', 1), ...by })!.look).toBeNull();
  expect(toEntry(record('Mod', 1))!.look).toBeNull();
});

test('a title on the box of a member can be read there', () => {
  const style = titleStyle(look({ _sTextColor: '#ffffcc', _sTextHoverColor: '#ffffff' }), 'rgb(255 255 255)')!;
  expect(contrast(style['--title']!, '#ffffff')).toBeGreaterThanOrEqual(4.5);
  expect(contrast(style['--title-hover']!, '#ffffff')).toBeGreaterThanOrEqual(4.5);
});
