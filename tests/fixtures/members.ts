// Made-up members, in the shape of GameBanana's `ProfilePage`.
import { record } from './lists.ts';
import { maker, ME } from './posts.ts';

const SITE = 'http://localhost:47200';
const NOW = Math.floor(Date.now() / 1000);
const DAY = 86_400;

/** The least GameBanana gives of a member. */
export const bareMember = (id: number, more: object = {}): any => ({
  ...maker(id),
  _tsJoinDate: NOW - 400 * DAY,
  _bIsOnline: false,
  _bIsBanned: false,
  _nPoints: 0,
  _aProfileModules: [],
  ...more,
});

const picture = (name: string) => `${SITE}/pictures/${name}.png`;
export const guild = (id: number, more: object = {}): any => ({ _idRow: id, _sName: `Studio ${id}`, _sProfileUrl: `${SITE}/studios/${id}`, _sBannerUrl: picture(`banner-${id}`), _sFlagUrl: picture(`flag-${id}`), ...more });
const fact = (title: string, value: string, more: object = {}) => ({ _sTitle: title, _sValue: value, _sInputType: 'text', ...more });

/** A member with everything a profile can have. */
export const fullMember = (id: number, more: object = {}): any =>
  bareMember(id, {
    _sName: 'Maker &amp; Co',
    _sUserTitle: 'Makes things',
    _sHonoraryTitle: 'Uberstylist',
    _sHovatarUrl: picture('hover'),
    _bHasRipe: true,
    _sOnlineTitle: 'Awake',
    _sOfflineTitle: 'Asleep',
    _aOnlineStatus: { _bIsOnline: false, _sLocation: `<a href="${SITE}">Home</a> > <a href="${SITE}/games">Games</a> > <a href="${SITE}/games/3">Celeste</a>`, _tsLastSeenTime: NOW - 3 * DAY, _tsSessionCreationTime: 0 },
    _nPoints: 1500,
    _nPointsRank: 42,
    _nSubscriberCount: 340,
    _nBuddyCount: 12,
    _bAccessorIsSubscribed: false,
    _bAccessorIsBuddy: false,
    _bBuddyRequestExistsWithAccessor: false,
    _bAccessorIsSubmitter: false,
    _aAffiliatedStudio: guild(7),
    _aSubjectShaper: { _sFont: 'Verdana', _sTextColor: '#33ccff', _sTextHoverColor: '#57d5ff', _sBorderStyle: 'Drop Shadow', _sBorderColor: '#006ac7' },
    _aProfileModules: [
      ...['Identity', 'CoreStats', 'Gsa', 'StaffProfile', 'SubFeed', 'PostsList', 'Bio', 'ContactInfo', 'Communities', 'DonationMethods', 'Responsibilities', 'Medals', 'Buddies', 'Subscribers'],
      ...['StudioMembership', 'Points', 'Unlocks', 'Awards', 'PointsLog', 'Portfolio', 'FeaturedSubs'],
    ],
    _aCoreStats: { _nCurrentSubmissions: 40, _nCurrentSubscribers: 340, _nThanksReceived: 60, _nPoints: 1500, _nSubmissionsFeatured: 5, _nMedalsCount: 3 },
    _sGsa: '<b>Hello</b> there',
    _sStaffBio: '<p>I help</p>',
    _aBio: [fact('Favorite Game', 'Celeste &amp; more', { _sCustomTitle: 'Favorite Games' })],
    _aContactInfo: [fact('Website', 'https://maker.example/')],
    _aCommunities: [fact('Discord Server', 'https://discord.example/abc', { _sCustomTitle: 'Our server', _sFormattedValue: '<a target="_blank" href="https://discord.example/abc">Join</a>' })],
    _aDonationMethods: [fact('Patreon Profile', 'https://patreon.example/maker', { _sFormattedValue: '<a href="https://patreon.example/maker">Patreon Profile</a>' })],
    _aResponsibilities: { _aModgroups: ['Question Mod'], _aStudioLeaderships: [guild(7)], _aClubLeaderships: [], _aForumHelpers: ['Helper'] },
    _aMedals: ['1:One month a member:normal', '2:Two months a member:rare', '3:Three months a member:legendary'].map((medal) => {
      const [n, name, grade] = medal.split(':');
      return { _sImage: picture(`medals/m_age_${n}`), _sName: name, _sGrade: grade, _sGradeTitle: grade, _tsDateAdded: NOW - Number(n) * 30 * DAY };
    }),
    _aBuddies: [3, 4].map((n) => ({ _aBuddy: maker(n, { _bIsOnline: n === 3 }), _tsDateAdded: NOW - n * DAY })),
    _aSubscribers: [5, 6].map((n) => ({ _aSubscriber: maker(n), _tsDateSubscribed: NOW - n * DAY })),
    _aStudioMembership: [guild(7)],
    _bHasPointsLeader: true,
    _aPointsLeader: { _sName: 'Maker 9', _sProfileUrl: `${SITE}/members/9`, _sUpicUrl: '', _sPointsAhead: 100 },
    _bRankHasClimbed: false,
    _nPointsRankMovement: 3,
    _aUnlocks: { upic: { _sTitle: 'Upic', _sDescription: 'A <b>picture</b> as your name' } },
    _aAwards: [{ _idRow: 1, _sAwardTitle: 'Best helper', _tsDateAdded: 50 }],
    _aPointsLog: [{ _idRow: 1, _sReason: 'Posted a mod', _sType: 'deposit', _nAmount: 10, _tsDateAdded: 60 }, { _idRow: 2, _sReason: 'Donated', _sType: 'withdrawal', _nAmount: 5, _tsDateAdded: 61 }],
    _aPortfolio: [record('Mod', 1)],
    _aFeaturedSubs: [record('Mod', 2)],
    ...more,
  });

/** The member with everything. */
export const FULL_MEMBER = 20;

/** The menu on GameBanana's own page of a member, which is the only place with the numbers per section. */
export function memberMenu(id: number): string {
  const counts = [['sublog', 'Sublog'], ['mods', 'Mods', 30], ['sounds', 'Sounds', 8], ['questions', 'Questions', 2], ['updates', 'Updates', 90], ['posts', 'Posts', 1200], ['bitpit', 'Bitpit Files', 4], ['collections', 'Collections', 3], ['support', 'Support Tickets', 1]];
  const shown = id === FULL_MEMBER ? counts : counts.slice(0, 1);
  return shown.map(([slug, name, count]) => `<a href="/members/submissions/${slug}/${id}"><span>${name}</span> ${count ? `<itemCount>${count}</itemCount>` : ''}</a>`).join('');
}

/** The usual answers about members. */
export function answerMember(path: string, _query: URLSearchParams, method: string): unknown {
  const [, id, part] = /^Member\/(\d+)\/(.+)$/.exec(path) ?? [];
  if (!id || method !== 'GET') return undefined;
  if (part === 'ProfilePage') {
    if (Number(id) === 404) return undefined;
    if (Number(id) === FULL_MEMBER) return fullMember(FULL_MEMBER, { _sName: 'Maker 20' });
    if (Number(id) === ME) return fullMember(ME, { _sName: 'Sam', _bAccessorIsSubmitter: true });
    return bareMember(Number(id));
  }
  if (part === 'Submissions/Sublog' && Number(id) === FULL_MEMBER) return { _aMetadata: { _nRecordCount: 40, _bIsComplete: true }, _aRecords: [] };
  return undefined;
}
