import { expect, test } from 'vitest';
import { addressOf } from '../../src/form/address';

test.each([
  ['https://youtu.be/acY0lgw8T2E', 'https://youtu.be/acY0lgw8T2E'],
  ['  http://example.com/a b', ''],
  [' http://example.com/a ', 'http://example.com/a'],
  ['github.com/someone/mod', 'https://github.com/someone/mod'],
  ['www.youtube.com/watch?v=a', 'https://www.youtube.com/watch?v=a'],
  ['//giphy.com/gifs/1', 'https://giphy.com/gifs/1'],
  ['HTTPS://Example.com', 'HTTPS://Example.com'],
  ['example.com:8080/a', 'https://example.com:8080/a'],
  ['例え.jp/試作', 'https://例え.jp/試作'],
  ['my video', ''],
  ['https://', ''],
  ['https://nothing', ''],
  ['ftp://example.com/a', ''],
  ['javascript:alert(1)', ''],
  ['someone@example.com', ''],
  ['<iframe src="https://www.youtube.com/embed/a"></iframe>', ''],
  ['', ''],
])('%s as an address is "%s"', (text, address) => {
  expect(addressOf(text)).toBe(address);
});
