import type { Ref } from 'vue';

export interface Order {
  /** Dragging begins. */
  start(id: string): void;
  /** What is dragged takes the place of this one, also in another list. Of a list with nothing in it, give its own id. */
  over(id: string): void;
  end(): void;
  /** One place on with 1 or back with -1. At the end of a list it goes on in the next one. */
  by(id: string, step: number): void;
}

/** Moves things with the mouse and with buttons, in one list or between several. The lists themselves are changed, so they have to be reactive. */
export function useOrder<T extends { id: string }>(list: Readonly<Ref<T[]>> | (() => { id: string; items: T[] }[])): Order {
  const lists = () => (typeof list === 'function' ? list() : [{ id: '', items: list.value }]);
  interface Place { items: T[]; at: number }

  function placeOf(id: string): Place | undefined {
    const items = lists().find((one) => one.items.some((item) => item.id === id))?.items;
    return items && { items, at: items.findIndex((item) => item.id === id) };
  }
  function move(from: Place, to: Place) {
    to.items.splice(to.at, 0, ...from.items.splice(from.at, 1));
  }

  let dragged = '';
  /** A large one can still be under the mouse after it made way, and may not make way back. */
  let last = '';
  return {
    start(id) {
      dragged = id;
      last = '';
    },
    over(id) {
      if (!dragged || id === last) return;
      last = id;
      const from = placeOf(dragged);
      const empty = lists().find((one) => one.id === id && !one.items.length);
      const to = empty ? { items: empty.items, at: 0 } : placeOf(id);
      if (from && to) move(from, to);
    },
    end() {
      dragged = '';
    },
    by(id, step) {
      const from = placeOf(id);
      if (!from) return;
      const { items, at } = from;
      if (items[at + step]) return move(from, { items, at: at + step });
      const all = lists();
      const next = all[all.findIndex((one) => one.items.some((item) => item.id === id)) + step]?.items;
      if (next) move(from, { items: next, at: step > 0 ? 0 : next.length });
    },
  };
}
