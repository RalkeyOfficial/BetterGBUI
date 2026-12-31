import { flushPromises } from '@vue/test-utils';
import { useQuery } from '@tanstack/vue-query';
import { effectScope } from 'vue';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import guest from '../fixtures/api/Member/UiConfig.guest.json';
import member from '../fixtures/api/Member/UiConfig.json';
import { loadConfig } from '../../src/api/config';
import { FRESH, queryClient } from '../../src/queries/client';
import { keys } from '../../src/queries/keys';
import { account, forgetDot, refreshAccount, reloadAccount } from '../../src/ui/account';
import { clearAccount } from '../../src/session';
import * as tabs from '../../src/queries/tabs';
import { json, stubFetch } from './fetch';

beforeEach(() => sessionStorage.clear());
afterEach(() => {
  queryClient.clear();
  account.value = null;
  vi.unstubAllGlobals();
});
const answers = (config: object) => stubFetch({ 'Member/UiConfig': json(config) });

test('who is visiting is asked once, and again after a failure', async () => {
  answers({ odd: true });
  await expect(refreshAccount()).rejects.toMatchObject({ kind: 'shape' });
  const fetch = answers(member);
  const [a, b] = await Promise.all([refreshAccount(), refreshAccount()]);
  expect(a).toBe(b);
  expect(account.value).toBe(a);
  await refreshAccount();
  expect(fetch).toHaveBeenCalledTimes(1);
});

test('after a change it is asked again, also when the first answer is still on its way', async () => {
  let answer!: (response: Response) => void;
  const fetch = vi.fn().mockImplementationOnce(() => new Promise((resolve) => (answer = resolve))).mockImplementation(async () => json({ ...member, _aSubscribedGames: [] })());
  vi.stubGlobal('fetch', fetch);
  const first = refreshAccount();
  reloadAccount();
  answer(json(member)());
  expect((await first).games.length).toBeGreaterThan(0);
  await vi.waitFor(() => expect(account.value?.games).toEqual([]));
  expect(fetch).toHaveBeenCalledTimes(2);
});

test('what the style of a profile asked before the change does not count as the account', async () => {
  let answer!: (response: Response) => void;
  const fetch = vi.fn().mockImplementationOnce(() => new Promise((resolve) => (answer = resolve))).mockImplementation(async () => json({ ...member, _aSubscribedGames: [] })());
  vi.stubGlobal('fetch', fetch);
  const style = loadConfig(location.pathname, FRESH);
  reloadAccount();
  answer(json(member)());
  expect((await style)._aSubscribedGames!.length).toBeGreaterThan(0);
  await vi.waitFor(() => expect(account.value?.games).toEqual([]));
  expect(fetch).toHaveBeenCalledTimes(2);
  await loadConfig(location.pathname, FRESH);
  expect(fetch).toHaveBeenCalledTimes(2);
});

test('a dot that is gone stays gone in what is known', async () => {
  answers(member);
  await refreshAccount();
  forgetDot('messages');
  expect(account.value?.unseen.messages).toBe(false);
  expect((await refreshAccount()).unseen.messages).toBe(false);
});

/** Something on screen, something of an earlier page, and something that is the same for everyone. */
async function setup() {
  const scope = effectScope();
  const load = vi.fn(async () => 'new');
  queryClient.setQueryData(['member', 5, 'likes'], 'mine');
  queryClient.setQueryData(keys.kept('config', 'Mod'), 'same');
  queryClient.setQueryData(['post', 'Mod', 7], 'shown');
  scope.run(() => useQuery({ queryKey: ['post', 'Mod', 7], queryFn: load }, queryClient));
  await flushPromises();
  return { load, end: () => scope.stop() };
}
const known = () => [['member', 5, 'likes'], ['post', 'Mod', 7], keys.kept('config', 'Mod')].map((key) => queryClient.getQueryData(key));

test('another account leaves nothing of the one before', async () => {
  answers(member);
  await refreshAccount();
  const { load, end } = await setup();
  answers(guest);
  reloadAccount();
  await vi.waitFor(() => expect(account.value?.loggedIn).toBe(false));
  expect(known()).toEqual([undefined, 'shown', 'same']);
  expect(queryClient.getQueryState(['post', 'Mod', 7])!.isInvalidated).toBe(true);
  expect(load).not.toHaveBeenCalled();
  end();
});

test('the same account, or the first one a tab hears of, changes nothing', async () => {
  const { end } = await setup();
  answers(member);
  await refreshAccount();
  expect(known()).toEqual(['mine', 'shown', 'same']);
  reloadAccount();
  await flushPromises();
  await flushPromises();
  expect(known()).toEqual(['mine', 'shown', 'same']);
  expect(queryClient.getQueryState(['post', 'Mod', 7])!.isInvalidated).toBe(false);
  end();
});

test('other tabs hear of a login that ended, also after our own Log out', async () => {
  const tell = vi.spyOn(tabs, 'tellTabs');
  answers(member);
  await refreshAccount();
  expect(tell).not.toHaveBeenCalled();
  // The click on Log out, and the page after it.
  clearAccount();
  queryClient.clear();
  account.value = null;
  answers(guest);
  await refreshAccount();
  expect(tell).toHaveBeenCalledExactlyOnceWith([keys.account]);
  tell.mockRestore();
});
