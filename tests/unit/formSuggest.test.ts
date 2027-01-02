import { afterEach, expect, test, vi } from 'vitest';
import { earlierNeeds, findMembers, findNeeds, tagsFor } from '../../src/form/suggest';
import { after, madeOld } from '../../src/queries/changes';
import { queryClient } from '../../src/queries/client';
import { json, stubFetch } from './fetch';

afterEach(() => {
  queryClient.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const { signal } = new AbortController();
/** As GameBanana's own responders answer. */
const page = (value: unknown, status = 200) => () => new Response(typeof value === 'string' ? value : JSON.stringify(value), { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
const answer = (records: unknown[]) => new Response(JSON.stringify({ _aMetadata: { _nRecordCount: records.length, _bIsComplete: true }, _aRecords: records }));
const addresses = (fetch: ReturnType<typeof stubFetch>) => fetch.mock.calls.map(([url]) => new URL(url));
const game = { _idRow: 7, _sName: 'Some Game', _sProfileUrl: 'https://gamebanana.com/games/7' };
const post = (model: string, id: number, name: string, more = {}) => ({ _idRow: id, _sModelName: model, _sSingularTitle: model, _sName: name, _sProfileUrl: `https://gamebanana.com/${model.toLowerCase()}s/${id}`, _aGame: game, ...more });

/** Search with an answer for each section. */
function stubSearch(answers: Record<string, () => Response>) {
  const fetch = vi.fn(async (url: string, _init?: RequestInit) => answers[new URL(url).searchParams.get('_sModelName')!]!());
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
const broken = () => new Response('', { status: 503 });

test('requirements from the tools and mods of GameBanana, searched by name', async () => {
  const fetch = stubSearch({
    Tool: () => answer([post('Tool', 5, 'Loader &amp; more'), post('Tool', 6, 'Loader', { _aGame: undefined }), {}]),
    Mod: () => answer([post('Mod', 7, 'Loader <3 icons')]),
  });
  expect(await findNeeds(' load ', signal)).toEqual([
    { name: 'Loader & more', url: 'https://gamebanana.com/tools/5', about: 'Tool for Some Game' },
    { name: 'Loader', url: 'https://gamebanana.com/tools/6', about: 'Tool on GameBanana' },
    { name: 'Loader <3 icons', url: 'https://gamebanana.com/mods/7', about: 'Mod for Some Game' },
  ]);
  const asked = fetch.mock.calls.map(([url]) => new URL(url));
  expect(asked.map((one) => [one.pathname, one.searchParams.get('_sSearchString'), one.searchParams.get('_csvFields')])).toEqual(Array(2).fill(['/apiv13/Util/Search/Results', 'load', 'name']));
});

test('many tools leave room for mods', async () => {
  const many = (model: string) => () => answer(Array.from({ length: 15 }, (_, i) => post(model, i + 1, `${model} ${i + 1}`)));
  stubSearch({ Tool: many('Tool'), Mod: many('Mod') });
  expect((await findNeeds('load', signal)).map((one) => one.name)).toEqual(['Tool 1', 'Tool 2', 'Tool 3', 'Tool 4', 'Tool 5', 'Mod 1', 'Mod 2', 'Mod 3', 'Mod 4', 'Mod 5']);
});

test('one search that fails leaves the other, and two say so', async () => {
  stubSearch({ Tool: broken, Mod: () => answer([post('Mod', 7, 'Loader')]) });
  expect((await findNeeds('load', signal)).map((one) => one.name)).toEqual(['Loader']);
  stubSearch({ Tool: broken, Mod: broken });
  await expect(findNeeds('load', signal)).rejects.toThrow();
});

test('one letter asks nothing', async () => {
  const fetch = stubFetch({});
  expect([await findNeeds(' a ', signal), await findMembers('a ', signal), await findMembers('', signal)]).toEqual([[], [], []]);
  expect(fetch).not.toHaveBeenCalled();
});

test('a search for an older text gives nothing any more', async () => {
  const turn = new AbortController();
  stubSearch({ Tool: () => answer([post('Tool', 5, 'Loader')]), Mod: () => (turn.abort(), answer([])) });
  await expect(findNeeds('load', turn.signal)).rejects.toThrow(/abort/i);

  const other = new AbortController();
  const fetch = stubFetch({ '/responders/us': () => new Promise(() => {}) });
  const asked = findMembers('an', other.signal);
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
  other.abort();
  await expect(asked).rejects.toThrow(/abort/i);
});

test('members by name', async () => {
  const fetch = stubFetch({ '/responders/us': page([[501, 'Ann &amp; co'], [502, 'Ann <3'], [0, 'Nobody'], [503, ''], null]) });
  expect(await findMembers(' ann & ', signal)).toEqual([{ id: 501, name: 'Ann & co' }, { id: 502, name: 'Ann <3' }]);
  expect(addresses(fetch)[0]!.href).toBe('https://gamebanana.com/responders/us?name=ann+%26');
  stubFetch({ '/responders/us': page(false) });
  expect(await findMembers('nobody', signal)).toEqual([]);
});

test.each([
  ['a page instead of an answer', page('<html>Log in</html>')],
  ['an error', page('', 500)],
  ['a text', page('"no"')],
  ['a refusal', page({ _sErrorCode: 'ACCESS_DENIED', _sErrorMessage: 'Log in' })],
  ['another list', page({ All: ['Blender'] })],
  ['a list of texts', page(['Blender'])],
  ['a set without lists', page({ All: { Style: 'Blender' } })],
])('%s is no list of members or tags', async (_, reply) => {
  stubFetch({ '/responders/us': reply, '/responders/sar': reply });
  await expect(findMembers('ann', signal)).rejects.toThrow('GameBanana');
  await expect(tagsFor(5)).rejects.toThrow('GameBanana');
});

const TAGS = { 'Some Game': { Style: ['Custom', 'Retro &amp; old'], 'Made with': ['Blender'] }, All: { 'Made with': ['Blender', 'GIMP'], Nothing: [] } };

test('tags of a category as GameBanana wants them, each title once', async () => {
  const fetch = stubFetch({ '/responders/sar': page(TAGS) });
  expect(await tagsFor(30)).toEqual([
    ['Style', ['Style: Custom', 'Style: Retro & old']],
    ['Made with', ['Made with: Blender', 'Made with: GIMP']],
  ]);
  const { pathname, searchParams } = addresses(fetch)[0]!;
  expect([pathname, Object.fromEntries(searchParams)]).toEqual(['/responders/sar', { method: 'Webpage\\Generic\\Edit\\EditForm\\Tags', section: 'Mod', catid: '30' }]);
});

test('tags are asked once for each category, and again after a failure', async () => {
  let fetch = stubFetch({ '/responders/sar': page('', 500) });
  await expect(tagsFor(30)).rejects.toThrow();
  fetch = stubFetch({ '/responders/sar': page(TAGS) });
  await tagsFor(30);
  await tagsFor(30);
  expect(fetch).toHaveBeenCalledTimes(1);
  await tagsFor(31);
  expect(fetch).toHaveBeenCalledTimes(2);
  for (const nothing of [false, [], {}]) {
    queryClient.clear();
    stubFetch({ '/responders/sar': page(nothing) });
    expect(await tagsFor(30)).toEqual([]);
  }
});

test('what cannot be read is left out of the tags', async () => {
  stubFetch({ '/responders/sar': page({ All: { Style: ['Custom', 5, null, ['x'], ''], Odd: 'text', None: null }, More: ['Blender'], Empty: [] }) });
  expect(await tagsFor(30)).toEqual([['Style', ['Style: Custom']]]);
  queryClient.clear();
  stubFetch({ '/responders/sar': page({ All: [], More: { Style: [] } }) });
  expect(await tagsFor(30)).toEqual([]);
});

test('tags of which none can be read are not taken for an empty library', async () => {
  stubFetch({ '/responders/sar': page({ All: { Style: [1, 2] } }) });
  await expect(tagsFor(30)).rejects.toThrow();
  stubFetch({ '/responders/sar': page({ All: { Style: ['Custom'] } }) });
  expect(await tagsFor(30)).toEqual([['Style', ['Style: Custom']]]);
});

const profile = (id: number, ...needs: unknown[]) => json({ _idRow: id, _sName: `Post ${id}`, _aRequirements: needs });
const LATEST = 'Member/5/Submissions/Sublog';

test('requirements of the five latest posts that can have them, each once', async () => {
  const fetch = stubFetch({
    [LATEST]: () => answer([post('Question', 1, 'Q'), post('Mod', 2, 'A'), post('Tool', 3, 'B'), post('Mod', 4, 'C'), post('Mod', 6, 'D'), post('Sound', 7, 'E'), post('Mod', 8, 'F')]),
    'Mod/2/ProfilePage': profile(2, ['Loader', ''], ['Hedge', 'https://gamebanana.com/tools/1', 'Installed']),
    'Tool/3/ProfilePage': profile(3, ['loader', 'https://loader.example'], ['Loader', 'https://other.example']),
    'Mod/4/ProfilePage': profile(4),
    'Mod/6/ProfilePage': json({}, 500),
    'Sound/7/ProfilePage': profile(7, ['Player', '']),
  });
  expect(await earlierNeeds(5)).toEqual([
    { name: 'Loader', url: 'https://loader.example', level: '', state: '' },
    { name: 'Hedge', url: 'https://gamebanana.com/tools/1', level: '', state: 'Installed' },
    { name: 'Player', url: '', level: '', state: '' },
  ]);
  const asked = addresses(fetch);
  expect(asked).toHaveLength(6);
  expect([asked[0]!.searchParams.get('_sSort'), asked[0]!.searchParams.get('_sDirection')]).toEqual(['date', 'DESC']);
});

test('an earlier requirement keeps what had to be done with it', async () => {
  stubFetch({
    [LATEST]: () => answer([post('Mod', 2, 'A')]),
    'Mod/2/ProfilePage': profile(2, ['Big Numbers', '', 'Uninstalled', 'BlueColor', 'Required', 'OrangeColor'], ['Bloom', '', 'Off', 'BlueColor', 'Recommended', 'OrangeColor'], ['16 GB', '', '', '', 'Recommended', 'OrangeColor'], ['Odd', '', 'Sideways']),
  });
  expect(await earlierNeeds(5)).toEqual([
    { name: 'Big Numbers', url: '', level: 'Required', state: 'Uninstalled' },
    { name: 'Bloom', url: '', level: 'Recommended', state: 'Off' },
    { name: '16 GB', url: '', level: 'Recommended', state: '' },
    { name: 'Odd', url: '', level: '', state: '' },
  ]);
});

test('earlier requirements are remembered until the member posts something', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const fetch = stubFetch({ [LATEST]: () => answer([post('Mod', 2, 'A')]), 'Mod/2/ProfilePage': profile(2, ['Loader', '']) });
  await earlierNeeds(5);
  vi.setSystemTime(Date.now() + 5 * 60_000);
  await earlierNeeds(5);
  expect(fetch).toHaveBeenCalledTimes(2);
  await madeOld(after.posted('Mod', 7, 5));
  await earlierNeeds(5);
  expect(fetch).toHaveBeenCalledTimes(4);
});

test('no posts are no requirements, and a failure is not', async () => {
  stubFetch({ [LATEST]: () => answer([]) });
  expect(await earlierNeeds(5)).toEqual([]);
  queryClient.clear();
  stubFetch({ [LATEST]: () => answer([post('Mod', 2, 'A'), post('Mod', 3, 'B')]) });
  await expect(earlierNeeds(5)).rejects.toThrow();
  stubFetch({});
  await expect(earlierNeeds(5)).rejects.toThrow();
});
