import { expect, test } from 'vitest';
import { isGameBanana } from '../../src/origin';

test.each([
  ['https://gamebanana.com/x.css', true],
  ['https://files.gamebanana.com/x.css', true],
  ['https://filecache52.gamebanana.com/x.css', true],
  ['http://files.gamebanana.com/x.css', false],
  ['https://notgamebanana.com/x.css', false],
  ['https://gamebanana.com.example/x.css', false],
  ['https://gamebanana.com@example.com/x.css', false],
  ['file:///etc/passwd', false],
  ['nonsense', false],
])('%s is GameBanana: %s', (url, is) => expect(isGameBanana(url)).toBe(is));
