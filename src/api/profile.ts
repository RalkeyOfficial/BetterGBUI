import { linksIn, mailIn } from '../nav/html';
import { bySlug } from '../nav/sections';
import { isGameBanana } from '../origin';
import { FRESH } from '../queries/client';
import { ApiError, apiGet, pageGet } from './client';
import { loadConfig } from './config';
import { count, type Entry, link, nameFrom, picture, text, toEntries } from './entries';
import type { SectionCount } from './lists';
import { type Look, toLook } from './look';
import { type Member, toMember } from './people';

/** A studio or club. */
export interface Guild {
  key: string;
  id: number;
  model: 'Studio' | 'Club';
  name: string;
  url: string;
  banner: string;
  flag: string;
  /** What someone is in it. */
  role: string;
  members: number;
}
export interface Fact {
  name: string;
  value: string;
  url: string;
}
export interface Medal {
  key: string;
  name: string;
  /** `normal`, `rare` or `legendary`. */
  grade: string;
  picture: string;
  at: number;
}
export interface Friend extends Member {
  online: boolean;
}
export interface LogLine {
  key: number;
  text: string;
  /** Points, or 0 when it is not about points. */
  amount: number;
  at: number;
}
export interface Duty {
  title: string;
  items: { name: string; url: string; picture: string }[];
}
export interface Numbers {
  submissions: number;
  subscribers: number;
  points: number;
  medals: number;
  featured: number;
  thanked: number;
}
export interface Online {
  now: boolean;
  /** What they chose to say instead of "Online" or "Offline". */
  said: string;
  place: string;
  since: number;
  seen: number;
}

export interface Profile extends Member {
  honorary: string;
  /** Pays for a membership. */
  ripe: boolean;
  studio: Guild | null;
  online: Online | null;
  joined: number;
  points: number;
  rank: number;
  buddies: number;
  subscribers: number;
  /** The number of the visitor's subscription, which is what ends it. */
  subscription: number | null;
  buddy: boolean;
  /** One of the two asked the other. GameBanana does not say who. */
  asked: boolean;
  banned: { at: number; length: string; notice: string } | null;
  /** Only what GameBanana said. */
  numbers: Partial<Numbers>;
  /** The parts the member chose, in their order, under GameBanana's names. */
  parts: string[];
  /** The member's own layout, as they wrote it. */
  template: string;
  look: Look | null;
  own: boolean;
  /** HTML, as is `staffBio`. */
  announcement: string;
  staffBio: string;
  /** Lists of names and values, by the name of their part. */
  facts: Record<string, Fact[]>;
  duties: Duty[];
  medals: Medal[];
  friends: Friend[];
  followers: Friend[];
  studios: Guild[];
  clubs: Guild[];
  /** Who is next in the ranking, and by how many points. */
  leader: { who: Member; ahead: number } | null;
  /** How many ranks they went up, or down when it is below 0. */
  moved: number;
  unlocks: { name: string; about: string }[];
  awards: LogLine[];
  pointsLog: LogLine[];
  portfolio: Entry[];
  featured: Entry[];
}

const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const html = (value: unknown): string => (typeof value === 'string' ? value : '');
const all = <T>(value: unknown, read: (one: any, i: number) => T | null): T[] => list(value).map(read).filter((one) => one !== null);

export function toGuild(record: any, model: Guild['model']): Guild | null {
  const url = link(record?._sProfileUrl);
  const name = nameFrom(record?._sName);
  if (!url || !name) return null;
  const id = Number(record._idRow) || Number(/\/(\d+)$/.exec(url)?.[1] ?? 0);
  const identity = record._aPreviewContent?.identity;
  const place = record._aGuildMember;
  return {
    key: model + id,
    id,
    model,
    name,
    url,
    banner: picture(record._sBannerUrl ?? identity?._sBannerUrl),
    flag: picture(record._sFlagUrl ?? identity?._sFlagUrl),
    role: [text(place?._sRank), text(place?._sRole)].filter(Boolean).join(', '),
    members: count(record._nMemberCount),
  };
}

/** Their values are in the words of the member, or in a small piece of HTML with a link. */
function toFact(record: any): Fact | null {
  const name = text(record?._sCustomTitle) || text(record?._sTitle);
  const given = text(record?._sValue);
  const formatted = html(record?._sFormattedValue);
  const value = text(formatted) || given;
  if (!name || !value) return null;
  const url = link(given) || (formatted.includes('<a') ? linksIn(formatted)[0]?.href ?? mailIn(formatted) : '');
  return { name, value, url };
}

/** The parts that are lists of names and values. One GameBanana adds later has the name of the part too. */
const FACTS: Record<string, string> = {
  Bio: '_aBio',
  ContactInfo: '_aContactInfo',
  PcSpecs: '_aPcSpecs',
  SoftwareKit: '_aSoftwareKit',
  Communities: '_aCommunities',
  GamingDevices: '_aGamingDevices',
  DonationMethods: '_aDonationMethods',
};
/** Parts of another kind, which may still have names and values in them. */
const OTHERS = ['Medals', 'Buddies', 'Subscribers', 'Unlocks', 'Awards', 'PointsLog', 'Portfolio', 'FeaturedSubs', 'StudioMembership', 'ClubMembership', 'Responsibilities', 'SubmissionCounts'];

