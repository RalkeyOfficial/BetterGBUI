import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { reactive } from 'vue';
import { type Draft, keepDraft } from '../../src/drafts';
import { claim, dropFile, dropUnfinished, filesKept, keepFile, keepUnfinished, listUnfinished, newDraftId, type Unfinished } from '../../src/form/unfinished';
import { emptyValues } from '../../src/form/values';

// There is no IndexedDB here. The real store is tested in the browser, in start.spec.ts and unfinished.test.mjs.
const store = vi.hoisted(() => ({ kept: new Map<string, unknown>(), full: false, unread: false }));
vi.mock('../../src/drafts', () => {
  const at = (account: number, place: string) => `${account}:${place}`;
  const all = (account: number, start: string) => [...store.kept].filter(([key]) => key.startsWith(at(account, start))).map(([key, draft]) => ({ place: key.slice(key.indexOf(':') + 1), draft }));
  /** Gives others a turn, as the real one does. */
  const later = () => new Promise((done) => setTimeout(done));
  return {
    keepDraft: async (account: number, place: string, draft: unknown) => {
      await later();
      if (!store.full) store.kept.set(at(account, place), draft);
      return !store.full;
    },
    readDrafts: async (account: number, start: string) => {
      await later();
      if (store.unread) throw new Error('no');
      return all(account, start);
    },
    draftsOf: async (account: number, start: string) => {
      await later();
      return store.unread ? [] : all(account, start);
    },
    dropDraft: async (account: number, place: string) => {
      await later();
      for (const key of [...store.kept.keys()]) if (key === at(account, place) || key.startsWith(at(account, `${place}/`))) store.kept.delete(key);
      return true;
    },
  };
});

beforeEach(() => {
  store.kept.clear();
  store.full = store.unread = false;
});
afterEach(() => vi.unstubAllGlobals());

const MAKER = 1;
const OTHER = 2;
const post = (title = '', more: object = {}): Unfinished => ({ model: 'Mod', game: { id: 7, name: 'Celeste', icon: '' }, step: 2, values: { ...emptyValues(), title }, skipped: [], missing: [], ...more });
const keep = (account: number, id: string, value: unknown, more: Partial<Draft<unknown>> = {}) => keepDraft(account, `New/${id}`, { at: 5, sent: false, value, ...more });
/** A file that says it has this size. */
const file = (name: string, size: number) => Object.defineProperty(new File(['x'], name), 'size', { value: size });
const names = async (account: number, id: string) => [...(await filesKept(account, id))].map(([key, { name }]) => [key, name]);

test('a new one gets an id of 8 letters and digits, each another', () => {
  const ids = Array.from({ length: 50 }, newDraftId);
  for (const id of ids) expect(id).toMatch(/^[a-z\d]{8}$/);
  expect(new Set(ids).size).toBe(50);
});

test('what a page watches is kept as it is at that moment', async () => {
  const watched = reactive(post('First'));
  const keeping = keepUnfinished(MAKER, 'aaaaaaaa', watched);
  watched.values.title = 'Second';
  expect(await keeping).toBe(true);
  // What a store cannot copy, it refuses.
  expect(structuredClone(store.kept.get('1:New/aaaaaaaa'))).toEqual({ at: expect.any(Number), sent: false, value: post('First') });
  await keepUnfinished(MAKER, 'aaaaaaaa', watched, 7);
  expect(await listUnfinished(MAKER)).toEqual([{ id: 'aaaaaaaa', at: 7, sent: true, post: post('Second') }]);
  store.full = true;
  expect(await keepUnfinished(MAKER, 'aaaaaaaa', watched)).toBe(false);
});

test('each account only sees its own, the newest first', async () => {
  await keep(MAKER, 'aaaaaaaa', post('Old'), { at: 5 });
  await keep(MAKER, 'bbbbbbbb', post('New'), { at: 9, sent: true });
  await keep(OTHER, 'cccccccc', post('Not mine'));
  await keepDraft(MAKER, 'Mod/7/Update', { at: 20, sent: false, value: {} });
  await keepFile(MAKER, 'aaaaaaaa', 'f1', file('a.zip', 10));
  expect(await listUnfinished(MAKER)).toEqual([
    { id: 'bbbbbbbb', at: 9, sent: true, post: post('New') },
    { id: 'aaaaaaaa', at: 5, sent: false, post: post('Old') },
  ]);
  expect((await listUnfinished(OTHER)).map(({ id }) => id)).toEqual(['cccccccc']);
  expect(await names(OTHER, 'aaaaaaaa')).toEqual([]);
});

