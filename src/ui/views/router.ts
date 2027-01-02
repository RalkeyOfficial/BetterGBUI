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
/** The place in the history of what is on screen, counted from where this tab began. Each entry keeps its own. */
let at = 0;
/** The places are only counted within one of these. An entry with another one, or from before there were any, can be on either side. */
let run = '';
const isCounted = (): boolean => history.state?.run === run && typeof history.state.at === 'number';
/** Where the browser is. That is another place for a moment, when Back was pressed and the page on screen stays. */
const atNow = (): number => (isCounted() ? history.state.at : at);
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
  if (atNow() === at) history.replaceState({ at, run, y: Math.round(window.scrollY), pages }, '');
}
const spotHere = (): Spot | null => (typeof history.state?.y === 'number' ? history.state : null);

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
  settle();
  returnTo(spotHere());
  window.addEventListener('pagehide', saveSpot);
  window.addEventListener('popstate', follow);
}

/** Counts on from the entry the browser is at, or begins anew there. */
function settle(): void {
  const { state } = history;
  const isOurs = typeof state?.at === 'number' && typeof state.run === 'string';
  at = isOurs ? state.at : 0;
  run = isOurs ? state.run : crypto.randomUUID();
  history.replaceState({ ...state, at, run }, '');
}

let returning: ReturnType<typeof setTimeout> | undefined;
/** Shows what the browser went to. */
function follow(): void {
  clearTimeout(returning);
  const isKnown = isCounted();
  const to = atNow();
  // Back from a page that did not get its turn.
  if (isKnown && to === at) {
    if (location.href !== address.value.href) setAddress(address.value);
    return;
  }
  const url = new URL(location.href);
  const next = parseView(url);
  if (!next) return location.reload();
  const go = () => {
    clearTimeout(returning);
    if (!isKnown) history.back();
    else if (atNow() === to) follow();
    else history.go(to - atNow());
  };
  if (!mayLeave(url, go)) {
    // Nobody knows on which side the page on screen is, so it gets a new entry behind this one.
    if (!isKnown) return history.pushState({ at, run }, '', address.value);
    // The browser went there already. It waits a moment, because Back can be pressed twice.
    returning = setTimeout(() => history.go(at - atNow()), 30);
    return;
  }
  settle();
  returnTo(spotHere());
  pages = 1;
  show(next, url);
  if (!back?.y) window.scrollTo(0, 0);
}

/** Whether the page on screen makes place for this address, or for a page that is not ours when it is null. After a no it can still do it later, with `go`. */
type Guard = (to: URL | null, go: () => void) => boolean;
const always: Guard = () => true;
let mayLeave = always;
/** Only one page can guard at a time. Gives what stops it. */
export function guardLeaving(ask: Guard): () => void {
  mayLeave = ask;
  return () => {
    if (mayLeave === ask) mayLeave = always;
  };
}
/** Does what takes the visitor away from our pages, once the page on screen agrees. */
export function leave(go: () => void): void {
  if (mayLeave(null, go)) go();
}

/** Opens one of our own pages without loading a new one. */
export function goTo(href: string): void {
  const url = new URL(href);
  const next = parseView(url);
  if (!next) return leave(() => location.assign(href));
  if (!mayLeave(url, () => goTo(href))) return;
  if (url.href !== location.href) {
    saveSpot();
    at = atNow() + 1;
    history.pushState({ at, run }, '', url);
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
  history.replaceState({ at, run }, '', url);
  address.value = url;
}

/** Completes the address of what is on screen. Its place in the history and where the visitor was on the page stay. */
export function setAddress(url: URL): void {
  address.value = url;
  // On its way back, the address follows once it is there.
  if (atNow() === at) history.replaceState(history.state, '', url);
}

/** Lets plain clicks on links to our views skip loading a page. New tabs and other links stay as they are. */
export function followViewLinks(event: MouseEvent): void {
  const plain = event.button === 0 && !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey);
  const a = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
  if (!view.value || !plain || !a || a.target || !parseView(new URL(a.href))) return;
  event.preventDefault();
  goTo(a.href);
}
