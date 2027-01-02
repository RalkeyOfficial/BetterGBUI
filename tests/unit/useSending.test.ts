import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Sent, sendPost as realSend } from '../../src/form/send';
import type { Unfinished } from '../../src/form/unfinished';
import { readCopy } from '../../src/form/copy';
import { after } from '../../src/queries/changes';
import { type Form, startForm } from '../../src/ui/form/useForm';
import { type Sending, useSending } from '../../src/ui/form/useSending';
import { LEAST } from '../fixtures/filled.ts';
import { formPage } from './forms';

type Ask = Parameters<typeof realSend>[0];
type Row = { id: string; at: number; sent: boolean; post: Unfinished };
/** What the browser keeps, and what GameBanana answers once the test says so. */
const now = vi.hoisted(() => ({
  rows: new Map<string, unknown>(), isFull: false, isUnread: false,
  asks: [] as { values: string; rows: string; done: () => Promise<unknown> }[], opens: [] as ((copy: unknown) => void)[], answer: [] as ((sent: unknown) => void)[], stop: [] as ((why: unknown) => void)[], signals: [] as AbortSignal[],
  looks: [] as unknown[][], found: (() => null) as () => unknown,
  went: [] as string[], said: [] as string[], old: 0, told: [] as unknown[][],
}));
vi.mock('../../src/form/unfinished', () => ({
  keepUnfinished: async (_: number, id: string, post: unknown, at: number) => {
    const copy = JSON.parse(JSON.stringify(post));
    if (now.isFull) return false;
    now.rows.set(id, { id, at: at || 1, sent: at > 0, post: copy });
    return true;
  },
  readUnfinished: async () => {
    if (now.isUnread) throw new Error('no');
    return [...now.rows.values()];
  },
  dropUnfinished: async (_: number, id: string) => (now.rows.delete(id), true),
  keepFile: async () => true,
  dropFile: async () => true,
}));
vi.mock('../../src/form/send', () => ({
  sendPost: (ask: Ask, signal: AbortSignal) => {
    now.asks.push({ values: JSON.stringify(ask.values), rows: JSON.stringify([...now.rows.values()]), done: ask.done });
    now.signals.push(signal);
    return new Promise((done, fail) => (now.answer.push(done), now.stop.push(fail)));
  },
  findPost: async (...given: unknown[]) => (now.looks.push(JSON.parse(JSON.stringify(given))), now.found()),
}));
vi.mock('../../src/form/frame', async (original) => ({ ...(await original<object>()), openForm: () => new Promise((done) => now.opens.push(done)) }));
vi.mock('../../src/ui/account', async () => ({ account: (await import('vue')).shallowRef({ id: 1 }), reloadAccount: async () => {} }));
vi.mock('../../src/queries/changes', async (original) => ({ ...(await original<object>()), madeOld: async () => void now.old++ }));
vi.mock('../../src/queries/tabs', async (original) => ({ ...(await original<object>()), tellTabs: (old: unknown[][]) => now.told.push(old.map(([name]) => name)) }));
vi.mock('../../src/ui/post/toast', () => ({ say: (what: string) => now.said.push(what) }));
vi.mock('../../src/ui/views/router', async () => {
  const { shallowRef } = await import('vue');
  return { goTo: (to: string) => now.went.push(to), guardLeaving: () => () => {}, setAddress: () => {}, useAddress: () => shallowRef(new URL('https://gamebanana.com/mods/add?gameid=3')) };
});