test('when it went out and what was still on its way is kept with it', async () => {
  const went = { at: 7, titles: ['Ellen'], known: [3], isPrivate: true };
  const all = { ...post('Ellen 2'), went, pending: { body: ['a.png'] } };
  await keepUnfinished(MAKER, 'aaaaaaaa', all);
  expect((await listUnfinished(MAKER))[0]!.post).toEqual(all);
  await keep(MAKER, 'aaaaaaaa', { ...post(), went: { at: 7, titles: 'Ellen', known: [3, 'x'] }, pending: { body: 'a.png', mood: ['x'] } });
  expect((await listUnfinished(MAKER))[0]!.post).toEqual({ ...post(), went: { at: 7, titles: [], known: [3], isPrivate: false }, pending: {} });
});

test('one from another version gets what it lacks, and keeps what is new in it', async () => {
  await keep(MAKER, 'aaaaaaaa', { model: 'Mod', game: { id: 7 }, values: { title: 'Later', tags: 'none', license: { id: 'gpl3' }, ai: { art: 'no' }, mood: 'good' } });
  const [found] = await listUnfinished(MAKER);
  const empty = emptyValues();
  expect(found!.post).toEqual({
    model: 'Mod',
    game: { id: 7, name: '', icon: '' },
    step: 0,
    values: { ...empty, title: 'Later', license: { ...empty.license, id: 'gpl3' }, ai: { art: 'no' }, mood: 'good' },
    skipped: [],
    missing: [],
  });
});

test.each([
  ['nothing', null],
  ['a text', 'Mod'],
  ['one without values', { ...post(), values: undefined }],
  ['one without a kind', { ...post(), model: undefined }],
  ['one without a game', { ...post(), game: null }],
])('%s is skipped, and the others still show', async (_, value) => {
  await keep(MAKER, 'aaaaaaaa', value);
  await keep(MAKER, 'bbbbbbbb', post('Fine'));
  expect((await listUnfinished(MAKER)).map(({ id }) => id)).toEqual(['bbbbbbbb']);
});

test('one without a draft around it is skipped too', async () => {
  await keepDraft(MAKER, 'New/aaaaaaaa', 5 as unknown as Draft<unknown>);
  expect(await listUnfinished(MAKER)).toEqual([]);
});

test('files of one post are kept up to 100 MB together', async () => {
  expect(await keepFile(MAKER, 'aaaaaaaa', 'f1', file('a.zip', 60_000_000))).toBe(true);
  expect(await keepFile(MAKER, 'aaaaaaaa', 'f2', file('b.zip', 40_000_001))).toBe(false);
  expect(await keepFile(MAKER, 'aaaaaaaa', 'f2', file('c.zip', 40_000_000))).toBe(true);
  expect(await names(MAKER, 'aaaaaaaa')).toEqual([['f1', 'a.zip'], ['f2', 'c.zip']]);
  // In place of the one before it, which then no longer counts.
  expect(await keepFile(MAKER, 'aaaaaaaa', 'f1', file('d.zip', 50_000_000))).toBe(true);
  // Another post has room of its own.
  expect(await keepFile(MAKER, 'bbbbbbbb', 'f1', file('e.zip', 100_000_000))).toBe(true);
});

test('files that are added at once do not go over the limit together', async () => {
  const worked = await Promise.all([1, 2, 3].map((n) => keepFile(MAKER, 'aaaaaaaa', `f${n}`, file(`${n}.zip`, 40_000_000))));
  expect(worked).toEqual([true, true, false]);
  expect(await names(MAKER, 'aaaaaaaa')).toEqual([['f1', '1.zip'], ['f2', '2.zip']]);
});

test('a file the browser does not take is not kept', async () => {
  store.full = true;
  expect(await keepFile(MAKER, 'aaaaaaaa', 'f1', file('a.zip', 10))).toBe(false);
});

