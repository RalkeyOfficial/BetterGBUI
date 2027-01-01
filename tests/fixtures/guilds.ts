// Made-up studios and clubs, in the shape of GameBanana's `ProfilePage`.
import { record } from './lists.ts';
import { maker, ME } from './posts.ts';

const SITE = 'http://localhost:47200';
const NOW = Math.floor(Date.now() / 1000);
const DAY = 86_400;
const picture = (name: string) => `${SITE}/pictures/${name}.png`;
const slug = (model: string) => `${model.toLowerCase()}s`;

export type Model = 'Studio' | 'Club';
/** The studio and the club with everything. There is a member with this number too. */
export const FULL_GUILD = 20;
/** Who owns every studio and club, who leads along, and who else is in it. */
export const OWNER = 2;
export const LEADER = 3;

/** The least GameBanana gives of a studio or club. */
export const bareGuild = (model: Model, id: number, more: object = {}): any => ({
  _idRow: id,
  _nStatus: '0',
  _bIsTrashed: false,
  _bAccessorIsSubmitter: false,
  _sName: `${model} ${id}`,
  _sProfileUrl: `${SITE}/${slug(model)}/${id}`,
  _tsDateAdded: NOW - 900 * DAY,
  _tsLastActivityDate: NOW - 2 * DAY,
  _sInitialVisibility: 'show',
  _nMemberCount: 1,
  _aSubmitter: maker(OWNER),
  _sMotto: '',
  _sText: '',
  _sJoinMode: 'basic_approval',
  _bAccessorIsInGuild: false,
  _bAccessorHasPendingJoinRequest: false,
  _aLeadership: [maker(OWNER)],
  _aSocialLinks: [],
  _sProfileTemplate: '',
  _aProfileModules: [],
  ...(model === 'Studio' && { _nRank: 0, _nSubscriberCount: 0, _aOpenPositions: [] }),
  ...more,
});

export const game = { _idRow: '3', _sName: 'Celeste', _sProfileUrl: `${SITE}/games/3`, _sIconUrl: picture('icon-3') };
export const position = (skill: string, more: object = {}): any => ({ _idSkillRow: '4', _sSkill: skill, _idGameRow: '3', _aGame: game, _sNotes: `<p>We need <b>${skill}</b></p>`, ...more });

export const fullGuild = (model: Model, id: number, more: object = {}): any =>
  bareGuild(model, id, {
    _sMotto: 'Mods &amp; more',
    _sText: '<p>We make <b>mods</b>.</p>',
    _sBannerUrl: picture(`banner-${model}`),
    _sFlagUrl: picture(`flag-${model}`),
    _nMemberCount: 40,
    _aLeadership: [maker(OWNER, { _bIsOnline: true }), maker(LEADER)],
    _aSocialLinks: ['https://www.social.example/us/', 'javascript:alert(1)'],
    _aProfileModules: ['Identity', 'Blurb', 'Stats', 'Leadership', 'MembersList', 'SocialLinks', 'PostsList'],
    _sProfileTemplate: '<row><column class="sm-9"><?= $d["_aModules"]["Blurb"] ?><module><h2>Our news</h2><div class="Content">A long text of our own. '.concat('More of it. '.repeat(40), '</div></module></column></row>'),
    ...(model === 'Studio' && {
      _nRank: 5,
      _nSubscriberCount: 1204,
      _aProfileModules: ['Blurb', 'Subscribe', 'Leadership', 'Stats', 'SocialLinks', 'FeaturedSubs', 'MembersList', 'WipReleases', 'Rank', 'Development', 'PostsList'],
      _aSkills: ['Modelling', 'Textures'],
      _aGameFocus: [game],
      _aOpenPositions: [position('Modelling'), position('Music', { _aGame: undefined })],
      _aFeaturedSubs: [record('Mod', 1), record('Sound', 2)],
    }),
    ...more,
  });

const members = (total: number) =>
  Array.from({ length: total }, (_, i) => ({
    _sRank: i < 2 ? 'leader' : 'member',
    ...(i === 2 && { _sRole: 'Good w/ sounds' }),
    _tsJoinDate: NOW - (900 - i) * DAY,
    _aMember: maker(i + 2),
    ...(i === 0 && { _bIsOwner: true }),
  }));

const paged = (records: unknown[], query: URLSearchParams, size: number) => {
  const page = Number(query.get('_nPage') ?? 1);
  return { _aMetadata: { _nRecordCount: records.length, _nPerpage: size, _bIsComplete: page * size >= records.length }, _aRecords: records.slice((page - 1) * size, page * size) };
};

