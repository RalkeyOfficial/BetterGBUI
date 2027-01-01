import type { QueryKey } from '@tanstack/vue-query';
import { ApiError } from './client';
import { count, type Entry, nameFrom, text, toEntry } from './entries';
import { type ListSource, loadPage, sectionList } from './lists';
import { type Member, toMember } from './people';
import type { Post } from './post';
import { viewHref } from '../mode';
import { keys } from '../queries/keys';

export interface Update {
  key: number;
  name: string;
  version: string;
  at: number;
  changes: { kind: string; text: string }[];
  /** HTML. */
  text: string;
  files: string[];
  mayEdit: boolean;
  mayTrash: boolean;
  /** As GameBanana gave it. It wants this back with every change. */
  raw: object;
}
export interface Todo {
  key: number;
  text: string;
  priority: string;
  /** 1 low, 2 normal, 3 high. */
  level: number;
  percent: number;
  done: boolean;
  /** As 2027-01-31, or empty. */
  deadline: string;
  /** As #00b8e6, or empty. */
  color: string;
  sticky: boolean;
  mayEdit: boolean;
  mayTrash: boolean;
  /** As GameBanana gave it. It wants this back with every change. */
  raw: object;
}
export interface Issue {
  key: number;
  /** HTML. */
  text: string;
  open: boolean;
  sticky: boolean;
  at: number;
  by: string;
  byUrl: string;
  mayEdit: boolean;
  /** As GameBanana gave it, without who reported it. It wants this back with every change. */
  raw: object;
}
export interface Row {
  key: string;
  /** Nobody, when they chose to stay anonymous. */
  who: Member | null;
  at: number;
}

const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const html = (value: unknown): string => (typeof value === 'string' ? value : '');
const shaped = (value: unknown, shape: RegExp): string => (typeof value === 'string' && shape.test(value) ? value : '');

export function toUpdate(record: any): Update | null {
  if (!record?._idRow) return null;
  return {
    key: record._idRow,
    name: nameFrom(record._sName),
    version: text(record._sVersion),
    at: count(record._tsDateAdded),
    changes: list(record._aChangeLog)
      .map((c) => ({ kind: /\w/.test(c?.cat ?? '') ? text(c.cat) : '', text: text(c?.text) }))
      .filter((c) => c.text),
    text: html(record._sText),
    files: list(record._aFiles).map((f) => text(f?._sFile)).filter(Boolean),
    mayEdit: record._aAccess?.Update_Edit === true,
    mayTrash: record._aAccess?.Update_Trash === true,
    raw: record,
  };
}

/** What an update is called. */
export const nameOf = ({ name, version }: { name: string; version: string }): string => name || (version ? `Version ${version}` : 'Update');

export const updateList =
  (model: string, id: number): ListSource<Update> =>
  (page, signal) =>
    loadPage(`${model}/${id}/Updates`, { _nPage: page, _nPerpage: 5 }, toUpdate, signal);

