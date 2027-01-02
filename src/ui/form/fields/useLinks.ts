import { ref, useId } from 'vue';
import { addressOf, strangeLinks } from '../../../form/address';
import { useAfterPress } from './useAfterPress';

/** The links of a list of things. `link(one)` goes on the field of each with `v-bind`, `isIn(one)` tells whether someone is in it, and `wrong(one)` is for a line with the id `idOf(one)` below it. */
export function useLinks<T extends { id: string; url: string }>(): { link(one: T): object; isIn(one: T): boolean; idOf(one: T): string; wrong(one: T): string } {
  const id = useId();
  const idOf = (one: T) => `${id}-${one.id}`;
  /** The one that is being typed in, which is not done yet. */
  const writing = ref('');
  const at = ref('');
  const wrong = (one: T) => (one.id === writing.value ? '' : strangeLinks(one.url));
  function tidy(one: T): void {
    const address = addressOf(one.url);
    if (address && address !== one.url) one.url = address;
  }
  let isOut = false;
  /** A line that comes or goes moves what is below it. */
  const settle = useAfterPress(() => {
    if (isOut) writing.value = at.value = '';
  });
  const link = (one: T) => ({
    type: 'text',
    inputmode: 'url',
    value: one.url,
    'aria-invalid': wrong(one) !== '' || undefined,
    'aria-describedby': wrong(one) ? idOf(one) : undefined,
    onFocus: () => {
      isOut = false;
      writing.value = at.value = one.id;
    },
    onInput: (event: Event) => {
      // After Enter it was done for a moment.
      writing.value = one.id;
      one.url = (event.target as HTMLInputElement).value;
    },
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
  return { link, isIn: (one) => at.value === one.id, idOf, wrong };
}
