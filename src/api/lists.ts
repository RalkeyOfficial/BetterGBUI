import { ApiError, apiGet } from './client';
import { type Entry, type Reply, toEntry, toReply, unique } from './entries';

export interface SectionCount {
  model: string;
  name: string;
  count: number;
}
export interface Page<T> {
  items: T[];
  /** Over all pages. */
  total: number;
  /** Nothing comes after this page. */
  done: boolean;
  /** Only search says how many it found per section. */
  sections?: SectionCount[];
  /** Whoever it belongs to turned this off. */
  off?: boolean;
}
/** Gives one page of a list, counted from 1. */
export type ListSource<T> = (page: number, signal?: AbortSignal) => Promise<Page<T>>;

/** The order and filters in an address, under GameBanana's own names. */
export interface Query {
  sort: string;
  filters: Record<string, string>;
}

export function readQuery(url: URL): Query {
  const filters: Record<string, string> = {};
  for (const [key, value] of url.searchParams) {
    const name = /^_aFilters\[(\w+)\]$/.exec(key)?.[1];
    if (name && value) filters[name] = value;
  }
  return { sort: url.searchParams.get('_sSort') ?? '', filters };
}

export const filterKey = (name: string): string => `_aFilters[${name}]`;
export const hasFilters = (query: Query): boolean => Object.keys(query.filters).length > 0;

type Params = Record<string, string | number | boolean | undefined>;

export async function loadPage<T extends { key: string | number }>(path: string, params: Params, read: (record: unknown) => T | null, signal?: AbortSignal): Promise<Page<T>> {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') search.set(key, String(value));
  const answer = await apiGet<any>(`${path}?${search}`, { signal });
  if (!Array.isArray(answer?._aRecords)) throw new ApiError('shape');
  const { _aMetadata: about = {}, _aRecords: records } = answer;
  const sections = about._aSectionMatchCounts?.map((s: any) => ({ model: s._sModelName, name: s._sPluralTitle, count: s._nMatchCount }));
  return {
    items: unique(records.map(read)),
    total: about._nRecordCount ?? records.length,
    done: about._bIsComplete === true || records.length === 0,
    ...(sections && { sections: sections.filter((s: SectionCount) => s.count > 0) }),
  };
}

/** For the lists on a profile, where it is clear whose they are. */
export const unsigned =
  (source: ListSource<Entry>): ListSource<Entry> =>
  async (number, signal) => {
    const page = await source(number, signal);
    return { ...page, items: page.items.map((one) => ({ ...one, by: '' })) };
  };

const entry = (record: unknown): Entry | null => toEntry(record);

/** GameBanana ends the text at a comma. An underscore stands for any character there, except in an exact match. */
function nameFilter(value: string): string {
  const [match, ...text] = value.split(',');
  if (text.length < 2) return value;
  return `${match === 'equals' ? 'starts_with' : match},${text.join('_')}`;
}

export function sectionList(model: string, query: Query, fixed: Record<string, string | number> = {}): ListSource<Entry> {
  const filters = Object.entries({ ...query.filters, ...fixed }).map(([name, value]) => [
    filterKey(name),
    name === 'Generic_Name' ? nameFilter(String(value)) : value,
  ]);
  return (number, signal) =>
    loadPage(
      `${model}/Index`,
      { _nPerpage: 15, _nPage: number, _sSort: query.sort, ...Object.fromEntries(filters) },
      // Studios and clubs do not say what they are everywhere.
      (record: any) => toEntry(record, record?._sModelName ?? model),
      signal,
    );
}

export type FeedSort = 'default' | 'new' | 'updated';

/** GameBanana's own ranking of a game. The only filter it takes is a text in the title. */
export const gameFeed =
  (game: number, sort: FeedSort, model?: string, name?: string): ListSource<Entry> =>
  (number, signal) =>
    loadPage(`Game/${game}/Subfeed`, { _sSort: sort, _nPage: number, _csvModelInclusions: model, _sName: name }, entry, signal);

export const homeFeed =
  (sort: FeedSort, { followed, hidden }: { followed: boolean; hidden: number[] }): ListSource<Entry> =>
  (number, signal) =>
    loadPage(
      'Util/Homepage/Submissions',
      {
        _nPage: number,
        _nPerpage: 15,
        _sSort: sort,
        _bFilterBySubscribedGames: followed,
        _csvGameRowIdExclusions: hidden.join() || undefined,
      },
      entry,
      signal,
    );

/** The latest featured first. GameBanana's own list has no other order, so the most liked come from the section's list. */
export const featuredList = ({ model, game, member, studio, liked }: { model?: string; game?: number; member?: number; studio?: number; liked?: boolean }): ListSource<Entry> =>
  liked && model
    ? sectionList(model, { sort: 'Generic_MostLiked', filters: { Generic_WasFeatured: 'true' } })
    : (number, signal) => loadPage('Util/List/Featured', { _nPage: number, _sModelName: model, _idGameRow: game, _idMemberRow: member, _idStudioRow: studio }, entry, signal);

export const replyList =
  ({ model, game, member }: { model?: string; game?: number; /** On what this member posted. */ member?: number }): ListSource<Reply> =>
  (number, signal) =>
    loadPage('Util/Generic/Discussions', { _nPage: number, _nPerpage: 10, _sModelName: model, _idGameRow: game, _idMemberRow: member }, toReply, signal);

export const SEARCH_FIELDS = ['name', 'description', 'article', 'attribs', 'studio', 'owner', 'credits'] as const;

export interface Search {
  term: string;
  model?: string;
  game?: number;
  order?: string;
  fields?: string[];
}

export const searchList =
  ({ term, model, game, order = 'best_match', fields = [...SEARCH_FIELDS] }: Search): ListSource<Entry> =>
  (number, signal) =>
    loadPage(
      'Util/Search/Results',
      { _sSearchString: term, _sOrder: order, _csvFields: fields.join(), _nPage: number, _sModelName: model, _idGameRow: game },
      entry,
      signal,
    );
