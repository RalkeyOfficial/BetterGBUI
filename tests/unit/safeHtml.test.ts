import { expect, test } from 'vitest';
import { safeHtml } from '../../src/ui/safeHtml';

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
