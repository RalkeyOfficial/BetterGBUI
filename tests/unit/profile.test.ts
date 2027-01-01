import { afterEach, expect, test, vi } from 'vitest';
import { loadMayComment, loadNumbers, loadOwnPage, toProfile } from '../../src/api/profile';
import { buddies, guilds, latest, loadMedals, loadProgress, loadRequestCounts, memberList, requests, sublog, subscribers, subscriptions } from '../../src/api/profileLists';
import { record } from '../fixtures/lists';
import { bareMember, fullMember } from '../fixtures/members';
import { maker } from '../fixtures/posts';
import { json, stubFetch } from './fetch';

afterEach(() => vi.unstubAllGlobals());

const answer = (records: unknown[], total = records.length) => json({ _aMetadata: { _nRecordCount: total, _bIsComplete: total === records.length }, _aRecords: records });
const asked = (fetch: ReturnType<typeof stubFetch>, at = 0) => new URL(String(fetch.mock.calls[at]![0])).searchParams;

test('a member who filled in everything', () => {
  const profile = toProfile(fullMember(2));
  expect(profile).toMatchObject({
    ...{ id: 2, name: 'Maker & Co', title: 'Makes things', honorary: 'Uberstylist', ripe: true, own: false, banned: null },
    ...{ joined: expect.any(Number), points: 1500, rank: 42, subscribers: 340, buddies: 12, subscription: null, buddy: false, asked: false },
    studio: { id: 7, model: 'Studio', name: 'Studio 7', url: expect.stringMatching(/\/studios\/7$/), banner: expect.stringMatching(/banner-7/) },
    numbers: { submissions: 40, subscribers: 340, points: 1500, medals: 3, featured: 5, thanked: 60 },
    online: { now: false, said: 'Asleep', place: 'Games > Celeste', seen: expect.any(Number) },
    announcement: '<b>Hello</b> there',
    staffBio: '<p>I help</p>',
    look: { font: 'Verdana' },
    leader: { who: { id: 9, name: 'Maker 9' }, ahead: 100 },
    moved: -3,
  });
  expect(profile.facts.Bio).toEqual([{ name: 'Favorite Games', value: 'Celeste & more', url: '' }]);
  expect(profile.facts.ContactInfo).toEqual([{ name: 'Website', value: 'https://maker.example/', url: 'https://maker.example/' }]);
  expect(profile.facts.Communities).toEqual([{ name: 'Our server', value: 'Join', url: 'https://discord.example/abc' }]);
  expect(profile.medals[0]).toEqual({ key: 'm_age_1', name: 'One month a member', grade: 'normal', picture: expect.stringMatching(/m_age_1\.png$/), at: expect.any(Number) });
  expect(profile.friends[0]).toMatchObject({ id: 3, name: 'Maker 3', online: true });
  expect(profile.duties).toEqual([
    { title: 'Site staff', items: [{ name: 'Question Mod', url: '', picture: '' }] },
    { title: 'Studio leader', items: [{ name: 'Studio 7', url: expect.stringMatching(/studios\/7$/), picture: expect.stringMatching(/flag-7/) }] },
    { title: 'Forum helpers', items: [{ name: 'Helper', url: '', picture: '' }] },
  ]);
  expect(profile.studios).toMatchObject([{ id: 7, name: 'Studio 7' }]);
  expect(profile.unlocks).toEqual([{ name: 'Upic', about: 'A picture as your name' }]);
  expect(profile.awards).toEqual([{ key: 1, text: 'Best helper', amount: 0, at: 50 }]);
  expect(profile.pointsLog).toEqual([{ key: 1, text: 'Posted a mod', amount: 10, at: 60 }, { key: 2, text: 'Donated', amount: -5, at: 61 }]);
  expect(profile.portfolio.map((e) => e.key)).toEqual(['Mod1']);
  expect(profile.featured.map((e) => e.key)).toEqual(['Mod2']);
});

test('a member of whom hardly anything is known', () => {
  const profile = toProfile(bareMember(2));
  expect(profile).toMatchObject({ title: '', honorary: '', ripe: false, studio: null, online: null, banned: null, facts: {}, duties: [], medals: [], announcement: '', leader: null, moved: 0, look: null });
  // What GameBanana does not say is missing, and not 0.
  expect(profile.numbers).toEqual({ points: 0 });
  expect(toProfile({ _idRow: 2, _sName: 'Someone' })).toMatchObject({ id: 2, parts: [], template: '', numbers: {}, joined: 0 });
});

