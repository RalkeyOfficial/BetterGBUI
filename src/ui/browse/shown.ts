import { reactive } from 'vue';

const shown = reactive(new Set<string>());

/** Whether the visitor chose to see something sensitive, for as long as the page is open. */
export const isShown = (key: string): boolean => shown.has(key);
export const showAnyway = (key: string): void => void shown.add(key);
