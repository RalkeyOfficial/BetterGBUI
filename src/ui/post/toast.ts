import { shallowRef } from 'vue';

/** A short message at the bottom of the window, about something that has no place of its own. */
export const toast = shallowRef('');

let timer: ReturnType<typeof setTimeout> | undefined;

export function say(message: string): void {
  toast.value = message;
  clearTimeout(timer);
  timer = setTimeout(() => (toast.value = ''), 4000);
}

export async function copy(value: string, done: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
    say(done);
  } catch {
    say('This browser did not allow copying.');
  }
}
