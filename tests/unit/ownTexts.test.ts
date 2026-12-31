import { expect, test } from 'vitest';
import { readTemplate } from '../../src/api/ownTexts';
import { postHtml } from '../../src/ui/safeHtml';

const module = (inside: string) => `<module class="PageModule">${inside}</module>`;
const words = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent!.replace(/\s+/g, ' ').trim();
/** Everything a visitor would read. */
const read = (template: string) => readTemplate(template).texts.map(({ title, html }) => words(`${title} ${postHtml(html).html}`)).join(' | ');

test('a layout with only parts of GameBanana has no texts', () => {
  const template = `?>\n<row>\r\n\t<column class="xs-12"><?= $d["_aModules"]["_sIdentity"] ?>\n<?= $d["_aModules"]["_sBio"] ?></column></row>\n<?`;
  expect(readTemplate(template)).toEqual({ texts: [], apps: 0 });
  expect(readTemplate('')).toEqual({ texts: [], apps: 0 });
});

test('own blocks have a title and a text', () => {
  const { texts } = readTemplate(`?><row><column>${module('<h2>Hello &amp; welcome</h2><div class="Content"><p>I make <b>maps</b></p></div>')}<div id="x" class="PageModule">No title</div></column></row><?`);
  expect(texts.map(({ title, wide }) => [title, wide])).toEqual([['Hello & welcome', false], ['', false]]);
  expect(texts[0]!.html).toContain('<b>maps</b>');
  expect(texts[0]!.html).not.toContain('Hello');
});

test('a text outside of any block is kept', () => {
  expect(read('?>Loose words<row><column><?= $d["_aModules"]["_sBio"] ?> and more</column></row><?')).toBe('Loose words and more');
});

test('texts from 160 characters or three pictures are wide', () => {
  const wide = (inside: string) => readTemplate(module(inside)).texts[0]!.wide;
  expect(wide('a'.repeat(159))).toBe(false);
  expect(wide('a'.repeat(160))).toBe(true);
  expect(wide('<img src="https://a.example/1.png">'.repeat(2))).toBe(false);
  expect(wide('<img src="https://a.example/1.png">'.repeat(3))).toBe(true);
});

test('a block without a word or picture is left out', () => {
  expect(readTemplate(`${module('<div> &nbsp; </div>')}${module('<hr>')}${module('<style>a { color: red }</style><script>alert("hi")</script>')}`).texts).toEqual([]);
});

test('a block with only a title keeps it', () => {
  expect(read(module('<h1>Closed until May</h1>'))).toBe('Closed until May');
});

test('code never shows, whatever is in it', () => {
  expect(read(`?>${module('One <?= $d["a"] > 1 ? "x ?> y" : \'>\' ?>two')}<?php if (1 > 0) { ?>three<?php } ?><?`)).toBe('One two | three');
  expect(read(module('<a href="<?= $d["_sUrl"] ?>/x" title="<?= 1 > 0 ?>">link</a> after'))).toBe('link after');
  // A quote that never ends.
  expect(read(module('One <?= $d["a ?>two'))).toBe('One two');
  expect(read(`${module('One')}<?= $d["never closed"]`)).toBe('One');
});

test('comments, also around code, take nothing else along', () => {
  expect(read(`<!--?= $d["_aThirdPartyModules"]["_sA"] ?-->${module('One')}<!--<?= $d["_aModules"]["_sBio"] ?>-->${module('Two')}<!---->${module('Three')}<!--${module('Hidden')}-->`)).toBe('One | Two | Three');
  expect(read(`${module('One')}<!-- never closed ${module('Two')}`)).toContain('Two');
});

test('unclosed elements lose no text', () => {
  const said = read('<row><column><module class="PageModule"><h2>First</h2><div>One<module class="PageModule"><h2>Second</h2>Two</row><p>Three');
  for (const word of ['First', 'One', 'Second', 'Two', 'Three']) expect(said).toContain(word);
});

test('words in different blocks stay apart', () => {
  expect(read(module('<dl><dt>Tools</dt><dd>Hammer</dd><dd>Blender</dd></dl><section>End</section>'))).toBe('ToolsHammerBlenderEnd');
  expect(postHtml(readTemplate(module('<dl><dt>Tools</dt><dd>Hammer</dd></dl>')).texts[0]!.html).html).toBe('<div><div><strong>Tools</strong></div><div>Hammer</div></div>');
});

test('apps by others are counted, unless they are in a comment', () => {
  expect(readTemplate('<?= $d["_aThirdPartyModules"]["_sOne"] ?><!--<?= $d["_aThirdPartyModules"]["_sTwo"] ?>--><?= $d["_aThirdPartyModules"]["_sThree"] ?>').apps).toBe(2);
});

test('nothing hostile gets through the filter for posts', () => {
  const { texts } = readTemplate(module('<img src=x onerror=alert(1)><a href="javascript:alert(1)">bad</a><svg onload=alert(1)></svg><form action="https://evil.example"><input name=password></form><iframe src="https://evil.example/x"></iframe><b style="position:fixed;color:#ff0000" onclick="x()">text</b>'));
  const { html } = postHtml(texts[0]!.html);
  expect(html).not.toMatch(/javascript|onerror|onclick|onload|<form|<input|<iframe|<svg|position/i);
  expect(html).toContain('text');
});

test.each(['<?= ', '<?', '?>', '<!--', '/*', "'", '"', '<h2>', '<script>', '$d["'])('a layout full of unclosed %s is read quickly', (piece) => {
  const start = performance.now();
  readTemplate(piece.repeat(20_000));
  expect(performance.now() - start).toBeLessThan(1500);
});
