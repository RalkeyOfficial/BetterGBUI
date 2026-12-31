import { expect, test } from 'vitest';
import { editHtml, postHtml, safeHtml } from '../../src/ui/safeHtml';

test.each([
  ['<p onclick="x()" style="position:fixed">Hi <b class="z">you</b></p>', '<p>Hi <b>you</b></p>'],
  ['a<br>b<script>alert(1)</script><style>*{}</style>', 'a<br>b'],
  ['<div>One <span>two</span></div>', 'One two<br>'],
  ['<a href="javascript:alert(1)">bad</a>', 'bad'],
  ['<a href="/wikis/1" onmouseover="x">ok</a>', '<a href="https://gamebanana.com/wikis/1" rel="noopener">ok</a>'],
  ['<img src=x onerror=alert(1)><iframe src="https://a.b"></iframe><svg><a href="https://a.b">t</a></svg>', ''],
  ['<h1>Big</h1><ul><li>1</li></ul>', '<h3>Big</h3><ul><li>1</li></ul>'],
  ['1 &lt; 2 &amp; <i>3</i>', '1 &lt; 2 &amp; <i>3</i>'],
  ['<div>Read the rules.</div><div>Then upload.</div>', 'Read the rules.<br>Then upload.<br>'],
  ['<table><tr><td>A</td><td>B</td></tr></table>', 'A B <br>'],
  ['', ''],
])('%s', (html, clean) => expect(safeHtml(html)).toBe(clean));

const shown = (html: string) => postHtml(html).html;
const video = '<button type="button" class="film" data-video="acY0lgw8T2E">Play the video</button>';

test.each([
  ['<p>Hi <span class="RedColor SelectedElement">red</span></p>', '<p>Hi <span class="RedColor">red</span></p>'],
  ['<span class="Spoiler">it dies</span>', '<span class="Spoiler" tabindex="0" role="button" aria-label="Spoiler" aria-expanded="false">it dies</span>'],
  ['<div class="evil">a</div>', '<div>a</div>'],
  ['<span style="font-size:99px">a</span>', '<span>a</span>'],
  ['<s>a</s><del>b</del><hr><sub>c</sub>', '<s>a</s><del>b</del><hr><sub>c</sub>'],
  ['<h1>A</h1><h2>B</h2><h6>C</h6>', '<h3>A</h3><h4>B</h4><h5>C</h5>'],
  ['<details open="" ontoggle="x()"><summary>More</summary>Text</details>', '<details open=""><summary>More</summary>Text</details>'],
  ['<table><tbody><tr><td colspan="2" onclick="x">A</td></tr></tbody></table>', '<table><tbody><tr><td colspan="2">A</td></tr></tbody></table>'],
  ['<td colspan="99999">A</td>', 'A'],
  ['<img src="//a.b/c.png" onerror="x()" width="9999" alt="Map">', '<img src="https://a.b/c.png" alt="Map" width="9999" loading="lazy">'],
  ['<img src="http://a.b/c.png">', '<img src="https://a.b/c.png" alt="" loading="lazy">'],
  ['<img src="data:image/svg+xml,x"><img src="javascript:alert(1)"><img>', ''],
  ['<img src="https://a.b/s.gif" class="smilies" alt=":)">', '<img src="https://a.b/s.gif" alt=":)" loading="lazy" class="smilies">'],
  ['<iframe src="https://www.youtube.com/embed/acY0lgw8T2E"></iframe>', video],
  ['<iframe src="//www.youtube-nocookie.com/embed/acY0lgw8T2E?rel=0"></iframe>', video],
  ['<iframe src="https://evil.example/youtube.com/embed/acY0lgw8T2E"></iframe>', '<a href="https://evil.example/youtube.com/embed/acY0lgw8T2E" rel="noopener">evil.example</a>'],
  ['<iframe src="javascript:alert(1)"></iframe><iframe srcdoc="<script>1</script>"></iframe>', ''],
  ['<a href="/members/5" data-type="mention" data-id="5" class="x">@Sam</a>', '<a href="https://gamebanana.com/members/5" rel="noopener" class="mention">@Sam</a>'],
  ['<a href="//a.b/c">x</a> <a href="#top">y</a> <a href=" java\nscript:alert(1)">z</a>', '<a href="https://a.b/c" rel="noopener">x</a> y z'],
  ['<ul data-type="taskList"><li data-checked="true"><label><input type="checkbox" checked><span></span></label><div><p>Done</p></div></li></ul>', '<ul class="tasks"><li class="done"><span></span><div><p>Done</p></div></li></ul>'],
  ['<form action="https://evil.example"><input name="password"><button>Log in</button></form>', 'Log in'],
  ['<font color="#ff4e4e">a</font>', '<span style="color: #ff4e4e">a</span>'],
  ['<span style="color: #ff4e4e; position: fixed; background: url(//x)">a</span>', '<span style="color: #ff4e4e">a</span>'],
  ['<p style="text-align:center">a</p>', '<p style="text-align: center">a</p>'],
  ['<b>never closed <i>twice', '<b>never closed <i>twice</i></b>'],
  ['<CBasePlayer>kept</CBasePlayer>', 'kept'],
  ['<svg><style>*{}</style><a xlink:href="javascript:1">x</a></svg><math><mtext></math>', ''],
  ['<noscript><p title="</noscript><img src=x onerror=alert(1)>">', ''],
])('post text: %s', (html, clean) => expect(shown(html)).toBe(clean));

