import { ApiError, apiGet, apiSend } from './client';
import { type Entry, type EntryGame, link, picture, toEntries, toEntryGame } from './entries';
import type { SectionCount } from './lists';
import { plainText } from '../nav/html';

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

/** Keeps a good answer for as long as the page is open. */
function once<T>(load: (key: string) => Promise<T>): (key: string) => Promise<T> {
  const kept = new Map<string, Promise<T>>();
  return (key) => {
    let answer = kept.get(key);
    if (!answer) {
      kept.set(key, (answer = load(key)));
      answer.catch(() => kept.delete(key));
    }
    return answer;
  };
}

const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);

const toCategory = (c: any): Category => ({
  id: c._idRow,
  name: plainText(c._sName),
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

function toGame(game: any): GamePage {
  if (!game?._idRow || !game._sName) throw new ApiError('shape');
  const identity = game._aPreviewContent?.identity ?? {};
  return {
    id: Number(game._idRow),
    name: plainText(game._sName),
    short: game._sAbbreviation ?? '',
    banner: picture(identity._sBannerUrl),
    icon: picture(identity._sIconUrl),
    homepage: /^https?:/.test(game._sHomepage ?? '') ? game._sHomepage : '',
    released: game._dsReleaseDate ?? '',
    subscribers: game._nSubscriberCount ?? 0,
    subscription: (game._bAccessorIsSubscribed && game._idAccessorSubscriptionRow) || null,
    sections: list(game._aSections).map((s) => ({ model: s._sModelName, name: s._sPluralTitle, count: s._nItemCount ?? 0 })),
    categories: list(game._aModRootCategories).map(toCategory),
    managers: list(game._aManagers).filter((m) => m._aMember).map(toPerson),
    installers: list(game._aModInstallers)
      .map((i) => ({ name: i._sInstallerName, url: link(i._sInstallerUrl), icon: picture(i._sIconUrl) }))
      .filter((i) => i.url),
    welcome: game._sWelcomeMessage ?? '',
  };
}

const games = once(async (id) => toGame(await apiGet(`Game/${id}/ProfilePage`)));
export const loadGame = (id: number): Promise<GamePage> => games(String(id));

export const loadConfig = once(async (model): Promise<ListConfig> => {
  const config = await apiGet<any>(`${model}/ListFilterConfig`);
  if (!Array.isArray(config?._aSorts)) throw new ApiError('shape');
  const filters = list(config._aFilters);
  return {
    sorts: config._aSorts.map((s: any) => ({ value: s._sAlias, name: s._sTitle })),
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
});

export type CategoryOrder = 'a_to_z' | 'count';

const categories = once(async (path) => list(await apiGet(path)).map(toCategory));

export const loadCategories = (
  model: string,
  within: { game: number } | { parent: number },
  order: CategoryOrder = 'a_to_z',
  empty = false,
): Promise<Category[]> =>
  categories(
    `${model}/Categories?${'game' in within ? `_idGameRow=${within.game}` : `_idCategoryRow=${within.parent}`}&_sSort=${order}&_bShowEmpty=${empty}`,
  );

export interface CategoryPage {
  name: string;
  about: string;
  game: EntryGame | null;
}

export const loadCategory = once(async (path): Promise<CategoryPage> => {
  const category = await apiGet<any>(`${path}/ProfilePage`);
  if (!category?._sName) throw new ApiError('shape');
  return { name: plainText(category._sName), about: plainText(category._sText), game: toEntryGame(category._aGame) };
});

const ways = new Map<string, Category[]>();
/** Keeps the way to a category that is on screen, so that opening it needs no search. */
export const rememberPath = (model: string, path: Category[]): void => void (path.length && ways.set(model + path.at(-1)!.id, path));

/** Finds a category below the given ones. GameBanana does not say where a category belongs. */
export async function categoryPath(model: string, id: number, roots: Category[]): Promise<Category[] | null> {
  const known = ways.get(model + id);
  if (known) return known;
  let level = roots.map((category) => [category]);
  for (let depth = 1; depth <= 3 && level.length; depth++) {
    const found = level.find((path) => path.at(-1)!.id === id);
    if (found) return found;
    if (depth === 3) break;
    const next: Category[][] = [];
    const parents = level.filter((path) => path.at(-1)!.inside > 0);
    // A few at a time, to go easy on GameBanana.
    for (let i = 0; i < parents.length; i += 4) {
      const kids = await Promise.all(parents.slice(i, i + 4).map((path) => loadCategories(model, { parent: path.at(-1)!.id }, 'a_to_z', true)));
      kids.forEach((inside, k) => next.push(...inside.map((category) => [...parents[i + k]!, category])));
      const hit = next.find((path) => path.at(-1)!.id === id);
      if (hit) return hit;
    }
    level = next;
  }
  return null;
}

/** Every category below the given ones with its way there, for searching by name. */
export async function allCategories(model: string, roots: Category[], add: (paths: Category[][]) => void): Promise<void> {
  let level = roots.map((category) => [category]);
  add(level);
  for (let depth = 2; depth <= 3; depth++) {
    const parents = level.filter((path) => path.at(-1)!.inside > 0);
    level = [];
    for (let i = 0; i < parents.length; i += 4) {
      const kids = await Promise.all(
        parents.slice(i, i + 4).map((path) => loadCategories(model, { parent: path.at(-1)!.id }, 'a_to_z', true).catch(() => [])),
      );
      const paths = kids.flatMap((inside, k) => inside.map((category) => [...parents[i + k]!, category]));
      level.push(...paths);
      add(paths);
    }
  }
}

/** Follows a game, or stops following it. The only thing these pages change on the account. */
export async function subscribe(game: number, subscription: number | null): Promise<{ subscription: number | null; subscribers: number | null }> {
  const answer = subscription
    ? await apiSend<any>('DELETE', `Subscription/${subscription}`)
    : await apiSend<any>('POST', `Game/${game}/Subscription/Add`);
  return {
    subscription: (answer?._bAccessorIsSubscribed && answer._idAccessorSubscriptionRow) || null,
    subscribers: answer?._nSubscriberCount ?? null,
  };
}

const art = once(async (id) => (await apiGet<any>(`Member/UiConfig?_sUrl=${encodeURIComponent(`/games/${id}`)}`))?._aGame?._sBackgroundUrl || '');
/** The wide artwork of a game, or nothing: small games have none, and a page is fine without. */
export const loadArtwork = (id: number): Promise<string> => art(String(id)).catch(() => '');

export type GameSet = 'Trending' | 'Classics' | 'New';

export async function loadTopGames(): Promise<Record<GameSet, GameWithCount[]>> {
  const answer = await apiGet<any>('Util/Homepage/TopGames');
  if (!answer?.Trending) throw new ApiError('shape');
  const read = (set: unknown) =>
    list(set).flatMap((g): GameWithCount[] => {
      const game = toEntryGame(g);
      return game ? [{ ...game, banner: picture(g._sBannerUrl), mods: g._aModCounts?.Mod ?? 0 }] : [];
    });
  return { Trending: read(answer.Trending), Classics: read(answer.Classics), New: read(answer.New) };
}

export async function findGames(name: string): Promise<EntryGame[]> {
  const answer = await apiGet<any>(`Util/Game/NameMatch?_sName=${encodeURIComponent(name)}`);
  return list(answer?._aRecords).flatMap((g) => toEntryGame(g) ?? []);
}

export const loadBest = async (game: number): Promise<Entry[]> => {
  const answer = await apiGet<unknown>(`Game/${game}/TopSubs`);
  // The same mod can win more than one period.
  return list(answer).flatMap((record) => toEntries([record]));
};

export async function loadPicks(): Promise<Entry[]> {
  const picks = toEntries(await apiGet('Util/Homepage/Features'));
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

export async function loadSpotlight(path: string): Promise<Spotlight> {
  const answer = await apiGet<any>(`${path}/CommunitySpotlight`);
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
export const loadGuides = async (game: number): Promise<Entry[]> => toEntries((await apiGet<any>(`Game/${game}/GetStartedPage`))?._aEssentialSubmissions);
export const loadRules = async (game: number): Promise<Rule[]> =>
  list(await apiGet(`Game/${game}/Rules`)).map((r) => ({ id: r._idRow, name: plainText(r._sName), text: r._sText ?? '' }));
