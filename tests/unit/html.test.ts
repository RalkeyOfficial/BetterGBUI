import { expect, test } from 'vitest';
import { linksIn, plainText } from '../../src/nav/html';

test('markup becomes its text', () => {
  expect(plainText('<a href="/members/2">Robin</a> liked <b>it</b> &amp; you')).toBe('Robin liked it & you');
  expect(plainText('  a\n  <img src=x onerror=alert(1)>b ')).toBe('a b');
  expect(plainText(undefined)).toBe('');
});

test('only real web links are taken, with a name', () => {
  const html = `<p><a href="/mods/1">My mod</a> <a href="https://example.com/x">Other</a>
    <a href="javascript:alert(1)">Bad</a> <a>None</a> <a href="/mods/2"><img alt="Picture" src="a.png"></a> <a href="/mods/3"></a></p>`;
  expect(linksIn(html)).toEqual([
    { name: 'My mod', href: 'https://gamebanana.com/mods/1' },
    { name: 'Other', href: 'https://example.com/x' },
    { name: 'Picture', href: 'https://gamebanana.com/mods/2' },
    { name: 'gamebanana.com/mods/3', href: 'https://gamebanana.com/mods/3' },
  ]);
  expect(linksIn(undefined)).toEqual([]);
});

test('words on two lines stay two words', () => {
  expect(plainText('successfully added.<br>But I still')).toBe('successfully added. But I still');
  expect(plainText('<p>Hope this helps.</p><p>Link</p><ul><li>one</li><li>two</li></ul>')).toBe('Hope this helps. Link one two');
  expect(plainText('un<b>believ</b>able')).toBe('unbelievable');
});

test('a link that is no address is left out', () => {
  expect(linksIn('<a href="https://discord: bob">a</a><a href="https://<3">b</a><a href="https://my site.com | other">c</a><a href="/games">Games</a>').map((l) => l.name)).toEqual(['Games']);
});
