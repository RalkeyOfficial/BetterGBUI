import { beforeEach, expect, test, vi } from 'vitest';
import type { Entry } from '../../src/api/entries';
import { loadArtwork } from '../../src/api/games';
import { pickArtwork } from '../../src/ui/browse/homeArtwork';

vi.mock('../../src/api/games', () => ({ loadArtwork: vi.fn() }));
const art = vi.mocked(loadArtwork);
const of = (...ids: number[]) => ids.map((id) => ({ game: { id } }) as Entry);

beforeEach(() => {
  localStorage.clear();
  art.mockReset().mockImplementation(async (id) => (id === 3 ? '' : `art-${id}`));
});

test('another game than last time', async () => {
  expect(await pickArtwork(of(1, 1, 2), () => 0.2)).toBe('art-1');
  expect(await pickArtwork(of(1, 1, 2), () => 0.2)).toBe('art-2');
  expect(await pickArtwork(of(2), () => 0.2)).toBe('art-2');
});

test('games without artwork are passed over', async () => {
  expect(await pickArtwork(of(3, 2), () => 0.2)).toBe('art-2');
  expect(await pickArtwork(of(3), () => 0.2)).toBe('');
  expect(await pickArtwork([])).toBe('');
});
