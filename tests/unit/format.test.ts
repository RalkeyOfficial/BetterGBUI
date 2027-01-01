import { expect, test } from 'vitest';
import { ago, dateOf, longAgo, short, size } from '../../src/ui/format';

test.each([[0, '0'], [999, '999'], [1000, '1.0k'], [6498, '6.5k'], [9999, '10k'], [33285, '33k'], [999_999, '1.0M'], [1_101_594, '1.1M']])('%i', (n, text) =>
  expect(short(n)).toBe(text));

const NOW = 1_800_000_000;
test.each([[5, '1m'], [3599, '59m'], [3600, '1h'], [86_399, '23h'], [86_400, '1d'], [30 * 86_400, '30d'], [40 * 86_400, '1mo'], [364 * 86_400, '11mo'], [400 * 86_400, '1y'], [-500, '1m']])(
  '%i seconds ago', (seconds, text) => expect(ago(NOW - seconds, NOW)).toBe(text));

test.each([
  [30, '1 minute ago'],
  [3600, '1 hour ago'],
  [86_400 * 5, '5 days ago'],
  [86_400 * 45, '1 month ago'],
  [86_400 * 800, '2 years ago'],
])('%i seconds is %s', (seconds, said) => expect(longAgo(1e9 - seconds, 1e9)).toBe(said));

test.each([
  [12, '12 B'],
  [320_000, '320 KB'],
  [1_500_000, '1.5 MB'],
  [220_569_614, '221 MB'],
  [3_200_000_000, '3.2 GB'],
])('%i bytes is %s', (bytes, said) => expect(size(bytes)).toBe(said));

test.each([['2027-01-31', '31 January 2027'], ['1970-01-01', '1 January 1970'], ['2027-02-31', ''], ['0000-00-00', ''], ['', '']])('the day %s is "%s"', (date, said) => expect(dateOf(date)).toBe(said));
