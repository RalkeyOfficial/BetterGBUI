import { afterEach, expect, test, vi } from 'vitest';
import { featuredList, gameFeed, homeFeed, hasFilters, readQuery, replyList, searchList, sectionList } from '../../src/api/lists';
import { json, stubFetch } from './fetch';

afterEach(() => vi.unstubAllGlobals());

const record = (id: number) => ({ _idRow: id, _sModelName: 'Mod', _sName: `Mod ${id}`, _sProfileUrl: `https://gamebanana.com/mods/${id}`, _sInitialVisibility: 'show' });
const page = (ids: number[], more: object = {}) => ({ _aRecords: ids.map(record), _aMetadata: { _nRecordCount: 40, _nPerpage: 15, _bIsComplete: false, ...more } });
const asked = (fetch: ReturnType<typeof stubFetch>) => {
  const url = new URL(fetch.mock.calls.at(-1)![0]);
  return [url.pathname.replace('/apiv13/', ''), Object.fromEntries(url.searchParams)] as const;
};
const query = (address: string) => readQuery(new URL(address, 'https://gamebanana.com'));

test('the address holds the order and the filters', () => {
  const q = query('/mods?_sSort=Generic_MostLiked&_aFilters[Generic_Name]=contains,a%26b,%25&_aFilters[Generic_WasFeatured]=true&x=1');
  expect(q).toEqual({ sort: 'Generic_MostLiked', filters: { Generic_Name: 'contains,a&b,%', Generic_WasFeatured: 'true' } });
  expect(hasFilters(q)).toBe(true);
  expect(hasFilters(query('/mods?_sSort=x'))).toBe(false);
});

test('a section list', async () => {
  const fetch = stubFetch({ 'Mod/Index': json(page([1, 2])) });
  const list = sectionList('Mod', query('/mods?_sSort=Generic_Oldest&_aFilters[Generic_Name]=contains,a%26b'), { Generic_Game: 7 });
  const result = await list(2);
  expect(asked(fetch)).toEqual(['Mod/Index', {
    _nPerpage: '15', _nPage: '2', _sSort: 'Generic_Oldest', '_aFilters[Generic_Name]': 'contains,a&b', '_aFilters[Generic_Game]': '7',
  }]);
  expect(result.items.map((e) => e.id)).toEqual([1, 2]);
  expect(result).toMatchObject({ total: 40, done: false });
});

test('the end of a list', async () => {
  stubFetch({ 'Mod/Index': json(page([1], { _bIsComplete: true })), 'Wip/Index': json({ _aRecords: [], _aMetadata: {} }) });
  expect((await sectionList('Mod', query('/mods'))(1)).done).toBe(true);
  expect(await sectionList('Wip', query('/wips'))(1)).toEqual({ items: [], total: 0, done: true });
});

test('an answer without records is a failure, not an empty list', async () => {
  stubFetch({ 'Mod/Index': json({ hello: 1 }) });
  await expect(sectionList('Mod', query('/mods'))(1)).rejects.toThrow();
});

test("the game's own order", async () => {
  const fetch = stubFetch({ 'Game/7/Subfeed': json(page([1])) });
  await gameFeed(7, 'default', 'Mod')(1);
  expect(asked(fetch)).toEqual(['Game/7/Subfeed', { _sSort: 'default', _nPage: '1', _csvModelInclusions: 'Mod' }]);
  await gameFeed(7, 'new')(1);
  expect(asked(fetch)[1]).toEqual({ _sSort: 'new', _nPage: '1' });
});

test('the feed of the homepage', async () => {
  const fetch = stubFetch({ 'Util/Homepage/Submissions': json(page([1])) });
  await homeFeed('new', { followed: true, hidden: [3, 4] })(1);
  expect(asked(fetch)[1]).toEqual({
    _nPage: '1', _nPerpage: '15', _sSort: 'new', _bFilterBySubscribedGames: 'true', _csvGameRowIdExclusions: '3,4',
  });
});

test('featured and replies', async () => {
  const reply = { _aSubmission: record(1), _aPost: { _idRow: 9, _sText: '<p>Hi <b>you</b></p>', _aPoster: { _idRow: 5, _sName: 'Fan', _sProfileUrl: 'https://gamebanana.com/members/5' } } };
  const fetch = stubFetch({ 'Util/List/Featured': json(page([1])), 'Util/Generic/Discussions': json({ _aRecords: [reply, reply], _aMetadata: { _nRecordCount: 1 } }) });
  await featuredList({ game: 7 })(3);
  expect(asked(fetch)[1]).toEqual({ _nPage: '3', _idGameRow: '7' });
  await featuredList({ model: 'Mod' })(1);
  expect(asked(fetch)[1]).toEqual({ _nPage: '1', _sModelName: 'Mod' });
  const liked = stubFetch({ 'Sound/Index': json(page([1])) });
  await featuredList({ model: 'Sound', liked: true })(2);
  expect(asked(liked)).toEqual(['Sound/Index', { _nPerpage: '15', _nPage: '2', _sSort: 'Generic_MostLiked', '_aFilters[Generic_WasFeatured]': 'true' }]);
  vi.stubGlobal('fetch', fetch);
  const replies = await replyList({ model: 'Mod', game: 7 })(1);
  expect(asked(fetch)[1]).toEqual({ _nPage: '1', _nPerpage: '10', _sModelName: 'Mod', _idGameRow: '7' });
  expect(replies.items).toMatchObject([{ key: 9, who: 'Fan', said: 'Hi you', html: '<p>Hi <b>you</b></p>', by: { id: 5, name: 'Fan' } }]);
});

test('search', async () => {
  const answer = page([1]);
  Object.assign(answer._aMetadata, { _aSectionMatchCounts: [{ _sModelName: 'Mod', _sPluralTitle: 'Mods', _nMatchCount: 4 }, { _sModelName: 'Wip', _sPluralTitle: 'WiPs', _nMatchCount: 0 }] });
  const fetch = stubFetch({ 'Util/Search/Results': json(answer) });
  const result = await searchList({ term: 'a & b', model: 'Mod', game: 7, order: 'date', fields: ['name', 'owner'] })(1);
  expect(asked(fetch)[1]).toEqual({ _sSearchString: 'a & b', _sOrder: 'date', _csvFields: 'name,owner', _nPage: '1', _sModelName: 'Mod', _idGameRow: '7' });
  expect(result.sections).toEqual([{ model: 'Mod', name: 'Mods', count: 4 }]);
});

test.each([
  ['contains,Sonic, but blue', 'contains,Sonic_ but blue'],
  ['ends_with,a,b,c', 'ends_with,a_b_c'],
  // An exact match takes no wildcard, so this is as close as it gets.
  ['equals,Sonic, but blue', 'starts_with,Sonic_ but blue'],
  ['equals,Sonic', 'equals,Sonic'],
])('GameBanana ends a name at a comma: %s', async (typed, sent) => {
  const fetch = stubFetch({ 'Mod/Index': json(page([])) });
  await sectionList('Mod', { sort: '', filters: { Generic_Name: typed } })(1);
  expect(asked(fetch)[1]['_aFilters[Generic_Name]']).toBe(sent);
});
