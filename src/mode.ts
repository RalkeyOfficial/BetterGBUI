import { bySlug, sectionOf } from './nav/sections';
import { ORIGIN, gb } from './origin';

const SECTION_KEYS = ['account', 'privacy', 'appearance', 'profile', 'creating', 'other'] as const;
const PLACE_NAMES = ['activity', 'people', 'status', 'uploads', 'all'] as const;
/** Tabs of a game that are not a section, with the part of GameBanana's address for them. */
const GAME_TABS = { start: 'start', featured: 'featured', replies: 'discussions' } as const;

/** Tabs of a post with the part of GameBanana's address for them. Overview has none. */
const POST_TABS = {
  files: 'download',
  updates: 'updates',
  issues: 'issues',
  todos: 'todos',
  license: 'license',
  likes: 'likes',
  subscribers: 'subscribers',
  collections: 'collections',
  thankers: 'thankers',
} as const;

/** Tabs of a member with GameBanana's address for them, and for a tab with several lists the names of those. */
const MEMBER_TABS = {
  submissions: { path: 'submissions' },
  featured: { path: 'featured' },
  discussions: { path: 'discussions' },
  network: { path: 'network', parts: ['buddies', 'subscribers', 'subscriptions', 'studios', 'clubs'] },
  medals: { path: 'stats', parts: ['medals', 'medalprogress'] },
  lists: { path: 'lists', parts: ['likes', 'thankedsubs', 'votedpolls', 'ratedideas', 'contributedbounties', 'awardedbounties', 'participatedcontests', 'solvedquestions'] },
} as const satisfies Record<string, { path: string; parts?: readonly string[] }>;
/** All submissions together, as GameBanana calls them. */
const ALL = 'sublog';

/** Tabs of a studio or club with GameBanana's address for them. */
const GUILD_TABS = { featured: 'featured', members: 'members', open: 'open-positions', rules: 'rules', manage: 'settings' } as const;
/** Clubs have nothing to post, and no one to look for. */
const CLUB_TABS: readonly string[] = ['members', 'rules', 'manage'];
/** Lists about all studios, next to the one of the studios themselves. */
const STUDIO_LISTS = { ranks: 'ranks', awards: 'logs/awards', open: 'all-open-positions' } as const;
/** The kinds of posts with a form of our own. */
export const FORMS: readonly string[] = ['Mod'];

export type GuildModel = 'Studio' | 'Club';
export type GuildTab = 'overview' | 'submissions' | keyof typeof GUILD_TABS;
export type StudioList = keyof typeof STUDIO_LISTS;
export type MemberTab = 'overview' | keyof typeof MEMBER_TABS;
export type PostTab = 'overview' | keyof typeof POST_TABS;
export type SectionKey = (typeof SECTION_KEYS)[number];
export type PlaceName = (typeof PLACE_NAMES)[number];
export type View =
  | { name: 'settings'; section: SectionKey }
  | { name: PlaceName }
  | { name: 'home' | 'games' | 'search' }
  | { name: 'section' | 'featured'; model: string }
  /** The tab is a section's model name, `start`, `about`, `featured` or `replies`. */
  | { name: 'game'; id: number; tab: string }
  | { name: 'category'; model: string; id: number }
  /** The tab is a section's model name, `spotlight` or `replies`. */
  | { name: 'community'; tab: string; list?: StudioList }
  /** `files` is Overview, scrolled to the files. */
  | { name: 'post'; model: string; id: number; tab: PostTab }
  /** The part is a section's model name in submissions, the name of a list in tabs with several, and else empty. */
  | { name: 'member'; id: number; tab: MemberTab; part: string }
  /** A studio or club. The part is a section's model name in submissions, and else empty. `join` opens the form to join. */
  | { name: 'guild'; model: GuildModel; id: number; tab: GuildTab; part: string; join?: true }
  /** Where a new post starts. The game is 0 until one is chosen. */
  | { name: 'start'; game: number }
  /** The form for a new post of one of the `FORMS`. The draft is empty for one that begins. */
  | { name: 'add'; model: string; game: number; draft: string };
export type Mode = { kind: 'replaced'; view: View } | { kind: 'framed' } | { kind: 'original'; failed: boolean };

const ORIGINAL = 'bgbui:original';
const ONCE = 'bgbui:once';

