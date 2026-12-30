import { ORIGIN, gb } from './origin';

const SECTION_KEYS = ['account', 'privacy', 'appearance', 'profile', 'creating', 'other'] as const;
const VIEW_NAMES = ['settings', 'activity', 'people', 'status', 'uploads', 'all'] as const;

export type SectionKey = (typeof SECTION_KEYS)[number];
export type ViewName = (typeof VIEW_NAMES)[number];
export interface View {
  name: ViewName;
  section?: SectionKey;
}
export type Mode = { kind: 'replaced'; view: View } | { kind: 'framed' } | { kind: 'original'; failed: boolean };

const ORIGINAL = 'bgbui:original';
const ONCE = 'bgbui:once';

export function viewHref(view: View): string {
  return `${ORIGIN}/?bgbui=${view.name}${view.section ? `/${view.section}` : ''}`;
}

export function parseView(url: URL): View | null {
  if (/^\/members\/settings\/\d+\/?$/.test(url.pathname)) return { name: 'settings', section: 'account' };
  if (url.pathname !== '/') return null;
  const [first, second] = (url.searchParams.get('bgbui') ?? '').split('/');
  const name = VIEW_NAMES.find((v) => v === first);
  if (!name) return null;
  if (name !== 'settings') return { name };
  return { name, section: SECTION_KEYS.find((s) => s === second) ?? 'account' };
}

/** GameBanana's own page for an address, which for our views is the closest one it has. No visitor means we do not know who it is. */
export function originalHref(url: URL, visitor: { id: number | null } | null): string {
  const view = parseView(url);
  if (!view || url.pathname !== '/') return url.href;
  if (view.name === 'all' || !visitor) return gb('/');
  return gb(visitor.id ? `/members/settings/${visitor.id}` : '/members/account/login');
}

export function decideMode(url: URL, store: Storage): Mode {
  try {
    if (store.getItem(ONCE) === url.href) {
      store.removeItem(ONCE);
      return { kind: 'original', failed: true };
    }
    if (store.getItem(ORIGINAL)) return { kind: 'original', failed: false };
  } catch {
    // Storage can be blocked by the browser. Then there are no flags.
  }
  const view = parseView(url);
  return view ? { kind: 'replaced', view } : { kind: 'framed' };
}

export function showOriginal(store: Storage): void {
  store.setItem(ORIGINAL, '1');
}

export function leaveOriginal(store: Storage): void {
  store.removeItem(ORIGINAL);
}

/** Lets the next load of `href` show GameBanana's own page. */
export function fallBackOnce(href: string, store: Storage): void {
  store.setItem(ONCE, href);
}
