import { computed, type ComputedRef, ref, useId } from 'vue';
import { addressOf } from '../../../form/address';
import { useAfterPress } from './useAfterPress';

/** The links of a list of things. `link(one)` goes on the field of each with `v-bind`, `isIn(one)` tells whether someone is in it, and `wrong` is for a line with this `id` below all of them. */
export function useLinks<T extends { id: string; url: string }>(items: () => T[]): { link(one: T): object; isIn(one: T): boolean; id: string; wrong: ComputedRef<string> } {
  const id = useId();
  /** The one that is being typed in, which is not done yet. */
  const writing = ref('');
  const at = ref('');
  const isWrong = (one: T) => one.id !== writing.value && one.url.trim() !== '' && !addressOf(one.url);
  const wrong = computed(() => {
    const all = items().filter(isWrong).map(({ url }) => url.trim());
    return all.length ? `${all.join(', ')} ${all.length === 1 ? 'is not a web address' : 'are no web addresses'}. It looks like https://example.com/something.` : '';
  });
  const tidy = (one: T) => (one.url = addressOf(one.url) || one.url);
  let isOut = false;
  /** A line that comes or goes moves what is below it. */
  const settle = useAfterPress(() => {
    if (isOut) writing.value = at.value = '';
  });
  const link = (one: T) => ({
    type: 'text',
    inputmode: 'url',
    value: one.url,
    'aria-invalid': isWrong(one) || undefined,
    'aria-describedby': isWrong(one) ? id : undefined,
    onFocus: () => {
      isOut = false;
      writing.value = at.value = one.id;
    },
    onInput: (event: Event) => (one.url = (event.target as HTMLInputElement).value),
    onBlur: () => {
      // Then it is the window that lost the focus, and the field gets it back.
      if (!document.hasFocus()) return;
      tidy(one);
      isOut = true;
      settle();
    },
    onKeydown: (event: KeyboardEvent) => {
      if (event.key !== 'Enter') return;
      tidy(one);
      writing.value = '';
    },
  });
  return { link, isIn: (one) => at.value === one.id, id, wrong };
}