function pathOf(view: View): string {
  switch (view.name) {
    case 'home':
      return '/';
    case 'games':
    case 'search':
      return `/${view.name}`;
    case 'section':
      return `/${sectionOf(view.model).slug}`;
    case 'featured':
      return `/${sectionOf(view.model).slug}/featured`;
    case 'category':
      return `/${sectionOf(view.model).slug}/cats/${view.id}`;
    case 'community':
      if (view.tab === 'spotlight') return '/?bgbui=community';
      if (view.list) return `/studios/${STUDIO_LISTS[view.list]}`;
      return view.tab === 'replies' ? '/discussions' : `/${sectionOf(view.tab).slug}`;
    case 'game': {
      const { id, tab } = view;
      if (tab === 'Mod') return `/games/${id}`;
      if (tab === 'about') return `/?bgbui=game/${id}/about`;
      const own = Object.entries(GAME_TABS).find(([key]) => key === tab)?.[1];
      return own ? `/games/${own}/${id}` : `/${sectionOf(tab).slug}/games/${id}`;
    }
    case 'post': {
      const { slug } = sectionOf(view.model);
      return view.tab === 'overview' ? `/${slug}/${view.id}` : `/${slug}/${POST_TABS[view.tab]}/${view.id}`;
    }
    case 'member': {
      const { id, tab, part } = view;
      if (tab === 'overview') return `/members/${id}`;
      const { path } = MEMBER_TABS[tab];
      if (tab === 'submissions') return `/members/${path}/${part ? sectionOf(part).slug : ALL}/${id}`;
      return `/members/${path}/${part && `${part}/`}${id}`;
    }
    case 'guild': {
      const { id, tab, part } = view;
      const { slug } = sectionOf(view.model);
      if (tab === 'overview') return `/${slug}/${view.join ? 'join/' : ''}${id}`;
      // GameBanana has no page for all of them together.
      if (tab === 'submissions') return part ? `/${slug}/submissions/${sectionOf(part).slug}/${id}` : `/${slug}/${id}?bgbui=submissions`;
      return `/${slug}/${GUILD_TABS[tab]}/${id}`;
    }
    case 'start':
      return view.game ? `/add?gameid=${view.game}` : '/add';
    case 'add':
      return `/${sectionOf(view.model).slug}/add?gameid=${view.game}${view.draft && `&draft=${view.draft}`}`;
    case 'settings':
      return `/?bgbui=settings/${view.section}`;
    default:
      return `/?bgbui=${view.name}`;
  }
}

export const viewHref = (view: View): string => ORIGIN + pathOf(view);

function parseOwn(value: string): View | null {
  const [first, second, third] = value.split('/');
  if (first === 'settings') return { name: 'settings', section: SECTION_KEYS.find((s) => s === second) ?? 'account' };
  if (first === 'community') return { name: 'community', tab: 'spotlight' };
  if (first === 'game' && /^\d+$/.test(second ?? '') && third === 'about') return { name: 'game', id: Number(second), tab: 'about' };
  const name = PLACE_NAMES.find((v) => v === first);
  return name ? { name } : null;
}

/** What comes after `/members/`. */
function parseMember(parts: string[]): View | null {
  const id = Number(/^\d+$/.exec(parts.at(-1) ?? '')?.[0] ?? 0);
  const [first, second] = parts;
  if (!id) return null;
  if (parts.length === 1) return { name: 'member', id, tab: 'overview', part: '' };
  const found = Object.entries(MEMBER_TABS).find(([, { path }]) => path === first);
  if (!found) return null;
  const tab = found[0] as keyof typeof MEMBER_TABS;
  const names: readonly string[] | undefined = 'parts' in found[1] ? found[1].parts : undefined;
  if (tab === 'submissions') {
    if (parts.length !== 3) return null;
    if (second === ALL) return { name: 'member', id, tab, part: '' };
    const section = bySlug(second!);
    return section && !section.own ? { name: 'member', id, tab, part: section.model } : null;
  }
  if (parts.length === 2) return names ? null : { name: 'member', id, tab, part: '' };
  return names?.includes(second!) ? { name: 'member', id, tab, part: second! } : null;
}

/** What comes after `/studios/` or `/clubs/`. */
function parseGuild(model: GuildModel, parts: string[], own: string | null): View | null {
  const studio = model === 'Studio';
  const list = studio && Object.entries(STUDIO_LISTS).find(([, path]) => path === parts.join('/'))?.[0];
  if (list) return { name: 'community', tab: model, list: list as StudioList };
  const id = Number(/^\d+$/.exec(parts.at(-1) ?? '')?.[0] ?? 0);
  const [first, second] = parts;
  if (!id) return null;
  const at = (tab: GuildTab, part = ''): View => ({ name: 'guild', model, id, tab, part });
  if (parts.length === 1) return at(studio && own === 'submissions' ? 'submissions' : 'overview');
  if (parts.length === 3) {
    const section = studio && first === 'submissions' ? bySlug(second!) : undefined;
    return section && !section.own ? at('submissions', section.model) : null;
  }
  if (parts.length !== 2) return null;
  if (first === 'join') return { name: 'guild', model, id, tab: 'overview', part: '', join: true };
  const tab = Object.entries(GUILD_TABS).find(([, path]) => path === first)?.[0] as keyof typeof GUILD_TABS | undefined;
  return tab && (studio || CLUB_TABS.includes(tab)) ? at(tab) : null;
}

