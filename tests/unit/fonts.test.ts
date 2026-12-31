import { expect, test } from 'vitest';
import { fontSources } from '../../src/style/fonts';

const STYLE = 'https://files.gamebanana.com/Member/uberstyles/1.css';
const face = (family: string, src: string, more = '') => `@font-face { font-family: ${family}; src: ${src}; ${more} }`;
/** Reads from a made-up set of files, and keeps what was asked for. */
function files(all: Record<string, string>) {
  const asked: string[] = [];
  const read = async (url: string) => {
    asked.push(url);
    return all[url] ?? '';
  };
  return { asked, read };
}

test('a font comes from where the style gets it', async () => {
  const { read } = files({ [STYLE]: face('"Halo"', 'url(../fonts/halo.woff2) format("woff2")', 'font-weight: 700; font-style: italic') });
  expect(await fontSources(STYLE, ['Halo'], read)).toEqual([
    { family: 'Halo', weight: '700', style: 'italic', range: '', url: 'https://files.gamebanana.com/Member/fonts/halo.woff2' },
  ]);
});

test('only the fonts asked for', async () => {
  const { read } = files({ [STYLE]: face('Halo', 'url(a.ttf)') + face('Other', 'url(b.ttf)') });
  expect((await fontSources(STYLE, ['halo'], read)).map((f) => f.family)).toEqual(['Halo']);
});

test('imports count too, two deep and not in circles', async () => {
  const at = (name: string) => `https://a.example/${name}.css`;
  const { asked, read } = files({
    [STYLE]: `@import url("${at('one')}"); @import '//a.example/one.css'; /* @import url(${at('never')}); */`,
    [at('one')]: `@import url(two.css); @import url(${STYLE});${face('One', 'url(1.ttf)')}`,
    [at('two')]: `@import url(three.css);${face('Two', 'url(2.ttf)')}`,
    [at('three')]: face('Three', 'url(3.ttf)'),
  });
  expect((await fontSources(STYLE, ['One', 'Two', 'Three'], read)).map((f) => f.url).sort()).toEqual(['https://a.example/1.ttf', 'https://a.example/2.ttf']);
  expect(asked.sort()).toEqual([at('one'), at('two'), STYLE]);
});

test('at most ten files are read', async () => {
  const { asked, read } = files({ [STYLE]: Array.from({ length: 30 }, (_, n) => `@import "https://a.example/${n}.css";`).join('') });
  await fontSources(STYLE, ['Halo'], read);
  expect(asked).toHaveLength(10);
});

test.each([
  ['url(http://a.example/x.ttf)', 'https://a.example/x.ttf'],
  ['url(x.eot), url(x.eot?#iefix) format("embedded-opentype"), url(x.woff) format("woff")', 'https://files.gamebanana.com/Member/uberstyles/x.woff'],
  ['local("Halo"), url("x y.ttf")', 'https://files.gamebanana.com/Member/uberstyles/x%20y.ttf'],
  ['url(javascript:alert(1))', undefined],
  ['url(data:font/woff2;base64,AAAA)', undefined],
  ['local("Halo")', undefined],
])('%s', async (src, url) => {
  const { read } = files({ [STYLE]: face('Halo', src) });
  expect((await fontSources(STYLE, ['Halo'], read))[0]?.url).toBe(url);
});

test('odd values are left out and odd CSS is no problem', async () => {
  const { read } = files({ [STYLE]: `@font-face{} @font-face { src: url(a.ttf) } @import; ${face('Halo', 'url(a.ttf)', 'font-weight: calc(1); font-style: x; unicode-range: U+0-7F, U+4??')} @font-face {` });
  expect(await fontSources(STYLE, ['Halo'], read)).toEqual([{ family: 'Halo', weight: 'normal', style: 'normal', range: 'U+0-7F, U+4??', url: 'https://files.gamebanana.com/Member/uberstyles/a.ttf' }]);
});

test('an address in an import can have a ; in it, as those of Google Fonts have', async () => {
  const google = 'https://fonts.example/css2?family=Roboto:wght@400;700&family=Press+Start+2P';
  for (const written of [`@import url("${google}");`, `@import url('${google}');`, `@import "${google}";`]) {
    const { read } = files({ [STYLE]: written, [google]: face('"Press Start 2P"', 'url(https://fonts.example/p.woff2)') });
    expect((await fontSources(STYLE, ['Press Start 2P'], read)).map((f) => f.url), written).toEqual(['https://fonts.example/p.woff2']);
  }
});

test('an older way of writing a font, with a source for old browsers first', async () => {
  const { read } = files({ [STYLE]: `@font-face { font-family: 'Halo'; src: url('halo.eot'); src: url('halo.eot?#iefix') format('embedded-opentype'), url('halo.woff2') format('woff2'), url('halo.svg#halo') format('svg'); }` });
  expect((await fontSources(STYLE, ['Halo'], read)).map((f) => f.url)).toEqual(['https://files.gamebanana.com/Member/uberstyles/halo.woff2']);
});

test.each(['/* ', '@font-face{', '@font-face{ src: url(', '@font-face{ src: url("', '@import ', '@import url(', '@import "', '{', "url('"])('a file full of unclosed %s is read quickly', async (piece) => {
  const { read } = files({ [STYLE]: piece.repeat(1_000_000 / piece.length) });
  const start = performance.now();
  await fontSources(STYLE, ['Halo'], read);
  expect(performance.now() - start).toBeLessThan(500);
});