test('a name that is not HTML, and one that is', () => {
  expect(toProfile(bareMember(2, { _sName: '<3 you' })).name).toBe('<3 you');
  expect(toProfile(bareMember(2, { _sName: 'A &amp; B' })).name).toBe('A & B');
  expect(toProfile(bareMember(2, { _sName: 'たろう' })).name).toBe('たろう');
});

test('no answer without a member counts as a profile', () => {
  expect(() => toProfile({})).toThrow();
  expect(() => toProfile(null)).toThrow();
});

test('online', () => {
  const online = (more: object) => toProfile(bareMember(2, more)).online;
  expect(online({ _bIsOnline: true, _sOnlineTitle: 'Busy', _aOnlineStatus: { _bIsOnline: true, _sLocation: '<a href="/">Home</a> > <a href="/x">Mods</a>', _tsSessionCreationTime: 90, _tsLastSeenTime: 95 } })).toEqual({ now: true, said: 'Busy', place: 'Mods', since: 90, seen: 95 });
  expect(online({ _aOnlineStatus: { _bIsOnline: false, _sLocation: '[location redacted]', _tsLastSeenTime: 95, _tsSessionCreationTime: 0 } })).toEqual({ now: false, said: '', place: '', since: 0, seen: 95 });
  expect(online({ _bIsOnline: true })).toEqual({ now: true, said: '', place: '', since: 0, seen: 0 });
  expect(online({ _sOfflineTitle: 'Gone' })).toMatchObject({ now: false, said: 'Gone' });
});

test('banned, with and without the details', () => {
  expect(toProfile(bareMember(2, { _bIsBanned: true, _aBanInfo: { _tsDateBanned: 77, length: '30 days', text: '<p>Theft</p>' } })).banned).toEqual({ at: 77, length: '30 days', notice: '<p>Theft</p>' });
  expect(toProfile(bareMember(2, { _bIsBanned: true })).banned).toEqual({ at: 0, length: '', notice: '' });
});

test('an address that is not one of the web is not a link', () => {
  const { facts } = toProfile(bareMember(2, { _aDonationMethods: [
    { _sTitle: 'Bad', _sValue: 'javascript:alert(1)', _sFormattedValue: '<a href="javascript:alert(1)">Pay</a>' },
    { _sTitle: 'Empty', _sValue: '' },
    'nonsense',
  ] }));
  expect(facts.DonationMethods).toEqual([{ name: 'Bad', value: 'Pay', url: '' }]);
});

test('a part we do not know shows when it is a list of names and values', () => {
  const profile = toProfile(bareMember(2, {
    _aProfileModules: ['FavoriteFoods', 'Oddity', 'Bio'],
    _aFavoriteFoods: [{ _sTitle: 'Fruit', _sValue: 'Banana' }],
    _aOddity: { x: 1 },
  }));
  expect(profile.parts).toEqual(['FavoriteFoods', 'Oddity', 'Bio']);
  expect(profile.facts).toEqual({ FavoriteFoods: [{ name: 'Fruit', value: 'Banana', url: '' }] });
});

const STATS = {
  Submissions: { _aStats: [{ _sTitle: 'Other', _nValue: 1 }, { _sTitle: 'Current Submissions', _nValue: 339 }] },
  Featurings: { _aStats: [{ _sTitle: 'Featured', _nValue: 4 }] },
  Thanks: { _aStats: [{ _sTitle: 'Sent', _nValue: 78 }] },
};

test('numbers the profile lacks come from the statistics', async () => {
  const fetch = stubFetch({ 'Member/2/StatsOverview': json(STATS), 'Member/2/Medals': answer([{}, {}], 2) });
  const profile = toProfile(bareMember(2, { _nPoints: 9, _nSubscriberCount: 3 }));
  // Thanks received is not in this answer, so there is no number for it.
  expect(await loadNumbers(profile)).toEqual({ submissions: 339, subscribers: 3, points: 9, medals: 2, featured: 4 });
  expect(fetch).toHaveBeenCalledTimes(2);
});

test('nothing is asked when the profile has every number', async () => {
  const fetch = stubFetch({});
  expect(await loadNumbers(toProfile(fullMember(2)))).toMatchObject({ submissions: 40, thanked: 60 });
  expect(fetch).not.toHaveBeenCalled();
});

