import { partialMatchKey, type QueryKey } from '@tanstack/vue-query';
import { queryClient } from './client';
import { keys } from './keys';

const NAME = 'bgbui:old';
/** A change tells of several things, one after the other. */
const PAUSE = 100;

/** GameBanana's own scripts can read and fake this too, so it only says what to ask again. */
function read(message: string): QueryKey[] | null {
  try {
    const all: unknown = JSON.parse(message);
    const isPlain = (part: unknown) => typeof part === 'string' || typeof part === 'number';
    // What a list is of stands in its key as an object.
    const isFlat = (part: unknown) => typeof part === 'object' && part !== null && !Array.isArray(part) && Object.values(part).every(isPlain);
    const ours = (key: unknown) => Array.isArray(key) && Object.hasOwn(keys, key[0]) && key.every((part) => isPlain(part) || isFlat(part));
    return Array.isArray(all) && all.every(ours) ? all : null;
  } catch {
    return null;
  }
}

/** Tells the other tabs of the browser what they have to ask again. */
export function tellTabs(old: QueryKey[]): void {
  if (!old.length) return;
  try {
    localStorage.setItem(NAME, JSON.stringify(old));
    localStorage.removeItem(NAME);
  } catch {
    // They find out when they ask again by themselves.
  }
}

/** Follows what other tabs tell. A tab nobody looks at waits with asking. Gives a way to stop. */
export function listenToTabs(reloadAccount: () => void): () => void {
  const told = new Map<string, QueryKey>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  function ask(): void {
    if (document.visibilityState === 'hidden') return;
    const all = [...told.values()];
    told.clear();
    // In one go, because they can overlap.
    queryClient.invalidateQueries({ predicate: (query) => all.some((key) => partialMatchKey(query.queryKey, key)) }).catch(() => {});
    if (all.some(([name]) => name === keys.account[0])) reloadAccount();
  }
  function hear({ key, newValue }: StorageEvent): void {
    const old = key === NAME && newValue ? read(newValue) : null;
    if (!old) return;
    for (const one of old) told.set(JSON.stringify(one), one);
    clearTimeout(timer);
    timer = setTimeout(ask, PAUSE);
  }
  window.addEventListener('storage', hear);
  document.addEventListener('visibilitychange', ask);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('storage', hear);
    document.removeEventListener('visibilitychange', ask);
  };
}
