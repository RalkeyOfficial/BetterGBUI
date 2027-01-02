import { computed, type ComputedRef, ref, useId } from 'vue';
import { addressOf } from '../../../form/address';

/** The links of a list of things. `link(one)` goes on the field of each with `v-bind`, and `wrong` is for a line with this `id` below all of them. */
export function useLinks<T extends { id: string; url: string }>(items: () => T[]): { link(one: T): object; id: string; wrong: ComputedRef<string> } {
  const id = useId();
  /** The one that is being typed in, which is not done yet. */
  const writing = ref('');
  const isWrong = (one: T) => one.id !== writing.value && one.url.trim() !== '' && !addressOf(one.url);
  const wrong = computed(() => {
    const all = items().filter(isWrong).map(({ url }) => url.trim());
    return all.length ? `${all.join(', ')} ${all.length === 1 ? 'is not a web address' : 'are no web addresses'}. It looks like https://example.com/something.` : '';
  });
  function leave(one: T): void {
    writing.value = '';
    one.url = addressOf(one.url) || one.url;
  }
  const link = (one: T) => ({
    type: 'text',
    inputmode: 'url',
    value: one.url,
    'aria-invalid': isWrong(one) || undefined,
    'aria-describedby': isWrong(one) ? id : undefined,
    onFocus: () => (writing.value = one.id),
    onInput: (event: Event) => (one.url = (event.target as HTMLInputElement).value),
    onBlur: () => leave(one),
    onKeydown: (event: KeyboardEvent) => event.key === 'Enter' && leave(one),
  });
  return { link, id, wrong };
}
