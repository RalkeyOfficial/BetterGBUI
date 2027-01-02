import { afterEach, expect, test, vi } from 'vitest';
import { follow } from '../../src/api/acts';
import { allCategories, type Category, categoryPath, loadCategories, readConfig, loadGame } from '../../src/api/games';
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

/** Answers with what is inside each category, by its number. */
function stubTree(tree: Record<number, object[]>, before: (parent: number) => unknown = () => {}) {
  const fetch = vi.fn(async (url: string, _init?: RequestInit) => {
    const parent = Number(new URL(url).searchParams.get('_idCategoryRow'));
    await before(parent);
    return new Response(JSON.stringify(tree[parent] ?? { _sErrorCode: 'NOT_FOUND' }));
  });
  vi.stubGlobal('fetch', fetch);
  return { fetch, asked: () => fetch.mock.calls.map(([url]) => Number(new URL(url).searchParams.get('_idCategoryRow'))) };
}
const root = (id: number, name: string, inside = 0): Category => ({ id, name, count: 1, inside, icon: '' });
const DEEP = { 1: [category(2, 'Characters', 1), category(9, 'Empty')], 2: [category(3, 'Ann', 1)], 3: [category(4, 'Suits', 2)], 4: [category(5, 'Red'), category(6, 'Blue')] };
const namesOf = (path: Category[] | null) => path?.map((one) => one.name);

test('the way to a category five levels deep, and to one that has others inside', async () => {
  const { asked } = stubTree(DEEP);
  const roots = [root(8, 'Maps'), root(1, 'Skins', 2)];
  expect(namesOf(await categoryPath('Mod', 6, roots))).toEqual(['Skins', 'Characters', 'Ann', 'Suits', 'Blue']);
  expect(asked()).toEqual([1, 2, 3, 4]);
  queryClient.clear();
  // It stops where it is found.
  expect(namesOf(await categoryPath('Mod', 3, roots))).toEqual(['Skins', 'Characters', 'Ann']);
  expect(asked().slice(4)).toEqual([1, 2]);
});

test('every category, however deep, with its way', async () => {
  const { asked } = stubTree(DEEP);
  const found: Category[][] = [];
  expect(await allCategories('Mod', [root(1, 'Skins', 2), root(8, 'Maps')], (paths) => found.push(...paths))).toBe(true);
  expect(found.map((path) => namesOf(path)!.join(' / '))).toEqual([
    'Skins', 'Maps', 'Skins / Characters', 'Skins / Empty', 'Skins / Characters / Ann', 'Skins / Characters / Ann / Suits', 'Skins / Characters / Ann / Suits / Red', 'Skins / Characters / Ann / Suits / Blue',
  ]);
  expect(asked()).toEqual([1, 2, 3, 4]);
});

test('a category that stands inside itself is there once', async () => {
  const { asked } = stubTree({ 1: [category(2, 'Hats', 2)], 2: [category(1, 'Skins', 1), category(2, 'Hats', 2), category(3, 'Caps')] });
  const found: Category[][] = [];
  await allCategories('Mod', [root(1, 'Skins', 1)], (paths) => found.push(...paths));
  expect(found.map(namesOf)).toEqual([['Skins'], ['Skins', 'Hats'], ['Skins', 'Hats', 'Caps']]);
  expect(await categoryPath('Mod', 99, [root(1, 'Skins', 1)])).toBeNull();
  expect(asked()).toEqual([1, 2]);
});

test('categories are asked four at a time, and one that fails leaves the others', async () => {
  let busy = 0;
  let most = 0;
  const tree = Object.fromEntries([1, 2, 3, 5, 6].map((id) => [id, [category(id * 10, `Inside ${id}`)]]));
  stubTree(tree, async () => {
    most = Math.max(most, ++busy);
    await new Promise((resolve) => setTimeout(resolve, 2));
    busy--;
  });
  const roots = [1, 2, 3, 4, 5, 6].map((id) => root(id, `Root ${id}`, 1));
  const found: Category[][] = [];
  // Number 4 could not be loaded.
  expect(await allCategories('Mod', roots, (paths) => found.push(...paths))).toBe(false);
  expect(found.slice(6).map((path) => path.at(-1)!.id)).toEqual([10, 20, 30, 50, 60]);
  expect(most).toBe(4);
  queryClient.clear();
  await expect(categoryPath('Mod', 99, roots)).rejects.toThrow();
});

test('leaving the page stops the search through categories', async () => {
  for (const search of [
    (signal: AbortSignal, add: (paths: Category[][]) => void) => allCategories('Mod', [root(1, 'Skins', 2)], add, signal),
    (signal: AbortSignal) => categoryPath('Mod', 6, [root(1, 'Skins', 2)], signal),
  ]) {
    queryClient.clear();
    const turn = new AbortController();
    const { asked } = stubTree(DEEP, (parent) => parent === 2 && turn.abort());
    const found: Category[][] = [];
    expect(await search(turn.signal, (paths) => found.push(...paths))).toBeFalsy();
    expect(asked()).toEqual([1, 2]);
    expect(found.every((path) => path.length < 3)).toBe(true);
  }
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