test('statistics that fail leave numbers out', async () => {
  stubFetch({ 'Member/2/Medals': answer([{}], 1) });
  expect(await loadNumbers(toProfile(bareMember(2, { _nSubscriberCount: 3 })))).toEqual({ subscribers: 3, points: 0, medals: 1 });
});

test('who may comment', async () => {
  stubFetch({ 'Member/2/Config': json({ _aAccess: { Post_Add: true } }), 'Member/3/Config': json({ _aAccess: { Post_Add: false } }) });
  expect(await loadMayComment('Member', 2)).toBe(true);
  expect(await loadMayComment('Member', 3)).toBe(false);
});

test("the numbers per section and GameBanana's own styles come from its page", async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(`<head>
    <link rel="stylesheet" href="https://webfiles.gamebanana.com/css/Generic.css?1"><link rel="stylesheet" href="https://elsewhere.example/a.css">
    </head><nav><a href="/members/submissions/sublog/2">All</a>
    <a href="/members/submissions/mods/2"><span>Mods</span> <itemCount>1,108</itemCount></a>
    <a href="/members/submissions/bitpit/2"><span>Bitpit Files</span> <itemCount>8</itemCount></a>
    <a href="/members/submissions/updates/2"><span>Updates</span></a>
    <a href="/members/submissions/mods/3"><span>Mods</span> <itemCount>5</itemCount></a></nav>`)));
  expect(await loadOwnPage('members', 2)).toEqual({
    css: ['https://webfiles.gamebanana.com/css/Generic.css?1'],
    counts: [{ model: 'Mod', name: 'Mods', count: 1108 }, { model: 'bitpit', name: 'Bitpit Files', count: 8 }],
  });
});

test('all submissions, in an order and by name', async () => {
  const fetch = stubFetch({ 'Member/2/Submissions/Sublog': answer([record('Mod', 1, { _bIsTrashed: true }), record('Sound', 2, { _bIsWithheld: true }), record('Mod', 3)]) });
  const page = await sublog(2, { sort: 'name', down: false, name: ' green ' })(2);
  expect(page.items.map((e) => [e.key, e.state])).toEqual([['Mod1', 'Trashed'], ['Sound2', 'Withheld'], ['Mod3', '']]);
  expect(Object.fromEntries(asked(fetch))).toEqual({ _nPage: '2', _sSort: 'name', _sDirection: 'ASC', _sName: 'green', _sNameOperator: 'contains' });
  await sublog(2, { sort: 'date', down: true, name: '' })(1);
  expect(Object.fromEntries(asked(fetch, 1))).toEqual({ _nPage: '1', _sSort: 'date', _sDirection: 'DESC' });
});

test('the latest posts', async () => {
  const fetch = stubFetch({ 'Member/2/SubFeed': answer([record('Mod', 1)], 40) });
  expect(await latest(2)(1)).toMatchObject({ total: 40, items: [{ key: 'Mod1' }] });
  expect(asked(fetch).get('_nPerpage')).toBe('8');
});

test('people keep the number GameBanana wants back', async () => {
  stubFetch({
    'Member/2/Buddies': answer([{ _aBuddy: maker(3), _tsDateAdded: 5, _aOnlineStatus: { _bIsOnline: true, _tsLastSeenTime: 9 } }, { _aBuddy: null }]),
    'Member/2/IncomingBuddyRequests': answer([{ _aSender: maker(4), _tsDateAdded: 6 }]),
    'Member/2/OutgoingBuddyRequests': answer([{ _aRecipient: maker(5), _tsDateAdded: 7 }]),
    'Member/2/Subscribers': answer([{ _idRow: 77, _aSubscriber: maker(6), _tsDateAdded: 8 }]),
  });
  expect((await buddies(2)(1)).items).toEqual([{ key: '3', row: 3, who: expect.objectContaining({ id: 3 }), at: 5, online: true, seen: 9 }]);
  expect((await requests(2, 'in')(1)).items).toMatchObject([{ row: 4, who: { id: 4 }, at: 6 }]);
  expect((await requests(2, 'out')(1)).items).toMatchObject([{ row: 5, who: { id: 5 }, at: 7 }]);
  expect((await subscribers(2)(1)).items).toMatchObject([{ key: '77', row: 77, who: { id: 6 }, at: 8 }]);
});

test('subscriptions are entries with the number that ends them', async () => {
  const fetch = stubFetch({ 'Member/2/Subscriptions': answer([{ _idRow: 88, _aSubscription: record('Mod', 1), _tsDateAdded: 3 }, { _idRow: 89, _aSubscription: null }]) });
  expect((await subscriptions(2, 'Content')(1)).items).toMatchObject([{ key: '88', row: 88, entry: { key: 'Mod1' }, at: 3 }]);
  expect(asked(fetch).get('_sModelName')).toBe('Content');
});

