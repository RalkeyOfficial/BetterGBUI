import { shallowRef } from 'vue';
import type { EntryGame } from '../../api/entries';

const KEY = 'bgbui:hidden-games';

function read(): EntryGame[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((g) => Number.isInteger(g?.id) && typeof g.name === 'string') : [];
  } catch {
    // Blocked or damaged storage hides nothing.
    return [];
  }
}

/** Games the visitor does not want to see on the homepage, kept in this browser. */
export const hiddenGames = shallowRef<EntryGame[]>(read());

function save(games: EntryGame[]): void {
  hiddenGames.value = games;
  try {
    localStorage.setItem(KEY, JSON.stringify(games));
  } catch {
    // Then it lasts until the page is closed.
  }
}

export const hideGame = (game: EntryGame): void => {
  if (!hiddenGames.value.some((g) => g.id === game.id)) save([...hiddenGames.value, game]);
};
export const showGame = (id: number): void => save(hiddenGames.value.filter((g) => g.id !== id));
