import type { GuildModel } from '../mode';
import { type Colors, toColors } from '../style/colors';
import { ApiError, apiGet } from './client';
import { count, type Entry, type EntryGame, link, nameFrom, picture, text, toEntries, toEntryGame } from './entries';
import { type Member, toMember } from './people';
import { type Friend, type LogLine, toFriend } from './profile';

/** What the button to join does: `reason` is asking with a reason that has to be there, and `unknown` is for GameBanana's own form. */
export type JoinMode = 'now' | 'ask' | 'reason' | 'closed' | 'unknown';

export interface Position {
  key: string;
  skill: string;
  game: EntryGame | null;
  /** HTML. */
  notes: string;
}

export interface GuildPage {
  model: GuildModel;
  id: number;
  name: string;
  url: string;
  banner: string;
  flag: string;
  motto: string;
  /** HTML. */
  about: string;
  /** The leaders' own layout, as they wrote it. */
  template: string;
  /** The parts the leaders chose, in their order, under GameBanana's names. */
  parts: string[];
  colors: Colors;
  members: number;
  subscribers: number;
  /** The number of the visitor's subscription, which is what ends it. */
  subscription: number | null;
  /** 0 without a rank. */
  rank: number;
  started: number;
  active: number;
  join: JoinMode;
  /** How the visitor stands with it. */
  joined: boolean;
  asked: boolean;
  owner: boolean;
  founder: Member | null;
  leaders: Friend[];
  links: string[];
  skills: string[];
  games: { name: string; icon: string }[];
  positions: Position[];
  picks: Entry[];
}

const JOINING: Record<string, JoinMode> = { auto_accept: 'now', basic_approval: 'ask', pitch_approval: 'reason', close: 'closed' };

const html = (value: unknown): string => (typeof value === 'string' ? value : '');
/** GameBanana sends some lists as an object with numbers as names. */
const list = (value: unknown): any[] => (value && typeof value === 'object' ? Object.values(value) : []);
const texts = (value: unknown): string[] => list(value).map(text).filter(Boolean);

export const toPositions = (value: unknown): Position[] =>
  list(value).flatMap((one, i) => {
    const skill = text(one?._sSkill);
    return skill ? [{ key: `${i} ${skill}`, skill, game: toEntryGame(one._aGame), notes: html(one._sNotes) }] : [];
  });

export function toGuildPage(record: any, model: GuildModel): GuildPage {
  const id = Number(record?._idRow);
  const name = nameFrom(record?._sName);
  // GameBanana has a notice of its own for what was trashed.
  if (!id || !name || record._bIsTrashed === true) throw new ApiError('shape');
  const identity = record._aPreviewContent?.identity;
  return {
    model,
    id,
    name,
    url: link(record._sProfileUrl),
    banner: picture(record._sBannerUrl) || picture(identity?._sBannerUrl),
    flag: picture(record._sFlagUrl) || picture(identity?._sFlagUrl),
    motto: text(record._sMotto),
    about: html(record._sText),
    template: html(record._sProfileTemplate),
    parts: list(record._aProfileModules).filter((part) => typeof part === 'string'),
    colors: toColors(record._aEzUber),
    members: count(record._nMemberCount),
    subscribers: count(record._nSubscriberCount),
    subscription: (record._bAccessorIsSubscribed && count(record._idAccessorSubscriptionRow)) || null,
    rank: count(record._nRank),
    started: count(record._tsDateAdded),
    active: count(record._tsLastActivityDate),
    join: Object.hasOwn(JOINING, record._sJoinMode) ? JOINING[record._sJoinMode]! : 'unknown',
    joined: record._bAccessorIsInGuild === true,
    asked: record._bAccessorHasPendingJoinRequest === true,
    owner: record._bAccessorIsSubmitter === true,
    founder: toMember(record._aSubmitter),
    leaders: list(record._aLeadership).map(toFriend).filter((one) => one !== null),
    links: list(record._aSocialLinks).map(link).filter(Boolean),
    skills: texts(record._aSkills),
    games: list(record._aGameFocus).flatMap((one) => (nameFrom(one?._sName) ? [{ name: nameFrom(one._sName), icon: picture(one._sIconUrl) }] : [])),
    positions: toPositions(record._aOpenPositions),
    picks: toEntries(record._aFeaturedSubs),
  };
}

/** Whether this visitor is a leader, which an owner always is. */
export const leads = (guild: GuildPage, me: number | null | undefined): boolean => guild.owner || (!!me && guild.leaders.some(({ id }) => id === me));

export const loadGuild = async (model: GuildModel, id: number, signal?: AbortSignal): Promise<GuildPage> => toGuildPage(await apiGet(`${model}/${id}/ProfilePage`, { signal }), model);

const answerList = async (path: string, signal?: AbortSignal): Promise<any[]> => {
  const answer = await apiGet<unknown>(path, { signal });
  if (!Array.isArray(answer)) throw new ApiError('shape');
  return answer;
};

export const loadRules = async (model: GuildModel, id: number, signal?: AbortSignal): Promise<string[]> =>
  (await answerList(`${model}/${id}/Rules`, signal)).filter((rule) => typeof rule === 'string' && rule.trim());

export interface SectionRank {
  name: string;
  rank: number;
}
/** The place in each section by the number of submissions, the best first. */
export async function loadSectionRanks(id: number, signal?: AbortSignal): Promise<SectionRank[]> {
  const answer = await apiGet<any>(`Studio/${id}/Rank`, { signal });
  return list(answer?._aAllRanks)
    .map((one) => ({ name: text(one?._sSectionTitle), rank: count(one?._aRanks?.count_rank) }))
    .filter(({ name, rank }) => name && rank)
    .sort((a, b) => a.rank - b.rank);
}

/** The latest first. */
export const loadAwards = async (id: number, signal?: AbortSignal): Promise<LogLine[]> =>
  (await answerList(`Studio/${id}/Awards`, signal))
    .map((one, i) => ({ key: i, text: text(one?._sAwardTitle), amount: 0, at: count(one?._tsDateAwarded) }))
    .filter((one) => one.text)
    .sort((a, b) => b.at - a.at);
