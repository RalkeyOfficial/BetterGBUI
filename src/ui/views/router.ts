import { type Ref, shallowRef } from 'vue';
import { parseView, type View } from '../../mode';
import { PLACES } from '../../nav/places';
import { sectionOf } from '../../nav/sections';

/** Where the visitor was on a page, kept with its entry in the browser's history. */
interface Spot {
  y: number;
  /** How many pages of its list were loaded. */
  pages: number;
}

const view = shallowRef<View | null>(null);
const address = shallowRef(new URL(location.href));
let pages = 1;
let back: Spot | null = null;
let stopReturning = () => {};

const SITE = 'GameBanana';
const STUDIO_LISTS = { ranks: 'Studio ranks', awards: 'Studio awards', open: 'Open positions' };

export function titleOf(view: View): string {
  switch (view.name) {
    case 'home':
      return SITE;
    case 'games':
      return `Games - ${SITE}`;
    case 'search':
      return `Search - ${SITE}`;
    case 'section':
      return `${sectionOf(view.model).name} - ${SITE}`;
    case 'featured':
      return `Best of ${SITE}`;
    // The page itself puts its name here once it knows it.
    case 'game':
    case 'category':
    case 'post':
    case 'member':
    case 'guild':
      return SITE;
    case 'community':
      if (view.list) return `${STUDIO_LISTS[view.list]} - ${SITE}`;
      if (view.tab === 'spotlight') return `Community - ${SITE}`;
      return `${view.tab === 'replies' ? 'Latest replies' : sectionOf(view.tab).name} - ${SITE}`;
    case 'start':
      return `Upload - ${SITE}`;
    case 'add':
      return `Add a ${sectionOf(view.model).one.toLowerCase()} - ${SITE}`;
    case 'settings':
      return `${PLACES[view.section].title} - Settings`;
    default:
      return `${view.name === 'all' ? 'All pages' : PLACES[view.name].title} - ${SITE}`;
  }
}

/** The view on screen, once `startRouter` has run. */
export const useView = (): Ref<View> => view as Ref<View>;

/** The address on screen, with the order and filters of a list. */
export const useAddress = (): Ref<URL> => address;

/** Whether the visitor came to what is on screen with Back or Forward. */
export const cameBack = (): boolean => back !== null;

/** The number of pages to load at once, more than one after coming back to a list. */
export const pagesToShow = (): number => Math.min(back?.pages ?? 1, 6);

export function rememberPages(count: number): void {
  pages = count;
}

function saveSpot(): void {
  history.replaceState({ y: Math.round(window.scrollY), pages } satisfies Spot, '');
}

const LONGEST = 30_000;
const FILLING = 4000;

/** Goes back to where the visitor was, and stays there while the page above it is still filling up. */
function returnTo(spot: Spot | null): void {
  stopReturning();
  back = spot;
  if (!spot?.y) return;
  let arrived = false;
  let timer = setTimeout(() => stop(), LONGEST);
  const go = () => {
    window.scrollTo(0, spot.y);
    if (arrived || Math.abs(window.scrollY - spot.y) > 1) return;
    arrived = true;
    clearTimeout(timer);
    timer = setTimeout(stop, FILLING);
  };
  const stop = () => {
    clearTimeout(timer);
    observer.disconnect();
    for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) window.removeEventListener(type, stop, true);
  };
  const observer = new ResizeObserver(go);
  observer.observe(document.body);
  for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) window.addEventListener(type, stop, true);
  stopReturning = stop;
}

function show(next: View, url: URL): void {
  address.value = url;
  view.value = next;
}

export function startRouter(first: View): void {
  show(first, new URL(location.href));
  history.scrollRestoration = 'manual';
  returnTo(history.state as Spot | null);
  window.addEventListener('pagehide', saveSpot);
  window.addEventListener('popstate', () => {
    const url = new URL(location.href);
    const next = parseView(url);
    if (!next) return location.reload();
    // The browser went there already, so the page on screen gets its address back.
    if (!mayLeave(url)) return history.pushState(null, '', address.value);
    returnTo(history.state as Spot | null);
    pages = 1;
    show(next, url);
    if (!back?.y) window.scrollTo(0, 0);
  });
}

const always = () => true;
/** Whether the page on screen can make place for this address, which it can ask the visitor. */
let mayLeave: (to: URL) => boolean = always;
/** Only one page can guard at a time. Gives what stops it. */
export function guardLeaving(ask: (to: URL) => boolean): () => void {
  mayLeave = ask;
  return () => {
    if (mayLeave === ask) mayLeave = always;
  };
}

/** Opens one of our own pages without loading a new one. */
export function goTo(href: string): void {
  const url = new URL(href);
  const next = parseView(url);
  if (!next) return location.assign(href);
  if (!mayLeave(url)) return;
  if (url.href !== location.href) {
    saveSpot();
    history.pushState(null, '', url);
  }
  stopReturning();
  back = null;
  pages = 1;
  show(next, url);
  window.scrollTo(0, 0);
}

/** Changes the order or filters in the address. Nothing is added to the history, so Back leaves the list. */
export function setQuery(change: Record<string, string | null>): void {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(change)) {
    if (value === null || value === '') url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  stopReturning();
  back = null;
  pages = 1;
  history.replaceState(null, '', url);
  address.value = url;
}

/** Completes the address of what is on screen. Its place in the history and where the visitor was on the page stay. */
export function setAddress(url: URL): void {
  history.replaceState(history.state, '', url);
  address.value = url;
}

/** Lets plain clicks on links to our views skip loading a page. New tabs and other links stay as they are. */
export function followViewLinks(event: MouseEvent): void {
  const plain = event.button === 0 && !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey);
  const a = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
  if (!view.value || !plain || !a || a.target || !parseView(new URL(a.href))) return;
  event.preventDefault();
  goTo(a.href);
}
