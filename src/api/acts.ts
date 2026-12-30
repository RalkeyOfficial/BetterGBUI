import { apiGet, apiSend } from './client';
import { count, nameFrom, text } from './entries';
import { appLink } from './post';

// Everything here changes something on the account, or something that others can see.

/** Gives the new number of likes, if GameBanana says so. */
export async function setLike(model: string, id: number, liked: boolean): Promise<number | null> {
  return (await apiSend<any>(liked ? 'POST' : 'DELETE', `${model}/${id}/Like`))?._nLikeCount ?? null;
}

/** Follows a game, a post, a member or a studio, or stops when there is a subscription. */
export async function follow(model: string, id: number, subscription: number | null): Promise<{ subscription: number | null; subscribers: number | null }> {
  const answer = subscription ? await apiSend<any>('DELETE', `Subscription/${subscription}`) : await apiSend<any>('POST', `${model}/${id}/Subscription/Add`);
  return {
    subscription: (answer?._bAccessorIsSubscribed && answer._idAccessorSubscriptionRow) || null,
    subscribers: answer?._nSubscriberCount ?? null,
  };
}

/** The amounts GameBanana offers. */
export const POINTS = [5, 10, 25, 50, 100, 250, 500, 1000];

export async function thank(model: string, id: number, points: number): Promise<number | null> {
  return (await apiSend<any>('POST', `${model}/${id}/Thank/Add`, { _nPointsToDonate: points }))?._nThanksCount ?? null;
}

export interface Friendship {
  buddy: boolean;
  /** A request that has not been answered yet. */
  asked: boolean;
}
export async function changeBuddy(id: number, now: Friendship): Promise<Friendship> {
  if (now.buddy) await apiSend('DELETE', `Member/Buddy/${id}`);
  else await apiSend(now.asked ? 'DELETE' : 'POST', `Member/Buddy/${id}/Request`);
  return { buddy: false, asked: !now.buddy && !now.asked };
}

export interface OwnCollection {
  id: number;
  name: string;
  isPrivate: boolean;
  /** Whether the post is in it. */
  has: boolean;
}
export async function loadCollections(model: string, id: number): Promise<OwnCollection[]> {
  const answer = await apiGet<any>(`${model}/${id}/AccessorCollections`);
  const all: any[] = Array.isArray(answer?._aAllCollections) ? answer._aAllCollections : [];
  const inside: number[] = Array.isArray(answer?._aCollectionInclusions) ? answer._aCollectionInclusions : [];
  return all.map((c) => ({ id: count(c._idRow), name: nameFrom(c._sName), isPrivate: c._bIsPrivate === true, has: inside.includes(c._idRow) }));
}

export async function collect(model: string, id: number, collection: number, on: boolean): Promise<void> {
  await apiSend(on ? 'POST' : 'DELETE', `${model}/${id}/${on ? 'AddToCollection' : 'RemoveFromCollection'}`, { _idCollectionRow: collection });
}

export async function addCollection(name: string, isPrivate: boolean, password: string): Promise<number> {
  const answer = await apiSend<any>('POST', 'Collection/Add', { _sName: name, ...(isPrivate && { _bIsPrivate: true, ...(password && { _sPassword: password }) }) });
  return count(answer?._idRow);
}

const voteOf = (model: string, id: number) => `${model}/${id}/${model === 'Poll' ? 'Vote' : 'Rating'}`;

/** Votes in a poll or rates an idea. */
export async function castVote(model: string, id: number, choice: number, anonymous: boolean, again: boolean): Promise<void> {
  await apiSend(again ? 'PATCH' : 'POST', voteOf(model, id), { [model === 'Poll' ? '_iChoice' : '_iRating']: choice, _bIsAnonymous: anonymous });
}
export async function takeVoteBack(model: string, id: number): Promise<void> {
  await apiSend('DELETE', voteOf(model, id));
}

export async function addIssue(model: string, id: number, said: string): Promise<void> {
  await apiSend('POST', `${model}/${id}/Issue/Add`, { _sText: said });
}
/** GameBanana wants the issue back as it gave it. */
export async function setIssueOpen(record: any, open: boolean): Promise<void> {
  await apiSend('PATCH', `Issue/${record._idRow}`, { ...record, _sState: open ? 'open' : 'closed' });
}

const toHtml = (said: string) => said.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\n', '<br>');

export async function requestOwnership(model: string, id: number, reason: string): Promise<void> {
  await apiSend('POST', `${model}/${id}/OwnershipRequest`, { _sReason: toHtml(reason) });
}

/** Has a mod manager on another computer of the member download a file. */
export async function sendToManager(file: number, manager: string): Promise<void> {
  await apiSend('POST', `RemoteInstall/${file}/${encodeURIComponent(manager)}`);
}
/** Gives the address that has a mod manager tie itself to the account. */
export async function pairManager(manager: string): Promise<string> {
  return appLink((await apiSend<any>('POST', `RemoteInstall/Enroll/${encodeURIComponent(manager)}`))?._sPairingCommand);
}
