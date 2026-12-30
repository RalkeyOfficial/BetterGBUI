import type { Item, PlaceKey } from '../../nav/places';
import type { Row } from '../ItemRows.vue';

export const toRow = (item: Item): Row => ({
  key: item.key,
  name: item.name,
  href: item.href,
  desc: item.desc,
  alert: item.place === 'status' ? item.count : null,
  amount: item.count,
});

/** The items of one place, under the headings the design gives them. */
export function itemGroups(items: Item[], place: PlaceKey): { title: string; rows: Row[] }[] {
  const groups = new Map<string, Row[]>();
  for (const item of items.filter((i) => i.place === place)) {
    groups.set(item.group, [...(groups.get(item.group) ?? []), toRow(item)]);
  }
  return [...groups].map(([title, rows]) => ({ title, rows }));
}
