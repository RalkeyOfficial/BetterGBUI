import { type Ref, shallowRef } from 'vue';
import { parseView, type View, viewHref } from '../../mode';
import { PLACES } from '../../nav/places';

const view = shallowRef<View | null>(null);

export function titleOf({ name, section }: View): string {
  if (name === 'settings') return `${PLACES[section ?? 'account'].title} - Settings`;
  return `${name === 'all' ? 'All pages' : PLACES[name].title} - GameBanana`;
}

/** The view on screen, once `startRouter` has run. */
export const useView = (): Ref<View> => view as Ref<View>;

export function startRouter(first: View): void {
  view.value = first;
  window.addEventListener('popstate', () => {
    const next = parseView(new URL(location.href));
    if (next) view.value = next;
    else location.reload();
  });
}

export function goTo(next: View): void {
  if (viewHref(next) !== location.href) history.pushState(null, '', viewHref(next));
  view.value = parseView(new URL(location.href));
  window.scrollTo(0, 0);
}

/** Lets plain clicks on links to our views skip loading a page. New tabs and other links stay as they are. */
export function followViewLinks(event: MouseEvent): void {
  const plain = event.button === 0 && !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey);
  const a = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
  const next = view.value && plain && a && parseView(new URL(a.href));
  if (!next) return;
  event.preventDefault();
  goTo(next);
}