const studio = (id: number) => ({ _sName: `Studio ${id}`, _sProfileUrl: `${SITE}/studios/${id}`, _sBannerUrl: picture(`banner-${id}`) });
const COLUMNS = ['Count', 'ViewCount', 'DownloadCount', 'PostCount', 'LikeCount'];
const ranked = (id: number) => ({
  _aStudio: studio(id),
  ...Object.fromEntries(['', 'Recent', 'Average'].flatMap((period, p) => COLUMNS.filter((c) => p < 2 || c !== 'Count').flatMap((column, c) => [[`_n${period}${column}`, 1000 * (c + 1) - id], [`_n${period}${column}Rank`, id + c]]))),
  _nCountRank: String(id),
  _aRankMovements: { _nRecentCountRank: id === 1 ? 2 : id === 2 ? -1 : 0, _nRecentViewCountRank: 4 },
});

/** The usual answers about studios and clubs. */
export function answerGuild(path: string, query: URLSearchParams, method: string): unknown {
  if (method !== 'GET') return undefined;
  if (path === 'Studio/AllRanks/ListFilterConfig')
    return { _aSorts: [{ _sAlias: 'Count', _sTitle: 'Count' }], _aFilters: [{ _sType: 'select', _sTitle: 'Section', _sAlias: 'Section', _aOptions: [['any', 'Any'], ['all', 'Combined'], ['Mod', 'Mods'], ['Wip', 'WiPs']].map(([_sAlias, _sTitle]) => ({ _sAlias, _sTitle })) }] };
  if (path === 'Studio/AllRanks') return paged(Array.from({ length: 40 }, (_, i) => ranked(i + 1)), query, 20);
  if (path === 'Studio/AllAwards')
    return paged(Array.from({ length: 30 }, (_, i) => ({ _tsDateAwarded: Date.UTC(2026, 10 - Math.floor(i / 4), 1, 12) / 1000, _sAwardTitle: ['Modder', 'Tutor', 'Sounder', 'Spriter'][i % 4] + ' of the Month', _aRecipient: studio((i % 7) + 1) })), query, 20);
  if (path === 'Studio/AllOpenPositions')
    return paged(Array.from({ length: 30 }, (_, i) => ({ _aStudio: studio(i + 1), _aOpenPositions: i ? [position('Modelling')] : { 0: position('Modelling'), 2: position('Music') } })), query, 20);
  const [, model, number, part] = /^(Studio|Club)\/(\d+)\/(.+)$/.exec(path) ?? [];
  const id = Number(number);
  if (!id || id === 404) return undefined;
  const full = id === FULL_GUILD;
  const kind = model as Model;
  if (part === 'ProfilePage') return (full ? fullGuild : bareGuild)(kind, id, full ? { _sName: `${model} 20` } : {});
  if (part === 'Members') return paged(members(full ? 40 : 1), query, 15);
  if (part === 'Rules') return full ? ['Be <b>kind</b>', 'No stolen mods'] : [];
  if (part === 'Config') return { _aAccess: { Post_Add: true } };
  if (model !== 'Studio') return undefined;
  if (part === 'SubFeed') return paged(full ? Array.from({ length: 40 }, (_, i) => record(['Mod', 'Sound'][i % 2]!, i + 1)) : [], query, 25);
  if (part === 'Awards') return full ? [{ _tsDateAwarded: 1680400802, _sAwardTitle: 'Tutor of the Month' }, { _tsDateAwarded: 1685671201, _sAwardTitle: 'Modder of the Month' }] : [];
  if (part === 'Rank') return full ? { _bIsRanked: true, _sGlobalRank: '5', _aAllRanks: { Mod: { _sSectionTitle: 'Mods', _aRanks: { count_rank: 15 } }, Sound: { _sSectionTitle: 'Sounds', _aRanks: { count_rank: 8 } }, Tool: { _sSectionTitle: 'Tools', _aRanks: { count_rank: 0 } } } } : { _bIsRanked: false };
  return undefined;
}

/** What the visitor is, as `ProfilePage` says it. */
export const asMember = { _bAccessorIsInGuild: true };
export const asLeader = { _bAccessorIsInGuild: true, _aLeadership: [maker(OWNER), maker(ME)] };
export const asOwner = { _bAccessorIsInGuild: true, _bAccessorIsSubmitter: true, _aSubmitter: maker(ME), _aLeadership: [maker(ME)] };

/** The menu on GameBanana's own page of a studio, which is the only place with the numbers per section. */
export const guildMenu = (slug: string, id: number): string =>
  slug === 'studios' && id === FULL_GUILD
    ? [['mods', 'Mods', 30], ['sounds', 'Sounds', 8], ['wips', 'WiPs', 2]].map(([section, name, count]) => `<a href="/studios/submissions/${section}/${id}"><span>${name}</span> <itemCount>${count}</itemCount></a>`).join('')
    : '';
