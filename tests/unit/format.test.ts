import { expect, test } from 'vitest';
import { ago, short } from '../../src/ui/format';

test.each([[0, '0'], [999, '999'], [1000, '1.0k'], [6498, '6.5k'], [9999, '10k'], [33285, '33k'], [999_999, '1.0M'], [1_101_594, '1.1M']])('%i', (n, text) =>
  expect(short(n)).toBe(text));

const NOW = 1_800_000_000;
test.each([[5, '1m'], [3599, '59m'], [3600, '1h'], [86_399, '23h'], [86_400, '1d'], [30 * 86_400, '30d'], [40 * 86_400, '1mo'], [364 * 86_400, '11mo'], [400 * 86_400, '1y'], [-500, '1m']])(
  '%i seconds ago', (seconds, text) => expect(ago(NOW - seconds, NOW)).toBe(text));
