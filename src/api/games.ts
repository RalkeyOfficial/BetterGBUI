import { ApiError, apiGet } from './client';
import { loadConfig } from './config';
import { type Entry, type EntryGame, link, picture, toEntries, toEntryGame } from './entries';
import type { SectionCount } from './lists';
import { plainName, plainText } from '../nav/html';
import { FRESH, kept } from '../queries/client';
import { keys } from '../queries/keys';

export interface Category {
  id: number;
  name: string;
  count: number;
  /** How many categories it has inside. */
  inside: number;
  icon: string;
}
export interface Person {
  id: number;
  name: string;
  url: string;
  avatar: string;
  role: string;
}
export interface Installer {
  name: string;
  url: string;
  icon: string;
}
export interface GamePage {
  id: number;
  mods: number;
  name: string;
  short: string;
  banner: string;
  icon: string;
  homepage: string;
  released: string;
  subscribers: number;
  /** The number of the visitor's subscription, which is what ends it. */
  subscription: number | null;
  sections: SectionCount[];
  categories: Category[];
  managers: Person[];
  installers: Installer[];
  /** HTML, only to be shown through `safeHtml`. */
  welcome: string;
}
export interface ListConfig {
  sorts: { value: string; name: string }[];
  switches: { key: string; name: string }[];
  selects: { key: string; name: string; options: { value: string; name: string }[] }[];
}
export interface GameWithCount extends EntryGame {
  banner: string;
  mods: number | null;
}

const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);

const toCategory = (c: any): Category => ({
  id: c._idRow,
  name: plainName(c._sName),
  count: c._nItemCount ?? 0,
  inside: c._nCategoryCount ?? 0,
  icon: picture(c._sIconUrl),
});

const toPerson = (m: any): Person => ({
  id: m._aMember?._idRow,
  name: m._aMember?._sName ?? '',
  url: link(m._aMember?._sProfileUrl),
  avatar: picture(m._aMember?._sAvatarUrl),
  role: m._sLevel ?? '',
});

function toGame(game: any, mods?: number | null): GamePage {
  if (!game?._idRow || !game._sName) throw new ApiError('shape');
  const identity = game._aPreviewContent?.identity ?? {};
  const categories = list(game._aModRootCategories).map(toCategory);
  return {
    mods: mods || categories.reduce((sum, category) => sum + category.count, 0),
    id: Number(game._idRow),
    name: plainName(game._sName),
    short: game._sAbbreviation ?? '',
    banner: picture(identity._sBannerUrl),
    icon: picture(identity._sIconUrl),
    homepage: /^https?:/.test(game._sHomepage ?? '') ? game._sHomepage : '',
    released: game._dsReleaseDate ?? '',
    subscribers: game._nSubscriberCount ?? 0,
    subscription: (game._bAccessorIsSubscribed && game._idAccessorSubscriptionRow) || null,
    sections: list(game._aSections).map((s) => ({ model: s._sModelName, name: s._sPluralTitle, count: s._nItemCount ?? 0 })),
    categories,
    managers: list(game._aManagers).filter((m) => m._aMember).map(toPerson),
    installers: list(game._aModInstallers)
      .map((i) => ({ name: i._sInstallerName, url: link(i._sInstallerUrl), icon: picture(i._sIconUrl) }))
      .filter((i) => i.url),
    welcome: game._sWelcomeMessage ?? '',
  };
}

// The game's own answer leaves the number of mods out. The list of popular games has it, and it is the number shown everywhere else.
export async function readGame(id: number, signal?: AbortSignal): Promise<GamePage> {
  const [game, top] = await Promise.all([apiGet(`Game/${id}/ProfilePage`, { signal }), loadTopGames().catch(() => null)]);
  return toGame(game, top && Object.values(top).flat().find((one) => one.id === id)?.mods);
}
export const loadGame = (id: number): Promise<GamePage> => kept(keys.game(id), (signal) => readGame(id, signal));

