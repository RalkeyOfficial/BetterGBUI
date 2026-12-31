import { apiGet, apiSend } from './client';
import { count, picture, text } from './entries';
import { type ListSource, loadPage } from './lists';
import { type Member, toMember } from './people';

export type StampCategory = 'positive' | 'negative' | 'neutral';
export interface Stamp {
  name: string;
  category: StampCategory;
  count: number;
}
export interface Comment {
  key: number;
  /** Nobody, when it was removed. */
  by: Member | null;
  at: number;
  edited: boolean;
  /** HTML. */
  text: string;
  pictures: { small: string; full: string }[];
  /** Why it stands above the others. */
  mark: '' | 'example' | 'answer' | 'pinned' | 'staff';
  /** What the writer has to do with the post. */
  labels: string[];
  stamps: Stamp[];
  replies: number;
  language: string;
  /** What the visitor may do with it, as in `Post_Reply`. */
  can: Record<string, boolean>;
  gone: boolean;
  /** Who removed it and why, for those who may know. `why` is HTML. */
  notice: { by: Member | null; rule: { id: string; code: string } | null; why: string } | null;
  /** As GameBanana gave it, which it wants back with a change. */
  raw: object;
}

export type Order = 'popular' | 'newest';

const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const MARKS = ['', 'example', 'answer', 'pinned', 'staff'] as const;

const toStamp = (s: any): Stamp => ({
  name: text(s?._sTitle),
  category: s?._sCategory === 'positive' || s?._sCategory === 'negative' ? s._sCategory : 'neutral',
  count: count(s?._nCount),
});
export const stampsOf = (all: unknown): Stamp[] => list(all).map(toStamp).filter((s) => s.name);

export function toComment(record: any): Comment | null {
  if (!record?._idRow) return null;
  const gone = Number(record._nStatus) === 3;
  const trash = record._aTrashNotice;
  const replies = count(record._nReplyCount);
  // What was removed only matters for what still hangs on it.
  if (gone && !trash && !replies) return null;
  const rule = trash?._aRuleViolated;
  return {
    key: record._idRow,
    by: toMember(record._aPoster),
    at: count(record._tsDateAdded),
    edited: count(record._tsDateModified) > 0,
    text: (!gone || trash) && typeof record._sText === 'string' ? record._sText : '',
    pictures: list(record._aPreviewContent?.screenshots).flatMap((shot) => {
      const full = picture(`${shot?._sBaseUrl}/${shot?._sFile}`);
      return full ? [{ full, small: (shot._sFile220 && picture(`${shot._sBaseUrl}/${shot._sFile220}`)) || full }] : [];
    }),
    mark: MARKS[Number(record._iPinLevel)] ?? '',
    labels: list(record._aLabels).map(text).filter(Boolean),
    stamps: stampsOf(record._aStamps),
    replies,
    language: text(record._sLang),
    can: record._aAccess && typeof record._aAccess === 'object' ? record._aAccess : {},
    gone,
    notice: gone && trash ? { by: toMember(trash._aTrasher), rule: rule && !trash._bIsTrashedByOwner ? { id: text(rule._sId), code: text(rule._sCode) } : null, why: typeof trash._sDetails === 'string' ? trash._sDetails : '' } : null,
    raw: record,
  };
}

export const commentList =
  (model: string, id: number, order: Order): ListSource<Comment> =>
  (page, signal) =>
    loadPage(`${model}/${id}/Posts`, { _nPage: page, _nPerpage: 15, _sSort: order }, toComment, signal);

export const replyList =
  (id: number): ListSource<Comment> =>
  (page, signal) =>
    loadPage(`Post/${id}/Posts`, { _nPage: page, _nPerpage: 20 }, toComment, signal);

/** Who placed the stamps on a comment. Each person is a link, as HTML. */
export async function loadStampers(id: number, signal?: AbortSignal): Promise<(Stamp & { people: string[] })[]> {
  const all = list(await apiGet(`Post/${id}/Stamps`, { signal })).filter((s) => s?._sTitle);
  return all.map((s) => ({ ...toStamp(s), people: list(s._aStampers).filter((p) => typeof p === 'string') }));
}

/** Gives HTML. */
export async function translateComment(id: number, language: string): Promise<string> {
  const said = (await apiSend<any>('POST', `Post/${id}/Translation`, { _sTargetLanguage: language }))?._sText;
  return typeof said === 'string' ? said : '';
}