export function parseView(url: URL): View | null {
  if (url.origin !== ORIGIN) return null;
  if (url.pathname === '/') {
    const own = url.searchParams.get('bgbui');
    if (own !== null) return parseOwn(own);
    // GameBanana's own homepage has to handle this one.
    return url.hash === '#ccpa-optout' ? null : { name: 'home' };
  }
  if (url.searchParams.get('bgbui') === 'original') return null;
  const parts = url.pathname.split('/').slice(1);
  if (parts.at(-1) === '') parts.pop();
  const [first = '', second, third, ...more] = parts;
  const guild = second !== undefined && bySlug(first)?.model;
  if (guild === 'Studio' || guild === 'Club') return parseGuild(guild, parts.slice(1), url.searchParams.get('bgbui'));
  if (more.length && first !== 'members') return null;
  const id = /^\d+$/.test(third ?? '') ? Number(third) : null;

  if (first === 'members') return second === 'settings' && id !== null ? { name: 'settings', section: 'account' } : parseMember(parts.slice(1));
  if (first === 'games') {
    if (second === undefined) return { name: 'games' };
    if (third === undefined) return /^\d+$/.test(second) ? { name: 'game', id: Number(second), tab: 'Mod' } : null;
    // Rules are a part of Get started.
    const tab = second === 'rules' ? 'start' : Object.entries(GAME_TABS).find(([, path]) => path === second)?.[0];
    return tab && id !== null ? { name: 'game', id, tab } : null;
  }
  const game = Number(/^\d+$/.exec(url.searchParams.get('gameid') ?? '')?.[0] ?? 0);
  if (second === undefined && first === 'add') return { name: 'start', game };
  if (second === undefined && first === 'search') return { name: 'search' };
  if (second === undefined && first === 'discussions') return { name: 'community', tab: 'replies' };

  const section = bySlug(first);
  if (!section) return null;
  const { model } = section;
  if (second === undefined) return section.community ? { name: 'community', tab: model } : { name: 'section', model };
  if (second === 'add' && third === undefined && FORMS.includes(model)) {
    if (!game) return { name: 'start', game };
    // It goes back into addresses and names, so only what we make ourselves counts.
    return { name: 'add', model, game, draft: /^[a-z\d]{8}$/i.exec(url.searchParams.get('draft') ?? '')?.[0] ?? '' };
  }
  if (second === 'featured' && third === undefined) return { name: 'featured', model };
  if (third === undefined) return !section.own && /^\d+$/.test(second) ? { name: 'post', model, id: Number(second), tab: 'overview' } : null;
  if (id === null) return null;
  if (second === 'games') return { name: 'game', id, tab: model };
  if (second === 'cats') return { name: 'category', model, id };
  const tab = (Object.keys(POST_TABS) as (keyof typeof POST_TABS)[]).find((key) => POST_TABS[key] === second);
  return tab && !section.own ? { name: 'post', model, id, tab } : null;
}

/** GameBanana's own page for an address, which for our views is the closest one it has. No visitor means we do not know who it is. */
export function originalHref(url: URL, visitor: { id: number | null } | null): string {
  const view = parseView(url);
  if (view?.name === 'add') {
    // A form that GameBanana refuses comes back at the same address, and ours would take its place there.
    const own = new URL(url);
    own.searchParams.set('bgbui', 'original');
    return own.href;
  }
  if (!view || url.pathname !== '/' || view.name === 'home') return url.href;
  if (view.name === 'game') return gb(`/games/${view.id}`);
  if (view.name === 'all' || view.name === 'community' || !visitor) return gb('/');
  return gb(visitor.id ? `/members/settings/${visitor.id}` : '/members/account/login');
}

/** An address without the word that asks for GameBanana's own page. */
export function withoutOriginal(href: string): string {
  const url = new URL(href);
  url.search = url.search.slice(1).split('&').filter((one) => one !== 'bgbui=original').join('&');
  return url.href;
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
