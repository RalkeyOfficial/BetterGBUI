import { onScopeDispose, ref, type Ref } from 'vue';

/** What to search for, a moment after the last key. Nothing at once when the field is empty. */
export function useTyping(wait = 250): { asked: Readonly<Ref<string>>; type(text: string): void } {
  const asked = ref('');
  let timer: ReturnType<typeof setTimeout> | undefined;
  onScopeDispose(() => clearTimeout(timer));
  function type(text: string): void {
    clearTimeout(timer);
    const now = text.trim();
    if (now) timer = setTimeout(() => (asked.value = now), wait);
    else asked.value = '';
  }
  return { asked, type };
}
