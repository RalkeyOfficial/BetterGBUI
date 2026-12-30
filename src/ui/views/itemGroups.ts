import { type Item, type PlaceKey, whereText } from '../../nav/places';
import { matches } from '../../nav/search';
import type { Row } from '../ItemRows.vue';

export const toRow = (item: Item): Row => ({
  key: item.key,
  name: item.name,
  href: item.href,
  desc: item.desc,
  alert: item.place === 'status' ? item.count : null,
  amount: item.count,
  danger: item.key === 'settings/scrubber',
});

/** The items of one place, under the headings the design gives them. */
export function itemGroups(items: Item[], place: PlaceKey): { title: string; rows: Row[] }[] {
  const groups = new Map<string, Row[]>();
  for (const item of items.filter((i) => i.place === place)) {
    groups.set(item.group, [...(groups.get(item.group) ?? []), toRow(item)]);
  }
  return [...groups].map(([title, rows]) => ({ title, rows }));
}

/** The items that have every word in our name, GameBanana's name, the description or the place, with where to find them. */
export const findItems = (items: Item[], query: string): Row[] =>
  items
    .filter((item) => matches(query.trim(), item.name, item.original, item.desc, whereText(item)))
    .map((item) => {
      const known = item.original.toLowerCase() === item.name.toLowerCase();
      return { ...toRow(item), note: whereText(item) + (known ? '' : `. Called ${item.original} on GameBanana`) };
    });
