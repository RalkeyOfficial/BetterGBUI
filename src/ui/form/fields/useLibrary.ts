import { computed, type ComputedRef } from 'vue';
import { tagsFor } from '../../../form/suggest';
import { keys } from '../../../queries/keys';
import { type Loaded, useLoad } from '../../browse/useLoad';
import { useForm } from '../useForm';

type Library = Awaited<ReturnType<typeof tagsFor>>;

/** The tags GameBanana has for the chosen category, and those on the post that came from another category and are not in there. */
export function useLibrary(wanted: () => boolean): Loaded<Library> & { strangers: ComputedRef<string[]> } {
  const { values } = useForm();
  const loaded = useLoad(() => tagsFor(values.value.category), () => [...keys.kept('tags', values.value.category), 'of a form'], wanted);
  const strangers = computed(() => {
    const here = new Set(loaded.data.value?.flatMap(([, tags]) => tags));
    return loaded.data.value ? values.value.library.filter((tag) => values.value.tags.includes(tag) && !here.has(tag)) : [];
  });
  return { ...loaded, strangers };
}
export const quoted = (tags: string[]): string => tags.map((tag) => `"${tag}"`).join(', ');