function factsOf(record: any, parts: string[]): Record<string, Fact[]> {
  const unknown = parts.filter((part) => !FACTS[part] && !OTHERS.includes(part)).map((part) => [part, `_a${part}`]);
  const read = [...Object.entries(FACTS), ...unknown].map(([part, field]) => [part, all(record[field!], toFact)] as [string, Fact[]]);
  return Object.fromEntries(read.filter(([, facts]) => facts.length));
}

export const toMedal = (record: any): Medal | null => {
  const image = picture(record?._sImage);
  const name = text(record?._sName);
  if (!image || !name) return null;
  const file = /([^/]+)\.\w+$/.exec(image)?.[1] ?? image;
  return { key: String(record._idRow ?? file), name, grade: text(record._sGrade), picture: image, at: count(record._tsDateAdded) };
};

export const toFriend = (record: any): Friend | null => {
  const member = toMember(record);
  return member?.id ? { ...member, online: record._bIsOnline === true } : null;
};

/** A name in GameBanana's code in words, such as "Forum helpers" for "ForumHelpers". */
export const inWords = (name: string): string => {
  const words = name.replace(/([a-z\d])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const DUTIES: Record<string, string> = {
  _aModgroups: 'Site staff',
  _aStudioLeaderships: 'Studio leader',
  _aClubLeaderships: 'Club leader',
  _aGamePermits: 'Game manager',
};
function dutiesOf(value: any): Duty[] {
  if (!value || typeof value !== 'object') return [];
  return Object.entries<any>(value).flatMap(([kind, held]) => {
    const items = Object.values<any>(held && typeof held === 'object' ? held : {}).flatMap((one) => {
      const name = nameFrom(typeof one === 'string' ? one : one?._sName ?? one?._sTitle);
      return name ? [{ name, url: link(one?._sProfileUrl), picture: picture(one?._sIconUrl ?? one?._sFlagUrl) }] : [];
    });
    return items.length ? [{ title: DUTIES[kind] ?? inWords(kind.replace(/^_a/, '')), items }] : [];
  });
}

function onlineOf(record: any): Online | null {
  const status = record._aOnlineStatus;
  const now = (status?._bIsOnline ?? record._bIsOnline) === true;
  const said = text(now ? record._sOnlineTitle : record._sOfflineTitle);
  if (!status && !now && !said) return null;
  // The way there as links, of which the first is always the homepage.
  const place = text(status?._sLocation).replace(/^Home( > |$)/, '').replace(/\[location redacted\]/, '');
  return { now, said, place, since: count(status?._tsSessionCreationTime), seen: count(status?._tsLastSeenTime) };
}

function numbersOf(record: any): Partial<Numbers> {
  const core = record._aCoreStats ?? {};
  const medals = [record._aNormalMedals, record._aRareMedals, record._aLegendaryMedals].filter(Array.isArray);
  const said: Record<keyof Numbers, unknown> = {
    submissions: core._nCurrentSubmissions,
    subscribers: core._nCurrentSubscribers ?? record._nSubscriberCount,
    points: record._nPoints ?? core._nPoints,
    medals: core._nMedalsCount ?? (medals.length ? medals.flat().length : undefined),
    featured: core._nSubmissionsFeatured,
    thanked: core._nThanksReceived,
  };
  return Object.fromEntries(Object.entries(said).filter(([, value]) => typeof value === 'number'));
}

const toLogLine = (name: string) => (record: any, i: number): LogLine | null => {
  const said = text(record?.[name]);
  if (!said) return null;
  const amount = Math.abs(count(record._nAmount)) * (record._sType === undefined || record._sType === 'deposit' ? 1 : -1);
  return { key: Number(record._idRow) || i, text: said, amount: amount || 0, at: count(record._tsDateAdded) };
};

/** Everything a profile says about a member. */
export function toProfile(record: any): Profile {
  const member = toMember(record);
  if (!member?.id) throw new ApiError('shape');
  const parts = list(record._aProfileModules).filter((part) => typeof part === 'string');
  const honorary = text(record._sHonoraryTitle);
  const leader = record._bHasPointsLeader ? toMember(record._aPointsLeader) : null;
  const moved = count(record._nPointsRankMovement);
  return {
    ...member,
    title: toMember({ ...record, _sHonoraryTitle: '' })!.title,
    honorary,
    ripe: record._bHasRipe === true,
    studio: toGuild(record._aAffiliatedStudio, 'Studio'),
    online: onlineOf(record),
    joined: count(record._tsJoinDate),
    points: count(record._nPoints),
    rank: count(record._nPointsRank),
    buddies: count(record._nBuddyCount),
    subscribers: count(record._nSubscriberCount),
    subscription: (record._bAccessorIsSubscribed && count(record._idAccessorSubscriptionRow)) || null,
    buddy: record._bAccessorIsBuddy === true,
    asked: record._bBuddyRequestExistsWithAccessor === true,
    banned: record._bIsBanned === true ? { at: count(record._aBanInfo?._tsDateBanned), length: text(record._aBanInfo?.length), notice: html(record._aBanInfo?.text) } : null,
    numbers: numbersOf(record),
    parts,
    template: html(record._sProfileTemplate),
    look: toLook(record._aSubjectShaper),
    own: record._bAccessorIsSubmitter === true,
    announcement: html(record._sGsa),
    staffBio: html(record._sStaffBio) || html(record._sStaffProfile),
    facts: factsOf(record, parts),
    duties: dutiesOf(record._aResponsibilities),
    medals: all(record._aMedals, toMedal),
    friends: all(record._aBuddies, (one) => toFriend(one?._aBuddy)),
    followers: all(record._aSubscribers, (one) => toFriend(one?._aSubscriber)),
    studios: all(record._aStudioMembership, (one) => toGuild(one, 'Studio')),
    clubs: all(record._aClubMembership, (one) => toGuild(one, 'Club')),
    leader: leader && { who: { ...leader, id: leader.id || Number(/\/(\d+)$/.exec(leader.url)?.[1] ?? 0) }, ahead: count(record._aPointsLeader._sPointsAhead) },
    moved: moved ? (record._bRankHasClimbed ? 1 : -1) * Math.abs(moved) : 0,
    unlocks: Object.values<any>(record._aUnlocks ?? {}).flatMap((one) => (text(one?._sTitle) ? [{ name: text(one._sTitle), about: text(one._sDescription) }] : [])),
    awards: all(record._aAwards, toLogLine('_sAwardTitle')),
    pointsLog: all(record._aPointsLog, toLogLine('_sReason')),
    portfolio: toEntries(record._aPortfolio),
    featured: toEntries(record._aFeaturedSubs),
  };
}

export const loadProfile = async (id: number, signal?: AbortSignal): Promise<Profile> => toProfile(await apiGet(`Member/${id}/ProfilePage`, { signal }));

/** The numbers at the top. Those the profile does not have come from the statistics, and are left out when those fail. */
export async function loadNumbers({ id, numbers }: Profile, signal?: AbortSignal): Promise<Partial<Numbers>> {
  const lacks = (...names: (keyof Numbers)[]) => names.some((name) => numbers[name] === undefined);
  const [stats, medals] = await Promise.all([
    lacks('submissions', 'featured', 'thanked', 'subscribers') ? apiGet<any>(`Member/${id}/StatsOverview`, { signal }).catch(() => null) : null,
    lacks('medals') ? apiGet<any>(`Member/${id}/Medals`, { signal }).catch(() => null) : null,
  ]);
  const stat = (group: string, title: string): unknown => list(stats?.[group]?._aStats).find((one) => one?._sTitle === title)?._nValue;
  const found: Partial<Record<keyof Numbers, unknown>> = {
    submissions: stat('Submissions', 'Current Submissions'),
    subscribers: stat('Subscribers', 'Current'),
    featured: stat('Featurings', 'Featured'),
    thanked: stat('Thanks', 'Received'),
    medals: medals?._aMetadata?._nRecordCount,
  };
  return { ...Object.fromEntries(Object.entries(found).filter(([, value]) => typeof value === 'number')), ...numbers };
}

export const loadMayComment = async (model: string, id: number, signal?: AbortSignal): Promise<boolean> => (await apiGet<any>(`${model}/${id}/Config`, { signal }))?._aAccess?.Post_Add === true;

/** The address of the style someone made for the page at this path, or nothing. */
export async function loadStyleAddress(path: string): Promise<string> {
  const address = (await loadConfig(path, FRESH))?._sUberstyleUrl ?? '';
  return isGameBanana(address) ? address : '';
}

/** What only GameBanana's own page of a member, studio or club says. */
export interface OwnPage {
  /** How many of everything they posted. What is not a section of ours goes by the word in its address. */
  counts: SectionCount[];
  /** GameBanana's own style files, which the styles of members build on. */
  css: string[];
}

export async function loadOwnPage(slug: 'members' | 'studios' | 'clubs', id: number, signal?: AbortSignal): Promise<OwnPage> {
  const page = new DOMParser().parseFromString(await pageGet(`${slug}/${id}`, { signal }), 'text/html');
  const css = [...page.querySelectorAll('link[rel="stylesheet"]')].map((one) => one.getAttribute('href') ?? '');
  const counts = new Map<string, SectionCount>();
  for (const a of page.querySelectorAll(`a[href*="/${slug}/submissions/"]`)) {
    const section = new RegExp(`/${slug}/submissions/(\\w+)/${id}$`).exec(a.getAttribute('href')!)?.[1];
    const number = Number((a.querySelector('itemCount')?.textContent ?? '').replace(/\D/g, ''));
    const name = text(a.querySelector('span')?.textContent);
    if (section && number && name) counts.set(section, { model: bySlug(section)?.model ?? section, name, count: number });
  }
  return { counts: [...counts.values()], css: css.filter(isGameBanana) };
}
