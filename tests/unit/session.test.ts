import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import guest from '../fixtures/api/Member/UiConfig.guest.json';
import member from '../fixtures/api/Member/UiConfig.json';
import { cachedAccount, clearAccount, isStaff, loadAccount, whoNow, withheldCount } from '../../src/session';
import { queryClient } from '../../src/queries/client';
import { json, stubFetch } from './fetch';

beforeEach(() => {
  queryClient.clear();
  sessionStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test('a member\'s account is read and kept in the tab', async () => {
  const fetch = stubFetch({ 'Member/UiConfig': json(member) });
  expect(cachedAccount()).toBeNull();
  const account = await loadAccount('/mods/1?a=b');
  expect(fetch.mock.calls[0]![0]).toMatch(/_sUrl=%2Fmods%2F1%3Fa%3Db$/);
  expect(account).toMatchObject({
    loggedIn: true,
    id: 1000001,
    points: 1234,
    version: { name: '2.2392', url: 'https://gamebanana.com/blogs/22392' },
    unseen: { notifications: true, activity: true, messages: true },
  });
  expect(cachedAccount()).toEqual(account);
});

test('games follow the member\'s own order, new ones last', async () => {
  stubFetch({ 'Member/UiConfig': json(member) });
  expect((await loadAccount('/')).games.map((g) => g.id)).toEqual([3, 1, 2, 4, 5, 6, 7]);
});

test('missing optional fields become empty', async () => {
  stubFetch({ 'Member/UiConfig': json({ _bIsLoggedIn: true, _idMemberRow: 5 }) });
  expect(await loadAccount('/')).toEqual({
    loggedIn: true,
    id: 5,
    avatar: null,
    points: 0,
    games: [],
    trending: [],
    version: null,
    unseen: { notifications: false, activity: false, messages: false },
    prefs: { namePictures: true, titleLooks: true, memberStyles: true, language: '', translate: ['Translate', 'Show Original'], unlocks: [] },
  });
});

test('the member\'s preferences', async () => {
  stubFetch({
    'Member/UiConfig': json({
      ...member,
      _aNavOptions: { _bEnableUpics: false, _bEnableSubjectShaper: false, _bEnableUbers: false },
      _sLangPref: 'nl',
      _aTranslationLabels: ['Vertaal', 'Origineel'],
      _aEnabledUnlocks: ['post_images', 5],
    }),
  });
  expect((await loadAccount('/')).prefs).toEqual({ namePictures: false, titleLooks: false, memberStyles: false, language: 'nl', translate: ['Vertaal', 'Origineel'], unlocks: ['post_images'] });
});

test('an account kept by an older version counts as none', () => {
  sessionStorage.setItem('bgbui:account', JSON.stringify({ loggedIn: true, id: 5 }));
  expect(cachedAccount()).toBeNull();
});

test('an answer without a login state is not trusted', async () => {
  stubFetch({ 'Member/UiConfig': json({ something: 'else' }) });
  await expect(loadAccount('/')).rejects.toMatchObject({ kind: 'shape' });
});

test('a guest answer replaces a cached member', async () => {
  stubFetch({ 'Member/UiConfig': json(member) });
  await loadAccount('/');
  stubFetch({ 'Member/UiConfig': json(guest) });
  await loadAccount('/');
  expect(cachedAccount()).toMatchObject({ loggedIn: false, id: null, games: [] });
  expect(cachedAccount()!.trending).toHaveLength(2);
});

test('who is logged in right now is a request of its own, also when one is on its way', async () => {
  let answerFirst!: (response: Response) => void;
  const fetch = vi.fn().mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve))).mockImplementation(async () => json({ ...member, _idMemberRow: 1000002 })());
  vi.stubGlobal('fetch', fetch);
  const first = loadAccount(location.pathname);
  expect(await whoNow()).toBe(1000002);
  answerFirst(json(member)());
  expect((await first).id).toBe(1000001);
  expect(await whoNow()).toBe(1000002);
  expect(fetch).toHaveBeenCalledTimes(3);
});

test('a guest is nobody, and an answer that does not say so is no answer', async () => {
  stubFetch({ 'Member/UiConfig': json(guest) });
  expect(await whoNow()).toBeNull();
  stubFetch({ 'Member/UiConfig': json({ something: 'else' }) });
  await expect(whoNow()).rejects.toMatchObject({ kind: 'shape' });
  // Logged in without a number is not the same as nobody.
  stubFetch({ 'Member/UiConfig': json({ ...member, _idMemberRow: 0 }) });
  await expect(whoNow()).rejects.toMatchObject({ kind: 'shape' });
  stubFetch({ 'Member/UiConfig': json({}, 500) });
  await expect(whoNow()).rejects.toMatchObject({ kind: 'http' });
});

test('another member starts without what the tab knew about the last one', async () => {
  stubFetch({
    'Member/UiConfig': json(member),
    'Member/Reminders/Summary': json({ _nWithheldSubmissions: 7 }),
    'Member/Navigator/Manage': json({}),
    'Member/Navigator/Admin': json({}),
  });
  await loadAccount('/');
  expect([await withheldCount(5), await isStaff(5)]).toEqual([7, true]);
  await loadAccount('/');
  expect(sessionStorage.getItem('bgbui:withheld')).not.toBeNull();
  stubFetch({ 'Member/UiConfig': json({ ...member, _idMemberRow: 1000002 }) });
  await loadAccount('/');
  expect(cachedAccount()!.id).toBe(1000002);
  expect(sessionStorage.getItem('bgbui:withheld')).toBeNull();
  expect(sessionStorage.getItem('bgbui:staff')).toBeNull();
});

test('the withheld count is fetched once in five minutes', async () => {
  vi.useFakeTimers();
  const fetch = stubFetch({ 'Member/Reminders/Summary': json({ _nWithheldSubmissions: 1 }) });
  expect(await withheldCount(5)).toBe(1);
  expect(await withheldCount(5)).toBe(1);
  expect(fetch).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(300_001);
  await withheldCount(5);
  expect(fetch).toHaveBeenCalledTimes(2);
});

test('logging out clears the account but not the choice for the original', async () => {
  stubFetch({ 'Member/UiConfig': json(member), 'Member/Reminders/Summary': json({ _nWithheldSubmissions: 1 }) });
  await loadAccount('/');
  await withheldCount(5);
  sessionStorage.setItem('bgbui:original', '1');
  clearAccount();
  expect(Object.keys(sessionStorage)).toEqual(['bgbui:last', 'bgbui:original']);
});

test('damaged cache is ignored', () => {
  sessionStorage.setItem('bgbui:account', '{broken');
  expect(cachedAccount()).toBeNull();
});

test('what the tab kept is good after a new page is loaded', async () => {
  sessionStorage.setItem('bgbui:withheld', JSON.stringify({ count: 3, at: Date.now() - 60_000 }));
  sessionStorage.setItem('bgbui:staff', 'true');
  const fetch = stubFetch({});
  expect([await withheldCount(5), await isStaff(5)]).toEqual([3, true]);
  expect(fetch).not.toHaveBeenCalled();
});
