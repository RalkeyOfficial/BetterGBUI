import type { GuildModel } from '../mode';
import { count, type Entry, link, nameFrom, picture, text, toEntry } from './entries';
import { type Position, toPositions } from './guild';
import { type ListSource, loadPage } from './lists';
import { type Friend, toFriend } from './profile';

export interface GuildMember {
  key: string;
  who: Friend;
  rank: '' | 'Leader' | 'Owner';
  /** In the words of the leaders. */
  role: string;
  at: number;
}

export const guildMembers =
  (model: GuildModel, id: number): ListSource<GuildMember> =>
  (page, signal) =>
    loadPage(`${model}/${id}/Members`, { _nPage: page }, (record: any) => {
      const who = toFriend(record?._aMember);
      if (!who) return null;
      const rank = record._bIsOwner === true ? 'Owner' : record._sRank === 'leader' ? 'Leader' : '';
      return { key: String(who.id), who, rank, role: text(record._sRole), at: count(record._tsJoinDate) };
    }, signal);

/** Everything a studio posted. GameBanana has one order for it and decides how many fit on a page. */
export const guildFeed =
  (id: number): ListSource<Entry> =>
  (page, signal) =>
    loadPage(`Studio/${id}/SubFeed`, { _nPage: page }, (record) => toEntry(record), signal);

/** A studio in a list that only says its name, banner and address. */
export interface StudioSign {
  id: number;
  name: string;
  url: string;
  banner: string;
}
function toSign(record: any): StudioSign | null {
  const url = link(record?._sProfileUrl);
  const id = Number(/\/(\d+)$/.exec(url)?.[1] ?? 0);
  const name = nameFrom(record?._sName);
  return id && name ? { id, name, url, banner: picture(record._sBannerUrl) } : null;
}

export type RankPeriod = '' | 'Recent' | 'Average';
export const RANK_COLUMNS = { Count: 'Submissions', ViewCount: 'Views', DownloadCount: 'Downloads', PostCount: 'Comments', LikeCount: 'Likes' } as const;
export type RankColumn = keyof typeof RANK_COLUMNS;
/** An average has no number of submissions. */
export const columnsOf = (period: RankPeriod): RankColumn[] => (Object.keys(RANK_COLUMNS) as RankColumn[]).filter((column) => period !== 'Average' || column !== 'Count');

export interface RankOrder {
  period: RankPeriod;
  by: RankColumn;
  /** The model of a section, or nothing for all of them together. */
  section: string;
}
export interface RankRow {
  key: string;
  studio: StudioSign;
  place: number;
  /** How many places it went up since the day before, or down when it is below 0. */
  moved: number;
  columns: { column: RankColumn; amount: number; place: number }[];
}

export const studioRanks =
  ({ period, by, section }: RankOrder): ListSource<RankRow> =>
  (page, signal) =>
    loadPage('Studio/AllRanks', { _nPage: page, _sSort: period + by, '_aFilters[Section]': section || 'all' }, (record: any) => {
      const studio = toSign(record?._aStudio);
      if (!studio) return null;
      const number = (column: RankColumn, of = '') => count(record[`_n${period}${column}${of}`]);
      return {
        key: String(studio.id),
        studio,
        place: number(by, 'Rank'),
        moved: count(record._aRankMovements?.[`_n${period}${by}Rank`]),
        columns: columnsOf(period).map((column) => ({ column, amount: number(column), place: number(column, 'Rank') })),
      };
    }, signal);

export interface StudioAward {
  key: string;
  studio: StudioSign;
  title: string;
  at: number;
}
export const studioAwards: ListSource<StudioAward> = (page, signal) =>
  loadPage('Studio/AllAwards', { _nPage: page }, (record: any) => {
    const studio = toSign(record?._aRecipient);
    const title = text(record?._sAwardTitle);
    const at = count(record?._tsDateAwarded);
    return studio && title ? { key: `${studio.id} ${title} ${at}`, studio, title, at } : null;
  }, signal);

export interface StudioOpening {
  key: string;
  studio: StudioSign;
  positions: Position[];
}
export const openPositions: ListSource<StudioOpening> = (page, signal) =>
  loadPage('Studio/AllOpenPositions', { _nPage: page }, (record: any) => {
    const studio = toSign(record?._aStudio);
    const positions = toPositions(record?._aOpenPositions);
    return studio && positions.length ? { key: String(studio.id), studio, positions } : null;
  }, signal);
