import { apiGet } from './client';
import { count, type Entry, text, toEntry } from './entries';
import { type ListSource, loadPage } from './lists';
import { toMember } from './people';
import { type Friend, type Guild, type Medal, toFriend, toGuild, toMedal } from './profile';

/** The order of all submissions together, under GameBanana's names. */
export const SUBLOG_SORTS = [
  { value: 'udate', name: 'Last updated' },
  { value: 'date', name: 'Date added' },
  { value: 'name', name: 'Name' },
  { value: 'views', name: 'Views' },
  { value: 'downloads', name: 'Downloads' },
  { value: 'likes', name: 'Likes' },
] as const;

export interface SublogOrder {
  sort: string;
  down: boolean;
  name: string;
}
/** The order the list starts with. */
export const LATEST_FIRST: SublogOrder = { sort: 'udate', down: true, name: '' };

export const sublog =
  (id: number, { sort, down, name }: SublogOrder): ListSource<Entry> =>
  (page, signal) =>
    loadPage(
      `Member/${id}/Submissions/Sublog`,
      { _nPage: page, _sSort: sort, _sDirection: down ? 'DESC' : 'ASC', ...(name.trim() && { _sName: name.trim(), _sNameOperator: 'contains' }) },
      (record) => toEntry(record),
      signal,
    );

export const latest =
  (id: number): ListSource<Entry> =>
  (page, signal) =>
    loadPage(`Member/${id}/SubFeed`, { _nPage: page, _nPerpage: 8 }, (record) => toEntry(record), signal);

export interface PersonRow {
  key: string;
  /** The number GameBanana wants back to change something about it. */
  row: number;
  who: Friend;
  at: number;
  online: boolean;
  seen: number;
}

/** The member in a record, which goes by another name in every list. */
const memberIn = (record: any): any => Object.values<any>(record ?? {}).find((one) => toMember(one)?.id);

const people = (path: string, own: boolean): ListSource<PersonRow> => (page, signal) =>
  loadPage(path, { _nPage: page }, (record: any) => {
    const who = toFriend(memberIn(record));
    if (!who) return null;
    const row = own ? count(record._idRow) : who.id;
    const status = record._aOnlineStatus;
    return { key: String(row || who.id), row, who, at: count(record._tsDateAdded), online: status?._bIsOnline === true || who.online, seen: count(status?._tsLastSeenTime) };
  }, signal);

export const buddies = (id: number) => people(`Member/${id}/Buddies`, false);
export const requests = (id: number, way: 'in' | 'out') => people(`Member/${id}/${way === 'in' ? 'Incoming' : 'Outgoing'}BuddyRequests`, false);
/** GameBanana tells this about everyone, but it is only for the member. */
export async function loadRequestCounts(id: number, signal?: AbortSignal): Promise<{ in: number; out: number }> {
  const answer = await apiGet<any>(`Member/${id}/BuddiesSummary`, { signal });
  return { in: count(answer?._nIncomingRequestsCount), out: count(answer?._nOutgoingRequestsCount) };
}
export const subscribers = (id: number) => people(`Member/${id}/Subscribers`, true);

export interface EntryRow {
  key: string;
  row: number;
  entry: Entry;
  at: number;
}
/** `Content` is every kind of post. */
export type SubscriptionKind = 'Content' | 'Member' | 'Studio' | 'Game';

export const subscriptions =
  (id: number, model: SubscriptionKind): ListSource<EntryRow> =>
  (page, signal) =>
    loadPage(`Member/${id}/Subscriptions`, { _nPage: page, _sModelName: model }, (record: any) => {
      const entry = toEntry(record?._aSubscription, record?._aSubscription?._sModelName ?? model);
      const row = count(record?._idRow);
      return entry && row ? { key: String(row), row, entry, at: count(record._tsDateAdded) } : null;
    }, signal);

export const guilds =
  (id: number, model: Guild['model']): ListSource<Guild> =>
  (page, signal) =>
    loadPage(`Member/${id}/${model}s`, { _nPage: page }, (record) => toGuild(record, model), signal);

/** The parts of our Lists, with GameBanana's name for each and what is in it when a record does not say so. */
const LISTS: Record<string, [path: string, model: string]> = {
  likes: ['LikedSubmissions', 'Mod'],
  thankedsubs: ['ThankedSubmissions', 'Mod'],
  votedpolls: ['VotedPolls', 'Poll'],
  ratedideas: ['RatedIdeas', 'Idea'],
  contributedbounties: ['ContributedBounties', 'Request'],
  awardedbounties: ['AwardedBounties', 'Request'],
  participatedcontests: ['ParticipatedContests', 'Contest'],
  solvedquestions: ['SolvedQuestions', 'Question'],
};
export const memberList =
  (id: number, part: string): ListSource<EntryRow> =>
  (page, signal) => {
    const [path, model] = LISTS[part]!;
    return loadPage(`Member/${id}/${path}`, { _nPage: page }, (record: any) => {
      const entry = toEntry(record, record?._sModelName ?? model);
      return entry && { key: entry.key, row: entry.id, entry, at: 0 };
    }, signal);
  };

export async function loadMedals(id: number, signal?: AbortSignal): Promise<Medal[]> {
  const answer = await apiGet<any>(`Member/${id}/Medals`, { signal });
  return (Array.isArray(answer?._aRecords) ? answer._aRecords : []).map(toMedal).filter((medal: Medal | null) => medal !== null);
}

export interface Progress {
  key: string;
  name: string;
  grade: string;
  picture: string;
  /** From 0 to 1. */
  part: number;
}
const MEDALS = 'https://images.gamebanana.com/img/ico/medals/';

/** The medals a member does not have yet, the closest first. */
export async function loadProgress(id: number, signal?: AbortSignal): Promise<Progress[]> {
  const answer = await apiGet<any>(`Member/${id}/MedalProgress`, { signal });
  const known = new Map<string, any[]>(Object.values<any>(answer?._aFlattenedAllMedals ?? {}).map((one) => [one?._aMedal?.[0], one?._aMedal]));
  return Object.entries<any>(answer?._aMedalProgress ?? {})
    .flatMap(([file, part]) => {
      const medal = known.get(file);
      if (!medal || !/^\w+\.\w+$/.test(file)) return [];
      return [{ key: file, name: text(medal[1]), grade: text(medal[2]), picture: MEDALS + file, part: Math.min(1, Math.max(0, count(part))) }];
    })
    .sort((a, b) => b.part - a.part);
}

