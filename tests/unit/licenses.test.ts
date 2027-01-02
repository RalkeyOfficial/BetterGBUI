import { readFile } from 'node:fs/promises';
import { beforeEach, expect, test, vi } from 'vitest';
import { LICENSES, licenseText } from '../../src/form/licenses';

const all = LICENSES.flatMap(([, licenses]) => licenses);
const LONG = ['cc0', 'gpl3', 'gpl2', 'agpl3', 'mpl', 'apache'];
const file = (id: string) => readFile(`public/licenses/${id}.txt`, 'utf8');
const wordsOf = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent!.replace(/\s/g, '');

/** The files of the extension, as the browser gives them. */
const load = vi.fn(async (url: string) => new Response(await readFile(url.replace('ext://', 'public/'), 'utf8')));
beforeEach(() => {
  load.mockClear();
  vi.stubGlobal('browser', { runtime: { getURL: (path: string) => `ext:/${path}` } });
  vi.stubGlobal('fetch', load);
});

test('the licenses stand in their groups', () => {
  expect(LICENSES.map(([group, licenses]) => [group, licenses.map((one) => one.id)])).toEqual([
    ['Art, models and sounds', ['by', 'by-sa', 'by-nc', 'by-nc-sa', 'by-nc-nd', 'cc0']],
    ['Programs and scripts', ['gpl3', 'gpl2', 'agpl3', 'mpl', 'apache', 'mit']],
    ['Something else', ['ask', 'own']],
  ]);
  for (const { name, about } of all) expect([name, about]).not.toContain('');
});

test('each license has its seven answers, and a text of one\'s own has none', () => {
  const same = 'only_if_same';
  const open = ['yes', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes'];
  const copyleft = ['yes', same, same, same, same, 'yes', 'yes'];
  expect(Object.fromEntries(all.map((one) => [one.id, one.rights]))).toEqual({
    by: open, 'by-sa': copyleft, 'by-nc': ['yes', 'yes', 'yes', 'yes', 'yes', 'no', 'yes'], 'by-nc-sa': ['yes', same, same, same, same, 'no', 'yes'], 'by-nc-nd': ['yes', 'ask', 'ask', 'ask', 'ask', 'no', 'ask'], cc0: open,
    gpl3: copyleft, gpl2: copyleft, agpl3: copyleft, mpl: copyleft, apache: open, mit: open,
    ask: ['ask', 'ask', 'ask', 'ask', 'ask', 'no', 'ask'], own: [],
  });
});

test('the name and the year stand in the text, as text', async () => {
  const mit = await licenseText('mit', 'A & B', 2027);
  expect(mit).toMatch(/^<p>MIT License<\/p><p>Copyright \(c\) 2027 A &amp; B<\/p><p>Permission is/);
  expect(mit).toContain('(the "Software")');
  expect(await licenseText('by', '<b>$&{year}', 2027)).toBe('<p>© 2027 &lt;b&gt;$&amp;{year}. This work is licensed under a Creative Commons Attribution 4.0 International License.</p><p>https://creativecommons.org/licenses/by/4.0/</p>');
  expect(load).not.toHaveBeenCalled();
});

test.each(all.filter((one) => one.id !== 'own').map((one) => one.id))('nothing is left to fill in for %s', async (id) => {
  const html = await licenseText(id, 'Someone', 2027);
  expect(html.length).toBeGreaterThan(100);
  expect(html).not.toMatch(/\{(name|year)\}/);
});

test.each(LONG)('the complete text of %s comes from its file, and only when it is asked for', async (id) => {
  const html = await licenseText(id, 'Someone', 2027);
  expect(load.mock.calls).toEqual([[`ext://licenses/${id}.txt`]]);
  expect(wordsOf(html)).toBe((await file(id)).replace(/\s/g, ''));
  expect(html.replace(/<\/?p>|<br>/g, '')).not.toMatch(/[<>\n]/);
  expect(html).not.toMatch(/<p>\s*(<br>|<\/p>)/);
});

test('a line break is a <br>, and an empty line starts a new <p>', async () => {
  load.mockResolvedValueOnce(new Response('\n  One\r\nline\n\n \n  Two <2>\n'));
  expect(await licenseText('gpl3', '', 2027)).toBe('<p>One<br>line</p><p>Two &lt;2&gt;</p>');
});

test('a text of one\'s own is not ours to give', async () => {
  expect(await licenseText('own', 'Someone', 2027)).toBe('');
});

test('a text that cannot be loaded, and a license we do not have, is an error', async () => {
  load.mockResolvedValueOnce(new Response('Not found', { status: 404 }));
  await expect(licenseText('gpl3', 'Someone', 2027)).rejects.toThrow();
  load.mockRejectedValueOnce(new TypeError('no'));
  await expect(licenseText('gpl3', 'Someone', 2027)).rejects.toThrow();
  await expect(licenseText('wtfpl', 'Someone', 2027)).rejects.toThrow();
});