/** These do something else than GameBanana's names for them say. */
const SORT_NAMES: Record<string, string> = { Studio_HighestRank: 'Worst rank first', Studio_LowestRank: 'Without a rank first' };

export async function readConfig(model: string): Promise<ListConfig> {
  const config = await apiGet<any>(`${model}/ListFilterConfig`);
  if (!Array.isArray(config?._aSorts)) throw new ApiError('shape');
  const filters = list(config._aFilters);
  return {
    sorts: config._aSorts.map((s: any) => ({ value: s._sAlias, name: SORT_NAMES[s._sAlias] ?? s._sTitle })),
    switches: filters.filter((f) => f._sType === 'bool').map((f) => ({ key: f._sAlias, name: f._sTitle })),
    selects: filters
      .filter((f) => f._sType === 'select')
      .map((f) => ({
        key: f._sAlias,
        name: f._sTitle,
        options: list(f._aOptions)
          .filter((o) => o._sAlias !== 'any')
          .map((o) => ({ value: o._sAlias, name: o._sTitle })),
      })),
  };
}

export type CategoryOrder = 'a_to_z' | 'count';

export const loadCategories = (
  model: string,
  within: { game: number } | { parent: number },
  order: CategoryOrder = 'a_to_z',
  empty = false,
): Promise<Category[]> => {
  const path = `${model}/Categories?${'game' in within ? `_idGameRow=${within.game}` : `_idCategoryRow=${within.parent}`}&_sSort=${order}&_bShowEmpty=${empty}`;
  return kept(keys.kept('categories', path), async () => list(await apiGet(path)).map(toCategory));
};

export interface CategoryPage {
  name: string;
  about: string;
  game: EntryGame | null;
}

export const loadCategory = (model: string, id: number): Promise<CategoryPage> =>
  kept(keys.kept('category', model, id), async () => {
    const category = await apiGet<any>(`${model}Category/${id}/ProfilePage`);
    if (!category?._sName) throw new ApiError('shape');
    return { name: plainName(category._sName), about: plainText(category._sText), game: toEntryGame(category._aGame) };
  });

const ways = new Map<string, Category[]>();
/** Keeps the way to a category that is on screen, so that opening it needs no search. */
export const rememberPath = (model: string, path: Category[]): void => void (path.length && ways.set(model + path.at(-1)!.id, path));

/** The given categories and all below them with their way there, level by level. One that stands inside itself is there once. */
async function* waysBelow(roots: Category[], inside: (parent: number) => Promise<Category[]>, signal?: AbortSignal): AsyncGenerator<Category[][]> {
  const seen = new Set(roots.map((one) => one.id));
  let level = roots.map((category) => [category]);
  yield level;
  while (level.length) {
    const parents = level.filter((path) => path.at(-1)!.inside > 0);
    level = [];
    // A few at a time, to go easy on GameBanana.
    for (let i = 0; i < parents.length; i += 4) {
      if (signal?.aborted) return;
      const kids = await Promise.all(parents.slice(i, i + 4).map((path) => inside(path.at(-1)!.id)));
      if (signal?.aborted) return;
      const next = kids.flatMap((found, k) => found.filter(({ id }) => !seen.has(id) && seen.add(id)).map((category) => [...parents[i + k]!, category]));
      level.push(...next);
      yield next;
    }
  }
}
const insideOf = (model: string) => (parent: number) => loadCategories(model, { parent }, 'a_to_z', true);

/** Finds a category below the given ones. GameBanana does not say where a category belongs. */
export async function categoryPath(model: string, id: number, roots: Category[], signal?: AbortSignal): Promise<Category[] | null> {
  const known = ways.get(model + id);
  if (known) return known;
  for await (const paths of waysBelow(roots, insideOf(model), signal)) {
    const found = paths.find((path) => path.at(-1)!.id === id);
    if (found) return found;
  }
  return null;
}