test('what a post is made of', () => {
  const made = postHtml('<h1>One <b>two</b></h1><p>abc</p><h2> </h2><h2>Three</h2><img src="https://a.b/c.png">', true);
  expect(made.heads).toEqual([{ level: 1, id: 'head-0', name: 'One two' }, { level: 2, id: 'head-1', name: 'Three' }]);
  expect(made.html).toContain('<h3 id="head-0">One <b>two</b></h3>');
  expect(made).toMatchObject({ pictures: 1, length: 16 });
  expect(postHtml('')).toEqual({ html: '', heads: [], pictures: 0, length: 0 });
});

test.each([
  ['<h1>A</h1><p onclick="x">b</p>', '<h1>A</h1><p>b</p>'],
  ['<iframe src="https://www.youtube.com/embed/acY0lgw8T2E" width="1"></iframe>', '<div data-youtube-video=""><iframe src="https://www.youtube.com/embed/acY0lgw8T2E" width="1"></iframe></div>'],
  ['<a href="/members/5" data-type="mention" data-id="5">@Sam</a>', '<a href="https://gamebanana.com/members/5" data-type="mention" data-id="5">@Sam</a>'],
  ['<span style="color:#123456;background-color:#ffffff">a</span>', '<span style="color: #123456; background-color: #ffffff">a</span>'],
  ['<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox"></label><div><p>x</p></div></li></ul>', '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><div><p>x</p></div></li></ul>'],
  ['<span class="Spoiler">x</span><img src="https://a.b/c.png" alt="y" onload="x">', '<span class="Spoiler">x</span><img src="https://a.b/c.png" alt="y">'],
  ['<script>1</script><a href="javascript:1">x</a>', 'x'],
  ['<mark data-color="#ff0" style="background-color: #ff0; color: inherit">x</mark>', '<mark style="background-color: #ff0" data-color="#ff0">x</mark>'],
  ['<details><summary>S</summary><div data-type="detailsContent"><p>x</p></div></details>', '<details><summary>S</summary><div data-type="detailsContent"><p>x</p></div></details>'],
  ['<img src="https://a.b/c.png" width="200" height="1e9">', '<img src="https://a.b/c.png" alt="" width="200">'],
])('text for the editor: %s', (html, clean) => expect(editHtml(html)).toBe(clean));

test.each([
  ['<mark data-color="#ffff00" style="background-color: #ffff00">x</mark>', '<mark style="background-color: #ffff00; color: #111111">x</mark>'],
  ['<mark data-color="#220000">x</mark>', '<mark style="background-color: #220000; color: #ffffff">x</mark>'],
  ['<mark style="background-color: url(x)">x</mark>', '<mark>x</mark>'],
  ['<img src="https://a.b/c.png" width="200">', '<img src="https://a.b/c.png" alt="" width="200" loading="lazy">'],
])('highlights and sizes: %s', (html, clean) => expect(postHtml(html).html).toBe(clean));

test('colours in a text are made readable on the box they are in', () => {
  const html = '<p style="color: #ffffcc">x</p>';
  expect(postHtml(html).html).toBe(html);
  expect(postHtml(html, false, 'rgb(255 255 255)').html).not.toContain('#ffffcc');
});
