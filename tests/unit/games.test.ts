import { afterEach, expect, test, vi } from 'vitest';
import { follow } from '../../src/api/acts';
import { categoryPath, loadCategories, readConfig, loadGame } from '../../src/api/games';
import { queryClient } from '../../src/queries/client';
import { json, stubFetch } from './fetch';

afterEach(() => {
  queryClient.clear();
  vi.unstubAllGlobals();
});

const category = (id: number, name: string, inside = 0) => ({ _idRow: id, _sName: name, _nItemCount: 5, _nCategoryCount: inside, _sIconUrl: '' });

test('a game', async () => {
  stubFetch({
    'Game/7/ProfilePage': json({
      _idRow: 7,
      _sName: 'Game &amp; Watch',
      _sProfileUrl: 'https://gamebanana.com/games/7',
      _aPreviewContent: { identity: { _sBannerUrl: 'https://images.gamebanana.com/b.jpg' } },
      _nSubscriberCount: 12,
      _aSections: [{ _sModelName: 'Wip', _sPluralTitle: 'WiPs', _nItemCount: 3 }],
      _aModRootCategories: [{ ...category(1, 'Skins'), _nItemCount: 30 }, { ...category(2, 'Maps'), _nItemCount: 12 }],
      _bAccessorIsSubscribed: true,
      _idAccessorSubscriptionRow: 99,
    }),
  });
  expect(await loadGame(7)).toMatchObject({
    id: 7, name: 'Game & Watch', subscribers: 12, subscription: 99, sections: [{ model: 'Wip', name: 'WiPs', count: 3 }], managers: [], installers: [],
  });
});

test('a game without anything but a name', async () => {
  stubFetch({ 'Game/8/ProfilePage': json({ _idRow: 8, _sName: 'Tiny' }) });
  expect(await loadGame(8)).toMatchObject({ name: 'Tiny', banner: '', subscribers: 0, subscription: null, sections: [], welcome: '' });
});

test('something that is no game fails', async () => {
  stubFetch({ 'Game/9/ProfilePage': json({}) });
  await expect(loadGame(9)).rejects.toThrow();
});

test('what a section offers', async () => {
  stubFetch({
    'Tool/ListFilterConfig': json({
      _aSorts: [{ _sAlias: 'Generic_Newest', _sTitle: 'Newest' }],
      _aFilters: [
        { _sType: 'hidden', _sAlias: 'Generic_Game' },
        { _sType: 'name', _sAlias: 'Generic_Name', _sTitle: 'Name' },
        { _sType: 'bool', _sAlias: 'Generic_WasFeatured', _sTitle: 'Featured' },
        { _sType: 'select', _sAlias: 'X', _sTitle: 'State', _aOptions: [{ _sAlias: 'any', _sTitle: 'Any' }, { _sAlias: 'a', _sTitle: 'A' }] },
        { _sType: 'slider', _sAlias: 'Y', _sTitle: 'New kind' },
      ],
    }),
  });
  expect(await readConfig('Tool')).toEqual({
    sorts: [{ value: 'Generic_Newest', name: 'Newest' }],
    switches: [{ key: 'Generic_WasFeatured', name: 'Featured' }],
    selects: [{ key: 'X', name: 'State', options: [{ value: 'a', name: 'A' }] }],
  });
});

test('two orders of studios are called what they do', async () => {
  const sorts = [['Studio_HighestRank', 'Highest Rank'], ['Studio_LowestRank', 'Lowest Rank'], ['Studio_MostMembers', 'Most Members']];
  stubFetch({ 'Studio/ListFilterConfig': json({ _aSorts: sorts.map(([_sAlias, _sTitle]) => ({ _sAlias, _sTitle })), _aFilters: [] }) });
  expect((await readConfig('Studio')).sorts.map(({ name }) => name)).toEqual(['Worst rank first', 'Without a rank first', 'Most Members']);
});

test('the way to a category on the third level', async () => {
  const fetch = vi.fn((url: string) => {
    const parent = new URL(url).searchParams.get('_idCategoryRow');
    const answers: Record<string, object[]> = { 1: [category(10, 'Mario', 1), category(11, 'Luigi', 1)], 11: [category(20, 'Suits')], 10: [category(21, 'Hats')], 2: [] };
    return Promise.resolve(new Response(JSON.stringify(answers[parent!])));
  });
  vi.stubGlobal('fetch', fetch);
  const roots = [{ id: 2, name: 'Maps', count: 1, inside: 0, icon: '' }, { id: 1, name: 'Skins', count: 9, inside: 2, icon: '' }];
  expect((await categoryPath('Mod', 20, roots))?.map((c) => c.name)).toEqual(['Skins', 'Luigi', 'Suits']);
  expect((await categoryPath('Mod', 1, roots))?.map((c) => c.name)).toEqual(['Skins']);
  expect(await categoryPath('Mod', 999, roots)).toBeNull();
});

test('categories of one level', async () => {
  const fetch = stubFetch({ 'Mod/Categories': json([category(1, ' Skins ', 4)]) });
  expect(await loadCategories('Mod', { game: 7 }, 'count', true)).toEqual([{ id: 1, name: 'Skins', count: 5, inside: 4, icon: '' }]);
  expect(new URL(fetch.mock.calls[0]![0]).search).toBe('?_idGameRow=7&_sSort=count&_bShowEmpty=true');
});

test('following and unfollowing', async () => {
  const fetch = stubFetch({
    'Game/7/Subscription/Add': json({ _bAccessorIsSubscribed: true, _idAccessorSubscriptionRow: 5, _nSubscriberCount: 13 }),
    'Subscription/5': json({ _bAccessorIsSubscribed: false, _nSubscriberCount: 12 }),
  });
  expect(await follow('Game', 7, null)).toEqual({ subscription: 5, subscribers: 13 });
  expect(fetch.mock.calls[0]![1]!.method).toBe('POST');
  expect(await follow('Game', 7, 5)).toEqual({ subscription: null, subscribers: 12 });
  expect(fetch.mock.calls[1]![1]!.method).toBe('DELETE');
});

test('links that are no web address are left out', async () => {
  stubFetch({
    'Game/10/ProfilePage': json({
      _idRow: 10,
      _sName: 'Odd',
      _aModInstallers: [{ _sInstallerName: 'Bad', _sInstallerUrl: 'javascript:alert(1)' }, { _sInstallerName: 'Good', _sInstallerUrl: 'https://gamebanana.com/tools/1' }],
      _aManagers: [{ _aMember: { _idRow: 1, _sName: 'Bad', _sProfileUrl: 'javascript:alert(1)' } }],
    }),
  });
  const game = await loadGame(10);
  expect(game.installers).toMatchObject([{ name: 'Good', url: 'https://gamebanana.com/tools/1' }]);
  expect(game.managers).toMatchObject([{ name: 'Bad', url: '' }]);
});