test('studios with the rank and role someone has in them', async () => {
  stubFetch({ 'Member/2/Studios': answer([{ ...record('Studio', 7), _nMemberCount: 8, _aGuildMember: { _sRank: 'Leader', _sRole: 'Director' }, _aPreviewContent: { identity: { _sBannerUrl: 'https://images.example/b.png' } } }]) });
  expect((await guilds(2, 'Studio')(1)).items).toMatchObject([{ id: 7, model: 'Studio', role: 'Leader, Director', members: 8, banner: 'https://images.example/b.png' }]);
});

test('the other lists of a member', async () => {
  const fetch = stubFetch({ 'Member/2/LikedSubmissions': answer([record('Mod', 1)]), 'Member/2/ParticipatedContests': answer([{ ...record('Contest', 4), _sModelName: undefined }]) });
  expect((await memberList(2, 'likes')(1)).items).toMatchObject([{ row: 1, entry: { key: 'Mod1' } }]);
  expect((await memberList(2, 'participatedcontests')(1)).items).toMatchObject([{ entry: { model: 'Contest' } }]);
  expect(fetch).toHaveBeenCalledTimes(2);
});

test('medals and how far someone is with the others', async () => {
  stubFetch({
    'Member/2/Medals': answer([{ _idRow: 5, _sName: 'First', _sImage: 'https://images.example/medals/a_1.png', _sGrade: 'rare', _tsDateAdded: 4 }]),
    'Member/2/MedalProgress': json({
      _aFlattenedAllMedals: { 0: { _aMedal: ['b_1.png', 'Second', 'normal'] }, 1: { _aMedal: ['b_2.png', 'Third', 'rare'] }, 2: { _aMedal: ['../../x.png', 'Odd', 'rare'] } },
      _aMedalProgress: { 'b_1.png': 0.25, 'b_2.png': 0.5, 'gone.png': 0.9, '../../x.png': 0.95 },
    }),
  });
  expect(await loadMedals(2)).toEqual([{ key: '5', name: 'First', grade: 'rare', picture: 'https://images.example/medals/a_1.png', at: 4 }]);
  expect(await loadProgress(2)).toEqual([
    { key: 'b_2.png', name: 'Third', grade: 'rare', picture: 'https://images.gamebanana.com/img/ico/medals/b_2.png', part: 0.5 },
    { key: 'b_1.png', name: 'Second', grade: 'normal', picture: 'https://images.gamebanana.com/img/ico/medals/b_1.png', part: 0.25 },
  ]);
});

test('how many buddy requests are open', async () => {
  stubFetch({ 'Member/2/BuddiesSummary': json({ _nTotalBuddyCount: 12, _nIncomingRequestsCount: 2, _nOutgoingRequestsCount: 1 }) });
  expect(await loadRequestCounts(2)).toEqual({ in: 2, out: 1 });
});

test('a mistyped website does not cost the rest of the profile', () => {
  const website = (value: string) => ({ _sTitle: 'Personal website', _sValue: value, _sFormattedValue: `<a href="https://${value}">${value}</a>` });
  const { facts, name } = toProfile(fullMember(2, { _aContactInfo: ['discord: bob', 'a:b', 'my site | other', 'maker.example'].map(website) }));
  expect(name).toBe('Maker & Co');
  expect(facts.ContactInfo!.at(-1)).toMatchObject({ value: 'maker.example', url: 'https://maker.example/' });
  expect(facts.ContactInfo).toHaveLength(4);
});

test('an email address is a link to write to it, but only when GameBanana made it one', () => {
  const { facts } = toProfile(bareMember(2, { _aContactInfo: [
    { _sTitle: 'Email', _sValue: 'maker@maker.example', _sFormattedValue: '<a href="mailto:maker@maker.example">maker@maker.example</a>' },
    { _sTitle: 'Other', _sValue: 'maker@maker.example' },
    { _sTitle: 'Odd', _sValue: 'x', _sFormattedValue: '<a href="mailto:a@b.example?bcc=everyone@b.example&body=hi">x</a>' },
  ] }));
  expect(facts.ContactInfo!.map((fact) => fact.url)).toEqual(['mailto:maker@maker.example', '', 'mailto:a@b.example']);
});