test.each([
  ['is too large', () => keepFile(MAKER, 'aaaaaaaa', 'f1', file('new.zip', 100_000_001))],
  ['is refused by the browser', () => {
    store.full = true;
    return keepFile(MAKER, 'aaaaaaaa', 'f1', file('new.zip', 10));
  }],
])('a file never comes back once one that %s took its place', async (_, replace) => {
  await keepFile(MAKER, 'aaaaaaaa', 'f1', file('old.zip', 10));
  await keepFile(MAKER, 'aaaaaaaa', 'f2', file('other.zip', 10));
  expect(await replace()).toBe(false);
  expect(await names(MAKER, 'aaaaaaaa')).toEqual([['f2', 'other.zip']]);
});

test('a file is not kept when it is not known what else there is, and the next one is', async () => {
  store.unread = true;
  expect(await keepFile(MAKER, 'aaaaaaaa', 'f1', file('a.zip', 10)).catch(String)).toBe(false);
  store.unread = false;
  expect(await names(MAKER, 'aaaaaaaa')).toEqual([]);
  expect(await keepFile(MAKER, 'aaaaaaaa', 'f1', file('a.zip', 10)).catch(String)).toBe(true);
  expect(await dropUnfinished(MAKER, 'aaaaaaaa')).toBe(true);
});

test('what stands between the files and is none is skipped', async () => {
  await keepDraft(MAKER, 'New/aaaaaaaa/f1', null);
  await keep(MAKER, 'aaaaaaaa/f2', 'a text');
  expect(await keepFile(MAKER, 'aaaaaaaa', 'f3', file('a.zip', 10)).catch(String)).toBe(true);
  expect(await names(MAKER, 'aaaaaaaa').catch(String)).toEqual([['f3', 'a.zip']]);
});

test('a file that is removed makes room again, also at once', async () => {
  await keepFile(MAKER, 'aaaaaaaa', 'f1', file('a.zip', 60_000_000));
  await keepFile(MAKER, 'aaaaaaaa', 'f2', file('b.zip', 40_000_000));
  const [dropped, added] = await Promise.all([dropFile(MAKER, 'aaaaaaaa', 'f1'), keepFile(MAKER, 'aaaaaaaa', 'f3', file('c.zip', 60_000_000))]);
  expect([dropped, added]).toEqual([true, true]);
  expect(await names(MAKER, 'aaaaaaaa')).toEqual([['f2', 'b.zip'], ['f3', 'c.zip']]);
});

test('removing one takes its files along, and nothing else', async () => {
  for (const [account, id] of [[MAKER, 'aaaaaaaa'], [MAKER, 'bbbbbbbb'], [OTHER, 'aaaaaaaa']] as const) {
    await keep(account, id, post(id));
    await keepFile(account, id, 'f1', file('a.zip', 10));
  }
  // One that is still on its way to the store goes too.
  const late = keepFile(MAKER, 'aaaaaaaa', 'f2', file('b.zip', 10));
  expect(await dropUnfinished(MAKER, 'aaaaaaaa')).toBe(true);
  await late;
  expect([...store.kept.keys()]).toEqual(['1:New/bbbbbbbb', '1:New/bbbbbbbb/f1', '2:New/aaaaaaaa', '2:New/aaaaaaaa/f1']);
});

/** Locks as a browser has them: held until the promise of the callback ends. */
function locks() {
  const held = new Set<string>();
  return {
    async request(name: string, { ifAvailable }: LockOptions, use: (lock: object | null) => unknown) {
      if (held.has(name)) return ifAvailable ? use(null) : new Promise(() => {});
      held.add(name);
      await use({ name });
      held.delete(name);
    },
  };
}

test('only one can have an unfinished post, until it lets go', async () => {
  vi.stubGlobal('navigator', { locks: locks() });
  const free = await claim('aaaaaaaa');
  expect(free).toBeTypeOf('function');
  expect(await claim('aaaaaaaa')).toBeNull();
  expect(await claim('bbbbbbbb')).toBeTypeOf('function');
  free!();
  await new Promise((done) => setTimeout(done));
  expect(await claim('aaaaaaaa')).toBeTypeOf('function');
});

test.each([
  ['has no locks', {}],
  ['refuses them', { locks: { request: async () => { throw new DOMException('no', 'SecurityError'); } } }],
])('a browser that %s always gives it', async (_, navigator) => {
  vi.stubGlobal('navigator', navigator);
  expect(await claim('aaaaaaaa')).toBeTypeOf('function');
  expect(await claim('aaaaaaaa')).toBeTypeOf('function');
});
