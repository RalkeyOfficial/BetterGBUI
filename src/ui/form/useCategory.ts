import { computed, type ComputedRef, type Ref } from 'vue';
import { ApiError } from '../../api/client';
import { loadCategory } from '../../api/games';
import type { Place, PostValues } from '../../form/values';
import { keys } from '../../queries/keys';
import { useLoad } from '../browse/useLoad';

export const nameOfWay = (way: Pick<Place, 'name'>[]): string => way.map(({ name }) => name).join(' > ');

/** Where the post goes. The way there is kept with the post, because GameBanana only tells it level by level. */
export function useCategory(model: string, values: Ref<PostValues>): { path: ComputedRef<Place[]>; /** GameBanana does not have the chosen one. */ isLost: ComputedRef<boolean>; choose(way: Place[]): void } {
  const isKnown = computed(() => values.value.way.at(-1)?.id === values.value.category);
  const { data, error } = useLoad(
    () => loadCategory(model, values.value.category),
    () => [...keys.kept('category', model, values.value.category), 'of a form'],
    () => values.value.category > 0 && !isKnown.value,
  );
  /** Empty when nothing is chosen, or nobody knows what it is called. */
  const path = computed((): Place[] => {
    const { category, way } = values.value;
    if (!category) return [];
    if (isKnown.value) return way;
    return data.value ? [{ id: category, name: data.value.name, inside: 0 }] : [];
  });
  function choose(way: Place[]): void {
    values.value.category = way.at(-1)?.id ?? 0;
    values.value.way = way.map(({ id, name, inside }) => ({ id, name, inside }));
  }
  const isLost = computed(() => values.value.category > 0 && !isKnown.value && error.value instanceof ApiError && error.value.status === 404);
  return { path, isLost, choose };
}