/** Every category below the given ones with its way there, for searching by name. What cannot be loaded is left out. Tells whether nothing was. */
export async function allCategories(model: string, roots: Category[], add: (paths: Category[][]) => void, signal?: AbortSignal): Promise<boolean> {
  const inside = insideOf(model);
  let isAll = true;
  const orNone = () => {
    isAll = false;
    return [];
  };
  for await (const paths of waysBelow(roots, (parent) => inside(parent).catch(orNone), signal)) add(paths);
  return isAll && !signal?.aborted;
}

/** The wide artwork of a game, or nothing: small games have none, and a page is fine without. */
export const loadArtwork = (id: number): Promise<string> =>
  kept(keys.kept('artwork', id), async () => (await loadConfig(`/games/${id}`, FRESH))?._aGame?._sBackgroundUrl || '').catch(() => '');

export type GameSet = 'Trending' | 'Classics' | 'New';

export async function readTopGames(): Promise<Record<GameSet, GameWithCount[]>> {
  const answer = await apiGet<any>('Util/Homepage/TopGames');
  if (!answer?.Trending) throw new ApiError('shape');
  const read = (set: unknown) =>
    list(set).flatMap((g): GameWithCount[] => {
      const game = toEntryGame(g);
      return game ? [{ ...game, banner: picture(g._sBannerUrl), mods: g._aModCounts?.Mod ?? 0 }] : [];
    });
  return { Trending: read(answer.Trending), Classics: read(answer.Classics), New: read(answer.New) };
}
export const loadTopGames = (): Promise<Record<GameSet, GameWithCount[]>> => kept(keys.kept('top games'), () => readTopGames());

export const findGames = (name: string): Promise<EntryGame[]> =>
  kept([...keys.search, 'games by name', name], async () => {
    const answer = await apiGet<any>(`Util/Game/NameMatch?_sName=${encodeURIComponent(name)}`);
    return list(answer?._aRecords).flatMap((g) => toEntryGame(g) ?? []);
  });

export const loadBest = async (game: number, signal?: AbortSignal): Promise<Entry[]> => {
  const answer = await apiGet<unknown>(`Game/${game}/TopSubs`, { signal });
  // The same mod can win more than one period.
  return list(answer).flatMap((record) => toEntries([record]));
};

export async function loadPicks(signal?: AbortSignal): Promise<Entry[]> {
  const picks = toEntries(await apiGet('Util/Homepage/Features', { signal }));
  if (!picks.length) throw new ApiError('shape');
  const order = ['today', 'yesterday', '3day'];
  const place = (entry: Entry) => (order.includes(entry.period) ? order.indexOf(entry.period) : order.length);
  return picks.sort((a, b) => place(a) - place(b));
}

export interface Group {
  entry: Entry;
  /** Whether it is new or busy. */
  note: string;
}
export interface Spotlight {
  entries: Entry[];
  groups: Group[];
}

export async function loadSpotlight(path: string, signal?: AbortSignal): Promise<Spotlight> {
  const answer = await apiGet<any>(`${path}/CommunitySpotlight`, { signal });
  if (!Array.isArray(answer?._aContent)) throw new ApiError('shape');
  const groups = (records: unknown, model: string) =>
    list(records).flatMap((record): Group[] => {
      const [entry] = toEntries([record], model);
      return entry ? [{ entry, note: `${record._sType === 'New' ? 'New' : 'Busy'} ${entry.kind.toLowerCase()}` }] : [];
    });
  return { entries: toEntries(answer._aContent), groups: [...groups(answer._aStudios, 'Studio'), ...groups(answer._aClubs, 'Club')] };
}

export interface Rule {
  id: number;
  name: string;
  /** HTML, only to be shown through `safeHtml`. */
  text: string;
}
export const loadGuides = async (game: number, signal?: AbortSignal): Promise<Entry[]> => toEntries((await apiGet<any>(`Game/${game}/GetStartedPage`, { signal }))?._aEssentialSubmissions);
export const loadRules = async (game: number, signal?: AbortSignal): Promise<Rule[]> =>
  list(await apiGet(`Game/${game}/Rules`, { signal })).map((r) => ({ id: r._idRow, name: plainName(r._sName), text: r._sText ?? '' }));
