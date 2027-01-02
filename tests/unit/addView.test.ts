import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Account } from '../../src/session';
import { account } from '../../src/ui/account';
import AddView from '../../src/ui/form/AddView.vue';

/** The account answers, and the store gives what it has, when the test wants. */
const now = vi.hoisted(() => ({
  answer: (_: { id: number | null }) => {},
  give: [] as (() => void)[],
  isSlow: false,
  held: new Set<string>(),
  login: 0,
}));
vi.mock('../../src/ui/account', async () => {
  const { shallowRef } = await import('vue');
  return { account: shallowRef(null), reloadAccount: async () => {}, refreshAccount: () => new Promise((done) => (now.answer = done as typeof now.answer)) };
});
vi.mock('../../src/fallback', () => ({ openLogin: () => now.login++ }));
vi.mock('../../src/ui/form/AddForm.vue', () => ({ default: { props: ['begin'], template: '<p class="form" />' } }));
vi.mock('../../src/form/values', async (original) => ({ ...(await original<object>()), newId: () => 'newnewne' }));
vi.mock('../../src/form/unfinished', () => {
  const wait = () => (now.isSlow ? new Promise<void>((done) => now.give.push(done)) : Promise.resolve());
  const list = async () => (await wait(), []);
  return {
    claim: async (draft: string) => {
      if (now.held.has(draft)) return null;
      now.held.add(draft);
      return () => now.held.delete(draft);
    },
    listUnfinished: list,
    readUnfinished: list,
    filesKept: async () => new Map(),
  };
});

const ME = { id: 1, games: [{ id: 3, name: 'Celeste', icon: '' }], prefs: { unlocks: [] } } as unknown as Account;
let page: VueWrapper | null = null;
const open = (draft = '') => (page = mount(AddView, { props: { view: { name: 'add', model: 'Mod', game: 3, draft } } }));
async function answer(id: number | null = 1) {
  if (id) account.value = ME;
  now.answer({ id });
  await flushPromises();
}
beforeEach(() => {
  vi.stubGlobal('fetch', async () => new Response('{}', { status: 404 }));
  account.value = null;
  now.isSlow = false;
  now.give = [];
  now.login = 0;
  now.held.clear();
});
afterEach(() => {
  page?.unmount();
  vi.unstubAllGlobals();
});

test('a post that is opened is held, and let go when the page is left', async () => {
  const page = open();
  await answer();
  expect(page.find('.form').exists()).toBe(true);
  expect([...now.held]).toEqual(['newnewne']);
  page.unmount();
  expect([...now.held]).toEqual([]);
});

test.each(['', 'aaaaaaaa'])('leaving before the account answers holds nothing (draft "%s")', async (draft) => {
  open(draft).unmount();
  await answer();
  expect([...now.held]).toEqual([]);
});

test('leaving right after the account answers holds nothing either', async () => {
  const page = open('aaaaaaaa');
  account.value = ME;
  now.answer({ id: 1 });
  // Until the page gives the one on screen a moment to go.
  for (let i = 0; i < 2; i++) await Promise.resolve();
  page.unmount();
  await flushPromises();
  expect([...now.held]).toEqual([]);
});

test('leaving while what was kept is read holds nothing', async () => {
  now.isSlow = true;
  const page = open('aaaaaaaa');
  await answer();
  expect([...now.held]).toEqual(['aaaaaaaa']);
  page.unmount();
  now.give.forEach((done) => done());
  await flushPromises();
  expect([...now.held]).toEqual([]);
});

test('a guest who left is not sent to the login page', async () => {
  open().unmount();
  await answer(null);
  expect(now.login).toBe(0);
  open();
  await answer(null);
  expect(now.login).toBe(1);
});
