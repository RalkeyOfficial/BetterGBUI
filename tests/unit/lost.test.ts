import { expect, test } from 'vitest';
import { lostIn } from '../../src/ui/editor/lost';

const video = (query = '?rel=1') => `<div data-youtube-video=""><iframe width="320" height="240" allowfullscreen="true" src="https://www.youtube.com/embed/abcdefghijk${query}" start="0"></iframe></div>`;

test.each([
  '',
  '<p><strong>word</strong></p>',
  '<p><em>word</em></p>',
  '<p><u>word</u></p>',
  '<p><s>word</s></p>',
  '<h1>word</h1>',
  '<h2>word</h2>',
  '<h3>word</h3>',
  '<ul><li><p>word</p></li></ul>',
  '<ol><li><p>word</p></li></ol>',
  '<p><code>word</code></p>',
  '<pre><code>word</code></pre>',
  '<p><span class="Spoiler">word</span></p>',
  '<p><a href="/members/55" data-type="mention" data-id="55" data-label="Maker 55" data-mention-suggestion-char="@">@Maker 55</a></p>',
  video(),
  video(''),
  '<iframe src="//www.youtube-nocookie.com/embed/abcdefghijk"></iframe>',
  '<table style="min-width: 50px;"><colgroup><col style="min-width: 25px;"><col style="min-width: 25px;"></colgroup><tbody><tr><th colspan="1" rowspan="1"><p>a</p></th><th><p>b</p></th></tr><tr><td colspan="2"></td></tr></tbody></table>',
  '<a href="https://x.example" target="_blank" rel="nofollow">x</a>',
  '<p><a class="y" href="/mods/1#z">x</a></p>',
  '<p><img src="http://x.example/a.png?b=1" alt=""><br></p><hr>',
  '<details><summary>More</summary><div data-type="detailsContent"><p>x</p></div></details>',
  'No <b>blocks</b> and <i>o<b>the</b>r</i> <del>names</del>',
  '<b>o</b><b>ne</b> 1 &lt; 2 👍',
  '<p>Some</p>\n\n  <p>white\n  space</p>\n',
  '<p>End</p><p></p><p><br></p><p style="font-size:40px">&nbsp;</p>',
  '<p>never <em>closed',
])('nothing is lost in %s', (html) => {
  expect(lostIn(html, false)).toEqual([]);
  expect(lostIn(html, true)).toEqual([]);
});

test.each([
  ['<p>See <iframe src="https://x.example/a"></iframe></p>', ['<iframe>']],
  [`${video()}<iframe src="https://x.example/a"></iframe>`, ['<iframe>']],
  [video('?start=30'), ['src on <iframe>']],
  ['<p style="font-size:40px">x</p>', ['style on <p>']],
  ['<p style="font-size:40px">x</p><p style="font-size:20px">y</p><p>z</p>', ['style on <p>']],
  ['<font size="5">x</font>', ['<font>']],
  ['<p>H<sub>2</sub>O and 2<sup>2</sup></p>', ['<sub>', '<sup>']],
  ['<p>one <strong>two</strong></p><pre><code>one <strong>two</strong></code></pre>', ['<strong>']],
  ['<p>x</p><script>x</script><textarea>x</textarea>', ['<script>', '<textarea>']],
  ['<p><a name="top"></a><a href="#top">x</a></p>', ['<a>']],
  ['<p id="top"></p><p><img src="/a.png" title="A"></p>', ['id on <p>', 'title on <img>']],
  ['<p><img src="data:image/png;base64,AA"></p>', ['<img>']],
  ['<p><span class="RedColor big">x</span></p>', ['class on <span>']],
  ['<p>x</p><p><video src="/a.mp4"></video></p>', ['<video>']],
  ['<p>x</p><p><audio src="/a.mp3"></audio> </p>', ['<audio>']],
  ['<p>x</p><p><svg><path d="M0 0"></path></svg></p>', ['<svg>']],
  ['<p>x</p><p><object data="/a.swf"></object><br></p>', ['<object>']],
  ['<p>x</p><p><embed src="/a.swf"></p>', ['<embed>']],
  ['<h5>x</h5>', ['<h5>']],
  ['<ol start="3"><li>x</li></ol>', ['start on <ol>']],
  ['<details open><summary>S</summary><p>x</p></details>', ['open on <details>']],
])('%s', (html, lost) => expect(lostIn(html, true)).toEqual(lost));

test.each([
  ['<p><span style="color: #f00">x</span></p>', ['style on <span>']],
  ['<p><span style="color: rgb(255, 0, 0);">x</span></p>', ['style on <span>']],
  ['<p style="text-align: center">x</p>', ['style on <p>']],
  ['<p><mark data-color="#ffff00" style="background-color: #ffff00; color: inherit">x</mark></p>', ['<mark>']],
])('only with free styles: %s', (html, lost) => {
  expect(lostIn(html, false)).toEqual(lost);
  expect(lostIn(html, true)).toEqual([]);
});

test('aligned to the left is how text stands by itself', () => expect(lostIn('<p style="text-align: left">x</p>', false)).toEqual([]));
