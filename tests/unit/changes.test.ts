import { flushPromises } from '@vue/test-utils';
import { type QueryKey, useQuery } from '@tanstack/vue-query';
import { effectScope } from 'vue';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ApiError } from '../../src/api/client';
import { after, askAgain, askWhileOld, madeOld, write } from '../../src/queries/changes';
import { queryClient } from '../../src/queries/client';
import { keys } from '../../src/queries/keys';
import type { Account } from '../../src/session';
import * as accounts from '../../src/ui/account';
import { useAct } from '../../src/ui/post/useAct';

let scope = effectScope();
beforeEach(() => (scope = effectScope()));
afterEach(() => {
  scope.stop();
  queryClient.clear();
  accounts.account.value = null;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const member = (loggedIn = true) => (accounts.account.value = { loggedIn, id: 5 } as Account);
/** Something on screen that asks for this. Its requests are answered in the order the test wants. */
function show(queryKey: QueryKey) {
  const asked: ((value: unknown) => void)[] = [];
  const own = effectScope();
  const { data } = own.run(() => useQuery({ queryKey, queryFn: () => new Promise((resolve) => asked.push(resolve)) }, queryClient))!;
  return { asked, data, leave: () => own.stop() };
}
const isOld = (key: QueryKey) => queryClient.getQueryState(key)?.isInvalidated;

test('each change says what else shows it', () => {
  const me = keys.member(5);
  expect(after.like('Mod', 7, 5)).toEqual([[...keys.post('Mod', 7), 'likes'], [...me, 'likes']]);
  expect(after.follow('Mod', 7, 5)).toEqual([[...keys.post('Mod', 7), 'subscribers'], [...me, 'subscriptions']]);
  expect(after.follow('Member', 9, 5)).toEqual([[...keys.member(9), 'subscribers'], [...me, 'subscriptions'], [...keys.member(9), 'profile'], ['post']]);
  expect(after.follow('Game', 7, 5)).toEqual([[...keys.game(7), 'subscribers'], [...me, 'subscriptions'], keys.account, keys.feed('home')]);
  expect(after.buddy(9, 5)).toEqual([9, 5].flatMap((id) => ['profile', 'buddies', 'requests'].map((part) => [...keys.member(id), part])).concat([['post']]));
  expect(after.points(9, 5)).toEqual([keys.account, [...keys.member(9), 'profile'], [...me, 'profile']]);
  expect(after.thank('Mod', 7, 9, 5)).toEqual([[...keys.post('Mod', 7), 'thankers'], [...me, 'thankedsubs'], ...after.points(9, 5)]);
  expect(after.comment('Mod', 7)).toEqual([keys.comments('Mod', 7), ['replies'], keys.feed('replies')]);
  expect(after.part('Mod', 7, 'issues')).toEqual([[...keys.post('Mod', 7), 'issues']]);
  expect(after.vote('Poll', 7, 5)).toEqual([[...keys.post('Poll', 7), 'votes'], [...me, 'votedpolls']]);
  expect(after.vote('Idea', 7, 5)[1]).toEqual([...me, 'ratedideas']);
  expect(after.subscriber(9, 5)).toEqual([[...me, 'profile'], [...me, 'subscribers'], keys.member(9)]);
  const studio = keys.guild('Studio', 7);
  expect(after.guild('Studio', 7, 5)).toEqual([[...studio, 'profile'], [...studio, 'members'], [...me, 'profile'], [...me, 'studios'], [...me, 'clubs']]);
  expect(after.follow('Studio', 7, 5)).toEqual([[...studio, 'subscribers'], [...me, 'subscriptions']]);
});

test('a new post makes the lists of its section, its game and its member old, and leaves the rest', async () => {
  const list = (model: string, game?: number) => [...keys.feed('section'), { model, game, category: undefined, submitter: undefined, studio: undefined }, 'new'];
  // The list of a game can hold every kind, also under the name of another one.
  const old = [list('Mod'), list('Mod', 7), list('Sound', 7), [...keys.game(7), 'best'], [...keys.member(5), 'submissions', 'udate'], [...keys.member(5), 'latest']];
  const fresh = [list('Sound'), keys.game(8), keys.member(9), keys.feed('games')];
  for (const key of [...old, ...fresh]) queryClient.setQueryData(key, 1);
  await madeOld(after.posted('Mod', 7, 5));
  expect([...old, ...fresh].map(isOld)).toEqual([...old.map(() => true), ...fresh.map(() => false)]);
  expect(after.posted('Mod', null, 5)).toEqual([[...keys.feed('section'), { model: 'Mod' }], keys.member(5)]);
});

test('what is on screen stays as it is, and is asked for again the next time it shows', async () => {
  const first = show(['member', 5, 'likes']);
  first.asked[0]!('before');
  await flushPromises();
  await madeOld([['member', 5]]);
  await flushPromises();
  expect(first.asked).toHaveLength(1);
  expect(first.data.value).toBe('before');
  first.leave();
  const second = show(['member', 5, 'likes']);
  expect(second.data.value).toBe('before');
  expect(second.asked).toHaveLength(1);
  second.leave();
});

test('asking again asks at once for what is on screen, and only makes the rest old', async () => {
  const page = show(['test', 'shown']);
  page.asked[0]!('before');
  queryClient.setQueryData(['test', 'left'], 1);
  await flushPromises();
  askAgain([['test', 'shown'], ['test', 'left']]);
  await flushPromises();
  expect(page.asked).toHaveLength(2);
  expect(isOld(['test', 'left'])).toBe(true);
  expect(queryClient.getQueryData(['test', 'left'])).toBe(1);
  page.leave();
});

test('an answer that was on its way during the change does not count as fresh', async () => {
  const list = show(['test']);
  await madeOld([['test']]);
  list.asked[0]!('from before');
  await flushPromises();
  expect(list.data.value).toBe('from before');
  expect(isOld(['test'])).toBe(true);
  list.leave();
});

test('a refresh from before a change does not undo it', async () => {
  queryClient.setQueryData(['test'], { liked: false }, { updatedAt: 1 });
  const page = show(['test']);
  await flushPromises();
  expect(page.asked).toHaveLength(1);
  await write<{ liked: boolean }>(['test'], (old) => ({ ...old, liked: true }));
  page.asked[0]!({ liked: false });
  await flushPromises();
  expect(page.data.value).toEqual({ liked: true });
  // The rest of it did not get newer.
  expect(queryClient.getQueryState(['test'])!.dataUpdatedAt).toBe(1);
  page.leave();
});

test('what was old stays old after a change, and what is not there is not made', async () => {
  queryClient.setQueryData(['test'], 1);
  await madeOld([['test']]);
  await write<number>(['test'], (n) => n + 1);
  expect(queryClient.getQueryData(['test'])).toBe(2);
  expect(isOld(['test'])).toBe(true);
  await write<number>(['other'], (n) => n + 1);
  expect(queryClient.getQueryState(['other'])).toBeUndefined();
});

test('something a member does marks what shows it, once it worked', async () => {
  member();
  queryClient.setQueryData(['test', 5], 1);
  let answer!: () => void;
  const act = vi.fn(() => new Promise<void>((resolve) => (answer = resolve)));
  const { busy, failed, run } = scope.run(() => useAct(act, (me) => [['test', me]]))!;
  const done = run();
  expect(busy.value).toBe(true);
  expect(await run()).toBe(false);
  await flushPromises();
  expect(act).toHaveBeenCalledTimes(1);
  expect(isOld(['test', 5])).toBe(false);
  answer();
  expect(await done).toBe(true);
  expect([busy.value, failed.value, isOld(['test', 5])]).toEqual([false, '', true]);
});

test('what did not work marks nothing and says why', async () => {
  member();
  queryClient.setQueryData(['test'], 1);
  const { failed, run } = scope.run(() => useAct(() => Promise.reject(new ApiError('http', 400, 'You did this already.')), () => [['test']]))!;
  expect(await run()).toBe(false);
  expect(failed.value).toBe('You did this already.');
  expect(isOld(['test'])).toBe(false);
});

test('what gives no answer may have worked, so it marks as well', async () => {
  member();
  queryClient.setQueryData(['test'], 1);
  const { failed, run } = scope.run(() => useAct(() => Promise.reject(new ApiError('timeout')), () => [['test']]))!;
  expect(await run()).toBe(false);
  expect(failed.value).toMatch(/may have worked/);
  expect(isOld(['test'])).toBe(true);
});

test('the bar asks for the account again when something on it changed', async () => {
  member();
  const reload = vi.spyOn(accounts, 'reloadAccount').mockImplementation(async () => {});
  await scope.run(() => useAct(async () => {}, () => [['test']]))!.run();
  expect(reload).not.toHaveBeenCalled();
  await scope.run(() => useAct(async () => {}, () => [keys.account]))!.run();
  expect(reload).toHaveBeenCalledTimes(1);
});

test('a guest goes to the login page and nothing is sent', async () => {
  member(false);
  const go = vi.spyOn(location, 'assign').mockImplementation(() => {});
  const act = vi.fn(async () => {});
  expect(await scope.run(() => useAct(act))!.run()).toBe(false);
  expect(act).not.toHaveBeenCalled();
  expect(go).toHaveBeenCalledWith('https://gamebanana.com/members/account/login');
});

test('what is old is asked until it is known, also when nobody looks any more, and not again when it fails', async () => {
  const answers: { resolve: (value: unknown) => void; reject: (error: Error) => void }[] = [];
  // Taking the signal has leaving cancel the request.
  const look = () => {
    const own = effectScope();
    own.run(() => useQuery({ queryKey: ['x'], queryFn: ({ signal }) => new Promise((resolve, reject) => signal && answers.push({ resolve, reject })) }, queryClient));
    return () => own.stop();
  };
  const leave = look();
  answers[0]!.resolve(1);
  await flushPromises();
  await askWhileOld(['x']);
  expect(answers).toHaveLength(1);

  const done = vi.fn();
  askAgain([['x']]).then(() => askWhileOld(['x'])).then(done);
  await flushPromises();
  expect(answers).toHaveLength(2);
  leave();
  await vi.waitFor(() => expect(answers).toHaveLength(3));
  // Coming back joins the request that is under way, and leaving cuts it off again.
  look()();
  await vi.waitFor(() => expect(answers).toHaveLength(4));
  expect(done).not.toHaveBeenCalled();
  answers[3]!.resolve(2);
  await vi.waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  expect(queryClient.getQueryData(['x'])).toBe(2);

  await madeOld([['x']]);
  askWhileOld(['x']).then(done);
  await vi.waitFor(() => expect(answers).toHaveLength(5));
  answers[4]!.reject(new Error());
  await vi.waitFor(() => expect(done).toHaveBeenCalledTimes(2));
  expect(answers).toHaveLength(5);
});
