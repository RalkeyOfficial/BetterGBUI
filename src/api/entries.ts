import { plainName, plainText } from '../nav/html';
import { sectionOf } from '../nav/sections';
import { ORIGIN } from '../origin';
import { type Look, toLook } from './look';
import { type Member, toMember } from './people';

export interface EntryGame {
  id: number;
  name: string;
  icon: string;
  url: string;
}

/** Anything GameBanana lists: a mod, a question, a game, a studio. */
export interface Entry {
  key: string;
  id: number;
  model: string;
  /** What GameBanana calls it, such as "WiP". */
  kind: string;
  name: string;
  /** What the maker's titles look like. */
  look: Look | null;
  url: string;
  by: string;
  byUrl: string;
  avatar: string;
  game: EntryGame | null;
  category: string;
  /** Only shown after a click. Its picture may not even be requested before that. */
  covered: boolean;
  picture: string | null;
  large: string | null;
  /** GameBanana's pixelated copy. */
  blurred: string | null;
  banner: string;
  icon: string;
  audio: string | null;
  likes: number;
  views: number;
  posts: number;
  added: number;
  updated: number;
  state: string;
  progress: number | null;
  bounty: number;
  items: number | null;
  featured: boolean;
  /** What it was featured as, the best first. Only the list of featured ones says so. */
  awards: string[];
  period: string;
  about: string;
}

export interface Reply {
  key: number;
  entry: Entry;
  who: string;
  avatar: string;
  at: number;
  said: string;
  by: Member | null;
  /** All of it, as it was written, so only for `postHtml`. */
  html: string;
}

export const text = (value: unknown): string => {
  if (typeof value !== 'string') return '';
  return /[<&]/.test(value) ? plainText(value) : value.trim();
};
/** A name, which is not always meant as HTML. */
export const nameFrom = (value: unknown): string => (typeof value === 'string' ? plainName(value) : '');
export const count = (value: unknown): number => {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
};
/** An address that is safe to link to, or nothing. */
export const link = (value: unknown): string => (typeof value === 'string' && /^https?:\/\//.test(value) && URL.canParse(value) ? value : '');
/** The address of a picture. GameBanana's stand-ins say nothing, so they count as none. */
export const picture = (value: unknown): string => (/\/static\/img\/default|\/_\.gif$/i.test(String(value)) ? '' : link(value));
const lastNumber = (url: string): number => Number(/\/(\d+)$/.exec(url)?.[1] ?? 0);

export function toEntryGame(game: any): EntryGame | null {
  const url = link(game?._sProfileUrl);
  const id = Number(game?._idRow) || lastNumber(url);
  return id ? { id, name: nameFrom(game._sName), icon: picture(game._sIconUrl), url: url || `${ORIGIN}/games/${id}` } : null;
}

/** Reads one record of any of GameBanana's lists, or gives null when it is not something we can link to. */
export function toEntry(record: any, model: string = record?._sModelName): Entry | null {
  const id = Number(record?._idRow);
  const url = link(record?._sProfileUrl);
  if (!id || !url || !model) return null;
  const shot = record._aPreviewContent?.screenshot;
  const file = (...names: string[]): string | null => {
    const name = names.map((key) => shot?.[key]).find(Boolean);
    return name && picture(shot._sBaseUrl) ? `${shot._sBaseUrl}/${name}` : null;
  };
  const identity = record._aPreviewContent?.identity;
  const mark = record._sInitialVisibility;
  return {
    key: model + id,
    id,
    model,
    kind: record._sSingularTitle || sectionOf(model).one,
    name: nameFrom(record._sName) || `Untitled ${sectionOf(model).one}`,
    // The one who added a game did not name it.
    look: model === 'Game' ? null : toLook(record._aSubmitter?._aSubjectShaper),
    url,
    by: record._bIsOwnedByAccessor === true ? 'you' : nameFrom(record._aSubmitter?._sName),
    byUrl: link(record._aSubmitter?._sProfileUrl),
    avatar: picture(record._aSubmitter?._sAvatarUrl),
    game: toEntryGame(record._aGame),
    category: nameFrom(record._aSubCategory?._sName ?? record._aRootCategory?._sName),
    // The spotlight leaves the mark out for jams, studios and clubs. GameBanana shows what has none.
    covered: mark != null && mark !== 'show',
    picture: file('_sFile530', '_sFile220', '_sFile'),
    large: file('_sFile', '_sFile530', '_sFile220'),
    blurred: file('_sFile220Sfw'),
    banner: picture(identity?._sBannerUrl),
    icon: picture(identity?._sIconUrl ?? identity?._sFlagUrl),
    audio: link(record._aPreviewContent?.audio?._sUrl) || null,
    likes: count(record._nLikeCount),
    views: count(record._nViewCount),
    posts: count(record._nPostCount),
    added: count(record._tsDateAdded),
    updated: count(record._tsDateUpdated),
    state: record._bIsTrashed ? 'Trashed' : record._bIsWithheld ? 'Withheld' : text(record._sState ?? record._sDevelopmentState ?? record._sResolution),
    progress: record._iCompletionPercentage == null ? null : count(record._iCompletionPercentage),
    bounty: count(record._nBounty),
    items: record._nItemCount == null ? null : count(record._nItemCount),
    featured: record._bWasFeatured === true,
    awards: Object.values<any>(record._aFeaturings ?? {}).map((one) => text(one?._sTitle)).filter(Boolean),
    period: record._sPeriod ?? '',
    about: text(record._sDescription),
  };
}

export function toReply(record: any): Reply | null {
  const entry = toEntry(record?._aSubmission);
  const post = record?._aPost;
  if (!entry || !post?._idRow) return null;
  return {
    key: post._idRow,
    entry,
    who: nameFrom(post._aPoster?._sName),
    avatar: picture(post._aPoster?._sAvatarUrl),
    at: count(post._tsDateAdded),
    said: text(String(post._sText ?? '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')),
    by: toMember(post._aPoster),
    html: String(post._sText ?? ''),
  };
}

/** Leaves out what cannot be read, and the second of two equal ones. */
export function unique<T extends { key: string | number }>(items: (T | null)[], known: Iterable<T> = []): T[] {
  const seen = new Set([...known].map((item) => item.key));
  return items.filter((item): item is T => item !== null && !seen.has(item.key) && !!seen.add(item.key));
}

export const toEntries = (records: unknown, model?: string): Entry[] =>
  unique((Array.isArray(records) ? records : []).map((record) => toEntry(record, model)));