export function toTodo(record: any): Todo | null {
  if (!record?._idRow) return null;
  return {
    key: record._idRow,
    text: text(record._sText),
    priority: text(record._sPriority),
    level: count(record._nPriority) || 2,
    percent: count(record._nCompletion),
    done: record._bIsComplete === true,
    deadline: shaped(record._dsDeadline, /^\d{4}-\d{2}-\d{2}$/),
    color: shaped(record._sColor, /^#[\da-f]{6}$/i),
    sticky: record._bIsSticky === true,
    mayEdit: record._aAccess?.Todo_Edit === true,
    mayTrash: record._aAccess?.Todo_Trash === true,
    raw: record,
  };
}

export const todoList =
  (model: string, id: number, done?: boolean): ListSource<Todo> =>
  (page, signal) =>
    loadPage(`${model}/${id}/Todos`, { _nPage: page, _nPerpage: done === false ? 5 : 30, _bIsComplete: done }, toTodo, signal);

export function toIssue(record: any): Issue | null {
  if (!record?._idRow) return null;
  return {
    key: record._idRow,
    text: html(record._sText),
    open: record._sState !== 'closed',
    sticky: record._bIsSticky === true,
    at: count(record._tsDateAdded),
    // Reports from before GameBanana had members are signed with an email address, which is nobody's business.
    by: nameFrom(record._aSubmitter?._sName).split('@')[0]!,
    byUrl: toMember(record._aSubmitter)?.id ? toMember(record._aSubmitter)!.url : '',
    mayEdit: record._aAccess?.Issue_Edit === true,
    raw: { ...record, _aSubmitter: undefined },
  };
}

export const issueList =
  (model: string, id: number): ListSource<Issue> =>
  (page, signal) =>
    loadPage(`${model}/${id}/Issues`, { _nPage: page }, toIssue, signal).catch((error) => {
      if (error instanceof ApiError && error.code === 'ISSUES_DISABLED') return { items: [], total: 0, done: true, off: true };
      throw error;
    });

/** Rows without a number of their own. The same member can be in a list twice. */
const rows = <T>(path: string, params: Record<string, number>, read: (record: any) => T | null): ListSource<T & { key: string }> =>
  (page, signal) => {
    let i = 0;
    return loadPage(path, { _nPage: page, ...params }, (record: any) => {
      const row = record && read(record);
      return row ? { ...row, key: String(record._idRow ?? `${page}.${i++}`) } : null;
    }, signal);
  };

export type PeopleKind = 'likes' | 'subscribers' | 'thankers';
const PEOPLE = { likes: 'Likes', subscribers: 'Subscribers', thankers: 'Thanks' };

export const personList = (model: string, id: number, kind: PeopleKind): ListSource<Row & { points: number }> =>
  rows(`${model}/${id}/${PEOPLE[kind]}`, {}, (r) => {
    const who = toMember(r._aSubscriber ?? r._aSubmitter);
    return who && { who, at: count(r._tsDateAdded), points: count(r._nAmount) };
  });

/** Collections others keep private are in the list without anything to show. */
export const collectionList = (model: string, id: number): ListSource<{ key: string; entry: Entry | null }> =>
  rows(`${model}/${id}/Collections`, {}, (r) => {
    const entry = toEntry(r, 'Collection');
    return entry || r._bIsPrivate ? { entry } : null;
  });

/** Who voted for what in a poll, or how they rate an idea. */
export const voteList = (model: string, id: number): ListSource<Row & { choice: number }> =>
  rows(`${model}/${id}/${model === 'Poll' ? 'Votes' : 'Ratings'}`, { _nPerpage: 10 }, (r) => ({
    who: toMember(r._aVoter ?? r._aRater),
    at: count(r._tsDateAdded),
    choice: count(r._iChoice ?? r._iRating),
  }));

export interface Prize extends Row {
  points: number;
  why: string;
  entries: Entry[];
}

/** Who won points in a jam or for a request. */
export const prizeList = (model: string, id: number): ListSource<Prize> =>
  rows(`${model}/${id}/Bounty/Recipients`, {}, (r) => ({
    who: toMember(r._aRecipient),
    at: count(r._tsDateAdded),
    points: count(r._nAmount),
    why: text(r._sReason),
    entries: list(r._aEntries).flatMap((e) => toEntry(e) ?? []),
  }));

export const giverList = (model: string, id: number): ListSource<Row & { points: number }> =>
  rows(`${model}/${id}/Bounty/Contributors`, {}, (r) => ({ who: toMember(r._aContributor), at: count(r._tsDateAdded), points: count(r._nAmount) }));

/** The entries of a jam, or what a project works on and has finished. */
export type Works = 'Entries' | 'Wips' | 'FinishedWorks';
export const workList =
  (model: string, id: number, works: Works): ListSource<Entry> =>
  (page, signal) =>
    loadPage(`${model}/${id}/${works}`, { _nPage: page }, (r) => toEntry(r), signal);

export interface Around {
  title: string;
  /** The whole list. */
  href: string;
  most: number;
  /** Where it is remembered. Several posts can have the same one. */
  key: QueryKey;
  load(signal?: AbortSignal): Promise<Entry[]>;
}

/** Other posts that someone who reads this one may want to see. */
export function moreAround(post: Post): Around[] {
  const part = (title: string, model: string, filter: string, value: number, most: number, href?: string): Around => {
    const all = new URL(viewHref({ name: 'section', model }));
    all.searchParams.set(`_aFilters[${filter}]`, String(value));
    return {
      title,
      href: href || all.href,
      most,
      key: [...keys.feed('around'), model, filter, value],
      load: async (signal) => (await sectionList(model, { sort: '', filters: {} }, { [filter]: value })(1, signal)).items,
    };
  };
  const category = post.categories.at(-1);
  return [
    ...(post.by?.id ? [part(`More from ${post.by.name}`, post.model, 'Generic_Submitter', post.by.id, 4)] : []),
    ...(post.by?.id && post.model !== 'Wip' ? [part(`WiPs from ${post.by.name}`, 'Wip', 'Generic_Submitter', post.by.id, 2)] : []),
    ...(post.studio?.id ? [part(`More from ${post.studio.name}`, post.model, 'Generic_Studio', post.studio.id, 4)] : []),
    ...(category?.id ? [part(`More in ${category.name}`, post.model, 'Generic_Category', category.id, 4, category.url)] : []),
  ];
}