const DRAFT = 'aaaaaaaa';
const game = { id: 3, name: 'Celeste', icon: '' };
/** A whole post without files, which are not what this is about. */
const values = () => ({ ...JSON.parse(JSON.stringify(LEAST)), title: 'Ellen', way: [{ id: 20, name: 'Skins', inside: 0 }], files: [], pictures: [] });
let page: VueWrapper;
let form: Form;
let sending: Sending;
async function open(more: Partial<Unfinished> = {}, sentAt = 0, isNew = false): Promise<void> {
  const post: Unfinished = { model: 'Mod', game, step: 7, values: values(), skipped: [], missing: [], ...more };
  if (!isNew) now.rows.set(DRAFT, { id: DRAFT, at: sentAt || 1, sent: sentAt > 0, post: JSON.parse(JSON.stringify(post)) });
  page = mount({ setup: () => ((form = startForm({ model: 'Mod', account: 1, draft: DRAFT, was: '', game, isOwn: true, found: isNew ? null : { post, sentAt, files: new Map() } })), (sending = useSending(form)), () => null) });
  if (isNew) form.values.value = post.values;
  form.copy.value = readCopy(formPage());
  form.opening.value = { is: 'ready' };
  // Files and pictures are GameBanana's to ask for, so here the list only has what the values lack besides them.
  await flushPromises();
}
const row = () => now.rows.get(DRAFT) as Row | undefined;
const answer = async (sent: Sent) => (now.answer.at(-1)!(sent), await flushPromises());
const click = async () => (void sending.post(), await flushPromises());

vi.mock('../../src/ui/form/parts', async (original) => {
  const real = await original<typeof import('../../src/ui/form/parts')>();
  return { ...real, missing: (...given: Parameters<typeof real.missing>) => real.missing(...given).filter((part) => part !== 'files' && part !== 'pics') };
});

beforeEach(() => {
  now.rows.clear();
  Object.assign(now, { isFull: false, isUnread: false, asks: [], opens: [], answer: [], stop: [], signals: [], looks: [], found: () => null, went: [], said: [], old: 0, told: [] });
});
afterEach(() => page.unmount());

test('a post goes out once, marked before that, and then opens', async () => {
  await open();
  void sending.post();
  void sending.post();
  await click();
  expect(sending.phase.value).toBe('sending');
  expect(now.asks).toHaveLength(1);
  const [{ sent, post }] = JSON.parse(now.asks[0]!.rows) as [Row];
  expect([sent, post.went]).toEqual([true, { at: expect.any(Number), titles: ['Ellen'], known: [], isPrivate: false }]);
  expect(Math.abs(post.went!.at - Date.now() / 1000)).toBeLessThan(5);
  expect(now.looks).toEqual([]);
  await answer({ is: 'posted', id: 9 });
  expect([row(), now.went, now.said, now.old]).toEqual([undefined, ['https://gamebanana.com/mods/9'], ['Posted'], 1]);
  // Other tabs have lists with it too.
  expect(now.told).toEqual([after.posted('Mod', 3, 1).map(([name]) => name)]);
  await click();
  expect(now.asks).toHaveLength(1);
});

test('with something missing nothing goes out, and the first one opens', async () => {
  await open({ values: { ...values(), title: '', port: '' } });
  await click();
  expect([now.asks.length, sending.outcome.value, form.target.value, sending.phase.value]).toEqual([0, { is: 'missing' }, { part: 'title' }, '']);
  expect(row()!.sent).toBe(false);
});

test('a refusal takes the mark away, and the next try looks first', async () => {
  await open();
  form.said.value = { Version: 'Old words.' };
  await click();
  expect(form.said.value).toEqual({});
  await answer({ is: 'refused', parts: { Name: 'Too rude.', Status: 'No.' }, rest: ['Slow down.'] });
  expect(sending.outcome.value).toEqual({ is: 'refused', parts: ['Name', 'Status'], rest: ['Slow down.'], at: 'title' });
  expect([form.said.value, form.target.value, form.sentAt.value]).toEqual([{ Name: 'Too rude.', Status: 'No.' }, { part: 'title' }, 0]);
  await form.settled();
  expect([row()!.sent, row()!.post.went!.titles]).toEqual([false, ['Ellen']]);
  form.values.value.title = 'Ellen 2';
  await click();
  expect(now.looks).toEqual([[1, 'Mod', ['Ellen', 'Ellen 2'], row()!.post.went!.at, [], null]]);
  expect(now.asks).toHaveLength(2);
});

