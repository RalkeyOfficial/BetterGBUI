import type { SectionCount } from '../../api/lists';
import { bySlug, sectionOf } from '../../nav/sections';
import type { Chip } from '../browse/SectionChips.vue';

/** A button for every section of ours with posts, the fullest first. */
export const sectionChips = (counts: SectionCount[], hrefOf: (model: string) => string): Chip[] =>
  counts
    .filter(({ model }) => {
      const section = bySlug(sectionOf(model).slug);
      return section && !section.own;
    })
    .sort((a, b) => b.count - a.count)
    .map(({ model, count }) => ({ model, name: sectionOf(model).name, count, href: hrefOf(model) }));
