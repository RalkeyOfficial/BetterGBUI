import { expect, test } from 'vitest';
import type { SettingsPortal } from '../../src/api/types';
import { itemKey, placeOfPage, resolveItems, SECTIONS, whereText } from '../../src/nav/places';
import { matches } from '../../src/nav/search';
import portalFixture from '../fixtures/api/Member/1000001/SettingsPortal.json';

const SITE = 'https://gamebanana.com';
const portal = portalFixture as unknown as SettingsPortal;
const items = resolveItems(portal);

const entries = (change: (item: SettingsPortal['_aCategories'][string][number]) => object | null): SettingsPortal => ({
  _aCategories: Object.fromEntries(
    Object.entries(portal._aCategories).map(([name, list]) => [
      name,
      list.flatMap((item) => {
        const changed = change(item);
        return changed ? [{ ...item, ...changed }] : [];
      }),
    ]),
  ),
});

test('an item is known by its path without the member number', () => {
  expect(itemKey('/members/settings/identity/1000001')).toBe('settings/identity');
  expect(itemKey(`${SITE}/members/featured/1000001`)).toBe('featured');
  expect(itemKey('/members/account/logout')).toBe('account/logout');
});

test('every item is where the design puts it', () => {
  const counts: Record<string, number> = {};
  for (const item of items) counts[item.place] = (counts[item.place] ?? 0) + 1;
  expect(counts).toEqual({
    account: 10,
    privacy: 3,
    appearance: 5,
    profile: 15,
    creating: 3,
    activity: 17,
    people: 4,
    status: 6,
    uploads: 1,
    bell: 1,
    menu: 1,
  });
});

test('items keep GameBanana\'s name, address and count next to ours', () => {
  expect(items.find((i) => i.key === 'settings/gsa')).toEqual({
    key: 'settings/gsa',
    place: 'creating',
    group: '',
    name: 'Announcement on all your submissions',
    desc: 'One message shown on everything you made',
    original: 'GSA',
    href: `${SITE}/members/settings/gsa/1000001`,
    count: null,
  });
  expect(items.find((i) => i.key === 'cc/withholds')!.count).toBe(1);
  expect(items.find((i) => i.key === 'cc/gags')!.count).toBe(0);
});

test('delete account comes last in its section', () =>
  expect(items.filter((i) => i.place === 'account').at(-1)!.name).toBe('Delete account'));

test('translated titles do not matter', () => {
  const translated = resolveItems(entries(() => ({ _sTitle: 'x', _sDescription: 'y' })));
  const own = (list: typeof items) => list.map(({ key, place, name, desc }) => ({ key, place, name, desc }));
  expect(own(translated)).toEqual(own(items));
});

test('unknown items are kept, last, with GameBanana\'s words', () => {
  const withPets: SettingsPortal = {
    _aCategories: {
      New: [{ _sTitle: 'Pets', _sDescription: 'Your pets', _sUrl: '/members/settings/pets/1000001' }],
      ...portal._aCategories,
    },
  };
  expect(resolveItems(withPets).at(-1)).toMatchObject({
    place: 'other',
    name: 'Pets',
    desc: 'Your pets',
    href: `${SITE}/members/settings/pets/1000001`,
  });
});

test('items GameBanana no longer has are left out', () => {
  const less = resolveItems(entries((item) => (item._sTitle === 'Exchange' ? null : item)));
  expect(less).toHaveLength(65);
  expect(less.map((i) => i.key)).not.toContain('cc/exchange');
});

test('where an item lives reads as a path', () => {
  const where = (key: string) => whereText(items.find((i) => i.key === key)!);
  expect(where('settings/identity')).toBe('Settings, Account and security');
  expect(where('lists/likes')).toBe('My activity');
});

test('the sections of Settings are in the approved order', () =>
  expect(SECTIONS).toEqual(['account', 'privacy', 'appearance', 'profile', 'creating', 'other']));

test.each([
  ['gsa', ['Announcement on all your submissions']],
  ['NAVOPTIONS', ['Layout and navigation']],
  ['  email   avatar ', ['Name, email and avatar']],
  ['account status bleep', ['Bleeps']],
])('searching %j', (query, names) => {
  const found = items.filter((i) => matches(query, i.name, i.original, i.desc, whereText(i)));
  expect(found.map((i) => i.name)).toEqual(names);
});

test('a page of the member knows its item', () => {
  const at = (path: string, id: number | null) => placeOfPage(new URL(path, SITE), id);
  expect(at('/members/settings/identity/1000001', 1000001)).toMatchObject({ place: 'account', name: 'Name, email and avatar' });
  expect(at('/members/lists/likes/1000001?page=2', 1000001)).toMatchObject({ place: 'activity' });
  expect(at('/members/1000001', 1000001)).toBeNull();
  expect(at('/members/lists/likes/1000002', 1000001)).toBeNull();
  expect(at('/members/lists/likes/1000001', null)).toBeNull();
});

test('a page of the member that is not in our list still knows where it belongs', () => {
  const at = (path: string) => placeOfPage(new URL(`${path}/1000001`, SITE), 1000001);
  expect(at('/members/submissions/mods')).toMatchObject({ key: 'submissions/mods', place: 'uploads', name: '' });
  expect(at('/members/submissions/support')).toMatchObject({ place: 'status', name: 'Support tickets' });
  expect(at('/members/settings/pets')).toMatchObject({ key: 'settings/pets', place: 'other', name: '' });
  // This one is in the Messages menu.
  expect(at('/members/submissions/posts')).toBeNull();
  expect(at('/members/stats/pets')).toBeNull();
});