test('a post that is there already is shown first, and another one is a click', async () => {
  await open({ went: { at: 50, titles: ['Ellen'], known: [], isPrivate: false } });
  now.found = () => ({ id: 7, sure: true });
  await click();
  expect([now.asks.length, sending.outcome.value, sending.phase.value]).toEqual([0, { is: 'found', id: 7, isBefore: true }, '']);
  now.found = () => null;
  void sending.isAnother(7);
  await flushPromises();
  expect(now.looks.at(-1)).toEqual([1, 'Mod', ['Ellen'], 50, [7], null]);
  expect(now.asks).toHaveLength(1);
  await form.settled();
  expect(row()!.post.went).toEqual({ at: 50, titles: ['Ellen'], known: [7], isPrivate: false });
});

test('without an answer it looks at once: found and sure is posted, not sure asks, none says so', async () => {
  await open();
  await click();
  now.found = () => ({ id: 9, sure: true });
  await answer({ is: 'unclear', said: '' });
  expect([row(), now.went, now.said]).toEqual([undefined, ['https://gamebanana.com/mods/9'], ['Posted']]);
  page.unmount();

  await open();
  await click();
  now.found = () => ({ id: 9, sure: false });
  await answer({ is: 'unclear', said: '' });
  expect([sending.outcome.value, row()!.sent]).toEqual([{ is: 'found', id: 9, isBefore: false }, true]);
  void sending.isAnother(9);
  await flushPromises();
  expect([sending.outcome.value, now.asks.length]).toEqual([{ is: 'unclear', said: '' }, 2]);
  page.unmount();

  await open();
  await click();
  const { at } = form.went.value!;
  now.found = () => null;
  await answer({ is: 'unclear', said: 'Woops' });
  expect([sending.outcome.value, sending.phase.value, row()!.sent]).toEqual([{ is: 'unclear', said: 'Woops' }, '', true]);
  expect(now.asks).toHaveLength(3);
  await click();
  expect([now.asks.length, form.went.value!.at, form.sentAt.value]).toEqual([4, at, at]);
  await answer({ is: 'refused', parts: { Name: 'Too rude.' }, rest: [] });
  // The first one can still be there.
  expect(form.sentAt.value).toBe(at);
});

test('when it cannot look, sending is a click of its own', async () => {
  await open({ went: { at: 50, titles: ['Ellen'], known: [], isPrivate: false } });
  now.found = () => { throw new Error('down'); };
  await click();
  expect([now.asks.length, sending.outcome.value]).toEqual([0, { is: 'unseen', said: '' }]);
  await click();
  expect(now.asks).toHaveLength(0);
  void sending.lookAgain();
  await flushPromises();
  expect([now.asks.length, sending.outcome.value]).toEqual([0, { is: 'unseen', said: '' }]);
  void sending.postAnyway();
  await flushPromises();
  expect(now.asks).toHaveLength(1);
});

test('a draft without an answer looks when it is opened, and Post says so before it sends anything', async () => {
  now.found = () => ({ id: 7, sure: true });
  await open({ went: { at: 50, titles: ['Ellen'], known: [], isPrivate: false } }, 50);
  // Nothing is removed without a click, because it can be another post.
  expect([sending.outcome.value, now.went, row()!.sent]).toEqual([{ is: 'found', id: 7, isBefore: false }, [], true]);
  await sending.isThis(7);
  expect([row(), now.went, now.said]).toEqual([undefined, ['https://gamebanana.com/mods/7'], ['Posted']]);
  page.unmount();

  let tell = (_: null) => {};
  now.found = () => new Promise((done) => (tell = done));
  await open({}, 50);
  expect([sending.outcome.value, now.looks.at(-1)]).toEqual([null, [1, 'Mod', ['Ellen'], 50, [], null]]);
  now.found = () => null;
  await click();
  expect([now.asks.length, sending.outcome.value]).toEqual([0, { is: 'unclear', said: '' }]);
  tell(null);
  await click();
  expect(now.asks).toHaveLength(1);
});

