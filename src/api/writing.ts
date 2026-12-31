import { apiGet, apiSend } from './client';
import { type Comment, type Stamp, type StampCategory, stampsOf, toComment } from './comments';
import { count, nameFrom, picture, text } from './entries';
import { kept } from '../queries/client';
import { keys } from '../queries/keys';

// Everything here that sends something is seen by others.

export interface Picture {
  file: string;
  url: string;
  /** As GameBanana gave it, which it wants back with the text. */
  raw: object;
}
export interface Said {
  /** HTML. */
  text: string;
  pictures: Picture[];
}

function mentioned(html: string): string[] {
  const all = new DOMParser().parseFromString(html, 'text/html').querySelectorAll('[data-type="mention"]');
  return [...new Set([...all].map((a) => a.getAttribute('data-id') ?? '').filter((id) => /^\d+$/.test(id)))];
}
const bodyOf = ({ text, pictures }: Said) => ({
  _sText: text,
  _aImages: pictures.map((p) => p.raw),
  _aImageFiles: pictures.map((p) => p.file),
  _aMentionedMemberRowIds: mentioned(text),
});

export async function addComment(model: string, id: number, said: Said): Promise<Comment | null> {
  return toComment((await apiSend<any>('POST', `${model}/${id}/Post/Add`, bodyOf(said)))?._aPost);
}
export async function addReply(to: number, said: Said): Promise<Comment | null> {
  return toComment((await apiSend<any>('POST', `Post/${to}`, bodyOf(said)))?._aPost);
}

/** The answer to a change only has what is new. */
const changed = (comment: Comment, answer: any): Comment => toComment({ ...comment.raw, ...answer?._aPost }) ?? { ...comment, gone: true, text: '', pictures: [], stamps: [], can: answer?._aPost?._aAccess ?? {} };

export async function editComment(comment: Comment, said: Said): Promise<Comment> {
  return changed(comment, await apiSend('PATCH', `Post/${comment.key}`, { ...comment.raw, ...bodyOf(said) }));
}
/** Only for one's own. For those of others GameBanana wants to know which rule they broke. */
export async function removeComment(comment: Comment): Promise<Comment> {
  return changed(comment, await apiSend('DELETE', `Post/${comment.key}`, { action: 'trash', post: comment.raw }));
}
export async function restoreComment(comment: Comment): Promise<Comment> {
  return changed(comment, await apiSend('PATCH', `Post/${comment.key}/Untrash`, { action: 'untrash', post: comment.raw }));
}

export type Mark = 'pin' | 'answer' | 'example';
export async function setMark(comment: Comment, mark: Mark, on: boolean): Promise<Comment> {
  const [method, name] = mark === 'example' ? (['PATCH', on ? 'Exemplify' : 'Unexemplify'] as const) : ([on ? 'PATCH' : 'DELETE', mark === 'pin' ? 'Pin' : 'TopAnswer'] as const);
  return changed(comment, await apiSend(method, `Post/${comment.key}/${name}`));
}

export interface StampChoice {
  id: string;
  name: string;
  category: StampCategory;
  /** It has to be bought in the Shop first. */
  locked: boolean;
  on: boolean;
}
export async function loadStamps(comment: number, unlocks: string[], signal?: AbortSignal): Promise<StampChoice[]> {
  const [all, own] = await Promise.all([apiGet<any>('Util/Config/Stamps', { signal }), apiGet<any>(`Post/${comment}/AccessorStamps`, { signal })]);
  const placed = new Set((Array.isArray(own) ? own : []).map(String));
  return (Array.isArray(all) ? all : [])
    .filter((s) => s?._idRow && s._sTitle)
    .map((s) => ({ id: String(s._idRow), name: text(s._sTitle), category: stampsOf([s])[0]!.category, locked: Boolean(s._sUnlockName) && !unlocks.includes(s._sUnlockName), on: placed.has(String(s._idRow)) }));
}
export async function saveStamps(comment: number, ids: string[]): Promise<Stamp[]> {
  return stampsOf((await apiSend<any>('PATCH', `Post/${comment}/Stamp`, { _aStampIds: ids }))?._aStamps);
}

export async function uploadPicture(file: File): Promise<Picture> {
  const form = new FormData();
  form.append('image', file);
  const raw = await apiSend<any>('POST', 'Post/ImageUpload', form);
  return { file: text(raw?._sFile), url: picture(`${raw?._sBaseUrl}/${raw?._sFile}`), raw };
}

export const findMembers = (name: string): Promise<{ id: number; name: string }[]> =>
  kept([...keys.search, 'members', name], async () => {
    const answer = await apiGet<any>(`DirectMessage/RecipientSearch?${new URLSearchParams({ _sUsername: name, _bMinimalResponse: 'true' })}`);
    const all: any[] = Array.isArray(answer?._aRecords) ? answer._aRecords : [];
    return all.map((m) => ({ id: count(m?._idRow), name: nameFrom(m?._sName) })).filter((m) => m.id && m.name);
  });
