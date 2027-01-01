import { afterEach, expect, test, vi } from 'vitest';
import { type JoinMode, leads, loadAwards, loadRules, loadSectionRanks, toGuildPage } from '../../src/api/guild';
import { columnsOf, guildFeed, guildMembers, openPositions, studioAwards, studioRanks } from '../../src/api/guildLists';
import { loadOwnPage } from '../../src/api/profile';
import { answerGuild, asLeader, asOwner, bareGuild, fullGuild, game, position } from '../fixtures/guilds';
import { record } from '../fixtures/lists';
import { maker, ME } from '../fixtures/posts';
import { json, stubFetch } from './fetch';

afterEach(() => vi.unstubAllGlobals());

const asked = (fetch: ReturnType<typeof stubFetch>, at = 0) => Object.fromEntries(new URL(String(fetch.mock.calls[at]![0])).searchParams);
const usual = (path: string, query = '') => json(answerGuild(path, new URLSearchParams(query), 'GET'));

test('a studio of which everything is filled in', () => {
  expect(toGuildPage(fullGuild('Studio', 20), 'Studio')).toMatchObject({
    ...{ model: 'Studio', id: 20, name: 'Studio 20', motto: 'Mods & more', about: '<p>We make <b>mods</b>.</p>' },
    ...{ banner: expect.stringMatching(/banner-Studio/), flag: expect.stringMatching(/flag-Studio/), url: expect.stringMatching(/\/studios\/20$/) },
    ...{ members: 40, subscribers: 1204, subscription: null, rank: 5, started: expect.any(Number), active: expect.any(Number) },
    ...{ join: 'ask', joined: false, asked: false, owner: false, colors: {} },
    founder: { id: 2 },
    leaders: [{ id: 2, online: true }, { id: 3, online: false }],
    links: ['https://www.social.example/us/'],
    skills: ['Modelling', 'Textures'],
    games: [{ name: 'Celeste' }],
    positions: [{ skill: 'Modelling', game: { id: 3, name: 'Celeste' }, notes: '<p>We need <b>Modelling</b></p>' }, { skill: 'Music', game: null }],
    picks: [{ key: 'Mod1' }, { key: 'Sound2' }],
  });
});

test.each(['Studio', 'Club'] as const)('a bare %s', (model) => {
  expect(toGuildPage(bareGuild(model, 7), model)).toMatchObject({ motto: '', about: '', banner: '', flag: '', parts: [], links: [], skills: [], games: [], positions: [], picks: [], rank: 0, subscribers: 0, members: 1 });
  expect(toGuildPage({ _idRow: '7', _sName: 'Seven' }, model)).toMatchObject({ id: 7, founder: null, leaders: [], join: 'unknown', members: 0 });
});

test.each<[unknown, JoinMode]>([
  ['auto_accept', 'now'], ['basic_approval', 'ask'], ['pitch_approval', 'reason'], ['close', 'closed'], ['x', 'unknown'], ['constructor', 'unknown'], [undefined, 'unknown'],
])('joining with %s is %s', (_sJoinMode, mode) => {
  expect(toGuildPage(bareGuild('Club', 7, { _sJoinMode }), 'Club').join).toBe(mode);
});

test('numbers that come as text, and a subscription', () => {
  const page = toGuildPage(bareGuild('Studio', 7, { _nRank: '20', _nMemberCount: '3', _bAccessorIsSubscribed: true, _idAccessorSubscriptionRow: '99' }), 'Studio');
  expect(page).toMatchObject({ rank: 20, members: 3, subscription: 99 });
});

test('who leads it', () => {
  const page = (more: object) => toGuildPage(bareGuild('Studio', 7, more), 'Studio');
  expect(leads(page(asOwner), null)).toBe(true);
  expect(leads(page(asLeader), ME)).toBe(true);
  expect(leads(page(asLeader), 9)).toBe(false);
  expect(leads(page(asLeader), null)).toBe(false);
  // Someone who is only named has number 0.
  expect(leads(page({ _aLeadership: [{ _sName: 'Gone' }] }), 0)).toBe(false);
});

test('only addresses of the web and colours that are colours', () => {
  const page = toGuildPage(bareGuild('Club', 7, { _aSocialLinks: ['https://a.example', 'http://b.example', 'javascript:alert(1)', 'c.example', null], _aEzUber: { LinkColor: '#f00', BodyBackground: 'url(//x)' } }), 'Club');
  expect(page.links).toEqual(['https://a.example', 'http://b.example']);
  expect(page.colors).toEqual({ LinkColor: '#f00' });
});

test('open positions as an object, and one without a skill', () => {
  const page = toGuildPage(bareGuild('Studio', 7, { _aOpenPositions: { 1: position('Music'), 4: { _aGame: game }, 5: position('Music') } }), 'Studio');
  expect(page.positions.map((one) => one.skill)).toEqual(['Music', 'Music']);
  expect(new Set(page.positions.map((one) => one.key)).size).toBe(2);
});