test.each([
  ['account', 0, false],
  ['strange', 0, false],
  ['failed', 0, false],
  ['login', 0, true],
  ['failed', 50, true],
] as const)('stopped by %s with the mark at %i leaves the mark as it was', async (why, sentAt, looksNext) => {
  await open(sentAt ? { went: { at: 50, titles: ['Ellen'], known: [], isPrivate: false } } : {}, sentAt);
  await click();
  const before = now.looks.length;
  await answer({ is: 'stopped', why, said: 'Because.' });
  await form.settled();
  expect([sending.outcome.value, row()!.sent, row()!.at === 50, form.values.value.title]).toEqual([{ is: 'stopped', why, said: 'Because.' }, sentAt > 0, sentAt > 0, 'Ellen']);
  await click();
  expect([now.looks.length > before, now.asks.length]).toEqual([looksNext, 2]);
});

test('it waits for pictures in a text, and a wait can be stopped', async () => {
  await open();
  form.pictures.states.body.busy = 1;
  await click();
  expect([sending.phase.value, now.asks.length, form.sentAt.value]).toEqual(['uploads', 0, 0]);
  expect(form.whyStay()).toBe('Your post waits for its uploads, and it does not go out when you leave.');
  sending.cancel();
  form.pictures.states.body.busy = 0;
  await flushPromises();
  expect([sending.phase.value, now.asks.length]).toEqual(['', 0]);

  form.pictures.states.body.busy = 1;
  await click();
  sending.cancel();
  await click();
  form.pictures.states.body.busy = 0;
  await flushPromises();
  expect([sending.phase.value, now.asks.length]).toEqual(['sending', 1]);
  expect(form.whyStay()).toBe('Your post is on its way to GameBanana. When you leave now, you do not see whether it worked.');
  // It is too late for that now.
  sending.cancel();
  expect(sending.phase.value).toBe('sending');
});

test('a picture that is refused while it waits stops it', async () => {
  await open();
  form.pictures.states.body.busy = 1;
  await click();
  form.pictures.states.body.refused.push('a.png was not added.');
  form.pictures.states.body.busy = 0;
  await flushPromises();
  expect([sending.phase.value, now.asks.length, sending.outcome.value, form.target.value]).toEqual(['', 0, { is: 'unready', said: 'a.png was not added.' }, { part: 'body' }]);
  await click();
  expect(now.asks).toHaveLength(1);
});

test('a browser that keeps nothing does not stop it, and one that only loses the mark does', async () => {
  now.isFull = now.isUnread = true;
  await open({}, 0, true);
  await click();
  expect(now.asks).toHaveLength(1);
  page.unmount();

  Object.assign(now, { isFull: false, isUnread: false });
  await open();
  now.isFull = true;
  await click();
  expect([now.asks.length, sending.outcome.value, form.sentAt.value, form.went.value]).toEqual([1, { is: 'unkept' }, 0, null]);
  void sending.postAnyway();
  await flushPromises();
  expect(now.asks).toHaveLength(2);
});

test('a browser that cannot say whether it has the mark does not send it without a click', async () => {
  await open();
  now.isFull = now.isUnread = true;
  await click();
  expect([now.asks.length, sending.outcome.value, form.sentAt.value, form.went.value]).toEqual([0, { is: 'unkept' }, 0, null]);
  void sending.postAnyway();
  await flushPromises();
  expect(now.asks).toHaveLength(1);
  page.unmount();

  // It was kept since this page was opened.
  Object.assign(now, { isFull: false, isUnread: false });
  await open({}, 0, true);
  await form.settled();
  now.isFull = now.isUnread = true;
  await click();
  expect([now.asks.length, sending.outcome.value]).toEqual([1, { is: 'unkept' }]);
});

