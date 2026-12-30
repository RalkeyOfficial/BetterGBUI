import type { Entry } from '../../api/entries';
import { loadArtwork } from '../../api/games';

const KEY = 'bgbui:home-art';

/** The artwork of one of the games in the picks, another one than last time when there is a choice. */
export async function pickArtwork(picks: Entry[], random = Math.random): Promise<string> {
  let previous = '';
  try {
    previous = localStorage.getItem(KEY) ?? '';
  } catch {
    // Without storage every visit is the first one.
  }
  const games = [...new Set(picks.flatMap((entry) => entry.game?.id ?? []))]
    .map((id) => ({ id, place: random() + (String(id) === previous ? 1 : 0) }))
    .sort((a, b) => a.place - b.place);
  // Small games have none. A few tries are enough for a decoration.
  for (const { id } of games.slice(0, 4)) {
    const src = await loadArtwork(id);
    if (!src) continue;
    try {
      localStorage.setItem(KEY, String(id));
    } catch {
      // Then the same one can come back next time.
    }
    return src;
  }
  return '';
}