test.each([null, {}, { _idRow: 7 }, { _sName: 'Seven' }, { _idRow: 7, _sName: ' ' }, bareGuild('Studio', 7, { _bIsTrashed: true })])('%j is not a page', (answer) => {
  expect(() => toGuildPage(answer, 'Studio')).toThrow(expect.objectContaining({ kind: 'shape' }));
});

test('rules, ranks per section and awards', async () => {
  stubFetch({ 'Club/20/Rules': usual('Club/20/Rules'), 'Club/7/Rules': json({ no: 'list' }), 'Studio/20/Rank': usual('Studio/20/Rank'), 'Studio/7/Rank': json({ _bIsRanked: false }), 'Studio/20/Awards': usual('Studio/20/Awards') });
  expect(await loadRules('Club', 20)).toEqual(['Be <b>kind</b>', 'No stolen mods']);
  await expect(loadRules('Club', 7)).rejects.toMatchObject({ kind: 'shape' });
  expect(await loadSectionRanks(20)).toEqual([{ name: 'Sounds', rank: 8 }, { name: 'Mods', rank: 15 }]);
  expect(await loadSectionRanks(7)).toEqual([]);
  expect((await loadAwards(20)).map((one) => one.text)).toEqual(['Modder of the Month', 'Tutor of the Month']);
});

test('members with their rank and role', async () => {
  const fetch = stubFetch({ 'Studio/20/Members': usual('Studio/20/Members') });
  const { items, total } = await guildMembers('Studio', 20)(1);
  expect(total).toBe(40);
  expect(items.slice(0, 3)).toMatchObject([{ key: '2', who: { id: 2 }, rank: 'Owner', role: '' }, { rank: 'Leader' }, { rank: '', role: 'Good w/ sounds' }]);
  expect(asked(fetch)).toEqual({ _nPage: '1' });
});

test('what a studio posted', async () => {
  stubFetch({ 'Studio/7/SubFeed': json({ _aMetadata: { _nRecordCount: 1, _bIsComplete: true }, _aRecords: [record('Mod', 1)] }) });
  expect(await guildFeed(7)(1)).toMatchObject({ total: 1, done: true, items: [{ key: 'Mod1' }] });
});

test('the ranks of all studios, in the order that is asked for', async () => {
  const fetch = stubFetch({ 'Studio/AllRanks': usual('Studio/AllRanks') });
  const { items } = await studioRanks({ period: 'Recent', by: 'ViewCount', section: '' })(1);
  expect(asked(fetch)).toEqual({ _nPage: '1', _sSort: 'RecentViewCount', '_aFilters[Section]': 'all' });
  expect(items[0]).toMatchObject({ studio: { id: 1, name: 'Studio 1' }, place: 2, moved: 4, columns: [{ column: 'Count', amount: 999, place: 1 }, { column: 'ViewCount', amount: 1999, place: 2 }, {}, {}, {}] });
  const [first] = (await studioRanks({ period: '', by: 'Count', section: 'Mod' })(2)).items;
  expect(asked(fetch, 1)).toEqual({ _nPage: '2', _sSort: 'Count', '_aFilters[Section]': 'Mod' });
  expect(first!.place).toBe(1);
  expect(columnsOf('Average')).toEqual(['ViewCount', 'DownloadCount', 'PostCount', 'LikeCount']);
});

test('awards and open positions of all studios', async () => {
  stubFetch({ 'Studio/AllAwards': usual('Studio/AllAwards'), 'Studio/AllOpenPositions': usual('Studio/AllOpenPositions') });
  expect((await studioAwards(1)).items[0]).toMatchObject({ studio: { id: 1 }, title: 'Modder of the Month', at: expect.any(Number) });
  expect((await openPositions(1)).items[0]).toMatchObject({ studio: { id: 1 }, positions: [{ skill: 'Modelling' }, { skill: 'Music' }] });
});

test("the numbers per section come from GameBanana's page of the studio", async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('<a href="/studios/submissions/mods/7"><spriteIcon></spriteIcon> <span>Mods</span> <itemCount>158</itemCount></a><a href="/members/submissions/mods/7"><span>Mods</span> <itemCount>1</itemCount></a>')));
  expect((await loadOwnPage('studios', 7)).counts).toEqual([{ model: 'Mod', name: 'Mods', count: 158 }]);
});

test('a member that leads is a person with a picture', () => {
  expect(toGuildPage(bareGuild('Club', 7, { _aLeadership: [maker(3), null] }), 'Club').leaders).toMatchObject([{ id: 3, name: 'Maker 3' }]);
});