test('a mark without the title it goes out with now is not enough', async () => {
  await open({ went: { at: 50, titles: ['Ellen'], known: [], isPrivate: false } }, 50);
  form.values.value.title = 'Ellen 2';
  await form.settled();
  now.isFull = true;
  await click();
  expect([now.asks.length, sending.outcome.value, form.went.value!.titles, form.sentAt.value]).toEqual([0, { is: 'unkept' }, ['Ellen'], 50]);
});

test('a post of an earlier try is never taken for this one, so what was changed since stays', async () => {
  await open();
  await click();
  await answer({ is: 'unclear', said: '' });
  const first = form.went.value!.at;
  form.values.value.body = '<p>Much better words</p>';
  await click();
  expect(now.asks).toHaveLength(2);
  // The post of the first try shows up, with a time that is as good as that of the second one.
  now.found = () => ({ id: 7, sure: now.looks.at(-1)![5] !== null });
  await answer({ is: 'unclear', said: '' });
  await form.settled();
  expect(now.looks.at(-1)!.slice(3)).toEqual([first, [], null]);
  expect([sending.outcome.value, now.went, row()!.post.values.body]).toEqual([{ is: 'found', id: 7, isBefore: false }, [], '<p>Much better words</p>']);
});

test('after a refusal only a post from the last click on is surely this one', async () => {
  await open({ went: { at: 50, titles: ['Ellen'], known: [], isPrivate: false } });
  await click();
  await answer({ is: 'unclear', said: '' });
  const [, , , since, , from] = now.looks.at(-1)!;
  expect(since).toBe(50);
  expect(Math.abs(Number(from) - Date.now() / 1000)).toBeLessThan(5);
});

test('nothing goes out before the form is there, because nobody saw who can see the post', async () => {
  await open();
  const form1 = form.copy.value;
  form.copy.value = null;
  await click();
  expect([now.asks.length, sending.phase.value, sending.outcome.value]).toEqual([0, '', null]);
  form.copy.value = form1;
  await click();
  expect(now.asks).toHaveLength(1);
});

test('only what was refused while it waited stops it, in whatever text it is', async () => {
  await open();
  form.pictures.states.notes.refused.push('old.png was not added.');
  form.pictures.states.body.busy = 1;
  await click();
  form.pictures.states.body.refused.push('new.png was not added.');
  form.pictures.states.body.busy = 0;
  await flushPromises();
  expect([sending.outcome.value, form.target.value]).toEqual([{ is: 'unready', said: 'new.png was not added.' }, { part: 'body' }]);
});

test('who can see it opens when only that was refused', async () => {
  await open();
  await click();
  await answer({ is: 'refused', parts: { Status: 'No.' }, rest: [] });
  expect(form.target.value).toEqual({ part: 'Status' });
});

test('without a choice of who can see it, the message about that gets the focus', async () => {
  await open();
  const all = form.copy.value!;
  form.copy.value = { ...all, parts: all.parts.map((one) => (one.id === 'Status' ? { ...one, locked: true } : one)) };
  await click();
  await answer({ is: 'refused', parts: { Status: 'Not yet.' }, rest: [] });
  expect([sending.outcome.value, form.target.value]).toEqual([{ is: 'refused', parts: ['Status'], rest: [], at: '' }, null]);
});

test('what another tab noted down about sending it stays, also when this one posts it anyway', async () => {
  await open();
  const went = { at: 50, titles: ['Ellen', 'Her'], known: [4], isPrivate: true };
  now.rows.set(DRAFT, { ...row()!, at: 60, sent: true, post: { ...row()!.post, went } });
  await click();
  expect([now.asks.length, sending.outcome.value, form.sentAt.value, form.went.value]).toEqual([0, { is: 'elsewhere' }, 60, went]);
  await form.settled();
  expect([row()!.sent, row()!.at, row()!.post.went]).toEqual([true, 60, went]);
  // It can be there by now.
  now.found = () => ({ id: 7, sure: true });
  await sending.postAnyway();
  expect([now.looks, now.asks.length, sending.outcome.value]).toEqual([[[1, 'Mod', ['Ellen', 'Her'], 50, [4], null]], 0, { is: 'found', id: 7, isBefore: true }]);
  now.found = () => null;
  void sending.isAnother(7);
  await flushPromises();
  await answer({ is: 'refused', parts: { Name: 'Too rude.' }, rest: [] });
  await form.settled();
  expect([now.asks.length, row()!.sent, row()!.at, row()!.post.went]).toEqual([1, true, 60, { ...went, known: [4, 7] }]);
});

