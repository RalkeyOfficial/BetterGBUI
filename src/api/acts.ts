import type { GuildModel } from '../mode';
import { apiGet, apiSend } from './client';
import { count, nameFrom, text } from './entries';
import { appLink } from './post';
import { requests } from './profileLists';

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

export async function answerBuddy(id: number, accept: boolean): Promise<void> {
  await apiSend('PATCH', `Member/Buddy/${id}/${accept ? 'Accept' : 'Decline'}`);
}
/** Looks in the visitor's latest requests, because a profile only says that there is one. */
export async function whoAsked(id: number, self: number, signal?: AbortSignal): Promise<'me' | 'them' | null> {
  const [incoming, outgoing] = await Promise.all([requests(self, 'in')(1, signal), requests(self, 'out')(1, signal)]);
  if (incoming.items.some(({ who }) => who.id === id)) return 'them';
  return outgoing.items.some(({ who }) => who.id === id) ? 'me' : null;
}

/** Gives what GameBanana says about it. */
export async function donate(id: number, points: number, message: string): Promise<string> {
  return text((await apiSend<any>('POST', `Member/${id}/DonatePoints`, { _nAmount: points, _sMessage: message }))?._sSuccessMessage);
}

/** Ends the subscription of someone else to the visitor. */
export async function revokeSubscriber(row: number): Promise<void> {
  await apiSend('DELETE', `Subscription/${row}/Revoke`);
}
export async function unsubscribe(row: number): Promise<void> {
  await apiSend('DELETE', `Subscription/${row}`);
}
/** Joins, or asks to, whichever its leaders chose. */
export async function joinGuild(model: GuildModel, id: number, { reason, accepted }: { /** Why they should say yes. */ reason?: string; /** The rules. */ accepted?: boolean }): Promise<void> {
  await apiSend('POST', `${model}/${id}/Join`, { ...(reason !== undefined && { _sJoinPitch: toHtml(reason) }), ...(accepted !== undefined && { _bAcceptedTheRules: accepted }) });
}
export async function cancelJoin(model: GuildModel, id: number): Promise<void> {
  await apiSend('DELETE', `${model}/${id}/JoinRequest`);
}
export async function leaveGuild(self: number, kind: GuildModel, id: number): Promise<void> {
  await apiSend('PATCH', `Member/${self}/LeaveGuild`, { _sGuildType: kind, _idGuildRow: id });
}

export interface OwnCollection {
  id: number;
  name: string;
  isPrivate: boolean;
  /** Whether the post is in it. */
  has: boolean;
}
export async function loadCollections(model: string, id: number, signal?: AbortSignal): Promise<OwnCollection[]> {
  const answer = await apiGet<any>(`${model}/${id}/AccessorCollections`, { signal });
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