test('a draft that another tab posted or removed is not sent without a click', async () => {
  await open();
  now.rows.delete(DRAFT);
  await click();
  expect([now.asks.length, sending.outcome.value]).toEqual([0, { is: 'elsewhere' }]);
  page.unmount();

  await open();
  Object.assign(row()!, { sent: true });
  await click();
  expect([now.asks.length, sending.outcome.value]).toEqual([0, { is: 'elsewhere' }]);
  void sending.postAnyway();
  await flushPromises();
  expect(now.asks).toHaveLength(1);
});

test('leaving while it is on its way stops it, and the mark stays', async () => {
  await open();
  await click();
  expect(now.signals[0]!.aborted).toBe(false);
  page.unmount();
  expect(now.signals[0]!.aborted).toBe(true);
  now.stop[0]!(now.signals[0]!.reason);
  await flushPromises();
  expect([row()!.sent, now.went, now.asks.length]).toEqual([true, [], 1]);
});

test('a post that is there after all does not take someone who left anywhere', async () => {
  await open();
  await click();
  page.unmount();
  await answer({ is: 'posted', id: 9 });
  expect([row(), now.went, now.said]).toEqual([undefined, [], []]);
});

test('whether it ever went out as private is kept', async () => {
  await open({ values: { ...values(), plain: { Status: '2' } } });
  await click();
  await answer({ is: 'unclear', said: '' });
  form.values.value.plain = {};
  await click();
  expect(form.went.value!.isPrivate).toBe(true);
});

test('files that GameBanana refused are uploaded again when they are from a form of long ago, and nothing is posted by that', async () => {
  const start = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(start);
  const given: number[] = [];
  vi.stubGlobal('fetch', async () => (given.push(given.length + 1), new Response(JSON.stringify({ files: [{ _idFileRow: given.length, _sUploadReceiptId: `r${given.length}` }] }))));
  await open();
  form.attached.choose('file', [new File(['x'], 'mod.zip')]);
  await flushPromises();
  const { id } = form.values.value.files[0]!;
  const receipts = async () => JSON.parse(JSON.stringify([...((await now.asks.at(-1)!.done()) as { files: Map<string, object> }).files.values()]));
  await click();
  expect(await receipts()).toEqual([{ row: '1', receipt: 'r1' }]);
  // Nothing is uploaded again for another reason.
  await answer({ is: 'refused', parts: { Files: 'Too many.' }, rest: [] });
  expect([given.length, form.attached.stateOf(id)]).toEqual([1, { at: 'done' }]);
  await click();
  clock.mockReturnValue(start + 31 * 60_000);
  await answer({ is: 'refused', parts: { Name: 'Too rude.' }, rest: [] });
  expect(given).toHaveLength(1);
  await click();
  await answer({ is: 'refused', parts: { Files: 'The receipt is not valid.' }, rest: [] });
  expect([now.opens.length, form.attached.stateOf(id).at, sending.phase.value]).toEqual([2, 'busy', '']);
  now.opens[1]!(readCopy(formPage()));
  await flushPromises();
  expect([given.length, form.attached.stateOf(id), now.asks.length, sending.phase.value]).toEqual([2, { at: 'done' }, 3, '']);
  await click();
  expect(now.asks).toHaveLength(4);
  expect(await receipts()).toEqual([{ row: '2', receipt: 'r2' }]);
  clock.mockRestore();
  vi.unstubAllGlobals();
});
