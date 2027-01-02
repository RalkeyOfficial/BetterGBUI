import { flushPromises } from '@vue/test-utils';
import { effectScope, nextTick, shallowRef } from 'vue';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { UploadLimits } from '../../src/form/copy';
import { useUploads } from '../../src/ui/form/useUploads';

const limit = (token: string): UploadLimits => ({ token, slots: 50, bytes: 1e9, formats: [], least: 1 });
const LIMITS = { pictures: limit('for-pictures'), files: limit('for-files') };

interface Open { name: string; token: string; range: string | null; signal: AbortSignal; answer(body: object): void; fail(): void }
/** What is being uploaded now or was before, answered when the test wants. */
let asked: Open[] = [];
let scopes: ReturnType<typeof effectScope>[] = [];

beforeEach(() => {
  asked = [];
  vi.stubGlobal('fetch', (_: string, init: RequestInit) => new Promise<Response>((resolve, reject) => {
    const form = init.body as FormData;
    init.signal!.addEventListener('abort', () => reject(init.signal!.reason));
    asked.push({
      name: (form.get('files[]') as File).name,
      token: String(form.get('d') ?? form.get('sdpid')),
      range: new Headers(init.headers).get('content-range'),
      signal: init.signal!,
      answer: (body) => resolve(new Response(JSON.stringify({ files: [body] }))),
      fail: () => reject(new TypeError('Failed to fetch')),
    });
  }));
});
afterEach(() => {
  scopes.forEach((scope) => scope.stop());
  scopes = [];
  vi.unstubAllGlobals();
});

function setup(given: typeof LIMITS | null = LIMITS, freshen = async () => Date.now()) {
  const limits = shallowRef(given);
  const scope = effectScope();
  scopes.push(scope);
  return { limits, leave: () => scope.stop(), ...scope.run(() => useUploads(() => limits.value, freshen))! };
}
const file = (name: string, size = 10) => new File([new Uint8Array(size)], name);
const names = () => asked.map((one) => one.name);
const last = () => asked.at(-1)!;
async function ticket(id: string) {
  last().answer({ _sTicketId: id, _sFile: 'x.png' });
  await flushPromises();
}

test('pictures go one after the other, whatever happens to one of them', async () => {
  const { add, remove, again, stateOf, settle } = setup();
  add('picture', 'a', file('slow.png'));
  add('picture', 'b', file('removed.png'));
  add('picture', 'c', file('fails.png'));
  add('picture', 'd', file('last.png'));
  await flushPromises();
  expect(names()).toEqual(['slow.png']);
  expect([stateOf('a'), stateOf('b')]).toEqual([{ at: 'busy', part: 0 }, { at: 'waiting' }]);
  remove('b');
  await ticket('t-a');
  expect(stateOf('a')).toEqual({ at: 'done' });
  expect(names()).toEqual(['slow.png', 'fails.png']);
  last().answer({ error: 'Too strange' });
  await flushPromises();
  expect(stateOf('c')).toEqual({ at: 'failed', why: 'GameBanana did not take it: Too strange' });
  expect(last().name).toBe('last.png');
  await ticket('t-d');
  expect(stateOf('d')).toEqual({ at: 'done' });
  again('c');
  await flushPromises();
  expect(stateOf('c')).toEqual({ at: 'busy', part: 0 });
  await ticket('t-c');
  expect(names()).toEqual(['slow.png', 'fails.png', 'last.png', 'fails.png']);
  expect((await settle(['d', 'c', 'a'])).pictures).toEqual(new Map([['d', { ticket: 't-d' }], ['c', { ticket: 't-c' }], ['a', { ticket: 't-a' }]]));
});

test('a connection that fails twice fails the picture, and the next one goes on', async () => {
  const { add, stateOf } = setup();
  add('picture', 'a', file('a.png'));
  add('picture', 'b', file('b.png'));
  await flushPromises();
  last().fail();
  await flushPromises();
  expect([names(), stateOf('a')]).toEqual([['a.png', 'a.png'], { at: 'busy', part: 0 }]);
  last().fail();
  await flushPromises();
  expect(stateOf('a')).toEqual({ at: 'failed', why: 'GameBanana gave no answer. Try again in a moment.' });
  expect(names()).toEqual(['a.png', 'a.png', 'b.png']);
});

test('removing the one that is busy stops its request and starts the next', async () => {
  const { add, remove, stateOf } = setup();
  add('picture', 'a', file('a.png'));
  add('picture', 'b', file('b.png'));
  await flushPromises();
  remove('a');
  await flushPromises();
  expect(asked[0]!.signal.aborted).toBe(true);
  expect(names()).toEqual(['a.png', 'b.png']);
  await ticket('t-b');
  expect(stateOf('b')).toEqual({ at: 'done' });
});

test('a large file does not hold up the pictures, and each kind has its own token', async () => {
  const { add, stateOf, settle } = setup();
  add('file', 'f', file('large.zip', 2 * 1_048_576));
  add('file', 'g', file('small.zip'));
  add('picture', 'p', file('p.png'));
  await vi.waitFor(() => expect(asked).toHaveLength(2));
  expect(asked.map((one) => [one.name, one.token]).sort()).toEqual([['large.zip', 'for-files'], ['p.png', 'for-pictures']]);
  asked.find((one) => one.name === 'large.zip')!.answer({});
  await vi.waitFor(() => expect(asked).toHaveLength(3));
  expect(stateOf('f')).toEqual({ at: 'busy', part: 0.5 });
  expect(last().range).toBe('bytes 1048576-2097151/2097152');
  last().answer({ _idFileRow: 5, _sUploadReceiptId: 'r-5' });
  await vi.waitFor(() => expect(last().name).toBe('small.zip'));
  expect((await settle(['f'])).files).toEqual(new Map([['f', { row: '5', receipt: 'r-5' }]]));
});

test('two files with the same name keep what each of them got', async () => {
  const { add, settle } = setup();
  add('picture', 'one', file('same.png'));
  add('picture', 'two', file('same.png'));
  await flushPromises();
  await ticket('first');
  await ticket('second');
  expect([...(await settle(['one', 'two'])).pictures]).toEqual([['one', { ticket: 'first' }], ['two', { ticket: 'second' }]]);
});

test('an empty file is refused, and the next one goes on', async () => {
  const { add, stateOf } = setup();
  add('file', 'a', file('empty.zip', 0));
  add('file', 'b', file('b.zip'));
  await flushPromises();
  expect(stateOf('a')).toEqual({ at: 'failed', why: 'This file is empty.' });
  expect(names()).toEqual(['b.zip']);
});

test('nothing is sent until the form of GameBanana is there', async () => {
  const { add, limits, stateOf } = setup(null);
  add('picture', 'a', file('a.png'));
  await flushPromises();
  expect([asked.length, stateOf('a')]).toEqual([0, { at: 'waiting' }]);
  limits.value = LIMITS;
  await nextTick();
  await flushPromises();
  expect(last().token).toBe('for-pictures');
  // The form was read again in the meantime.
  limits.value = { ...LIMITS, pictures: limit('newer') };
  add('picture', 'b', file('b.png'));
  await ticket('t');
  expect(last()).toMatchObject({ name: 'b.png', token: 'newer' });
});

test('waiting for some of them does not wait for the others', async () => {
  const { add, settle } = setup();
  add('picture', 'a', file('a.png'));
  add('picture', 'b', file('b.png'));
  const done = vi.fn();
  void settle(['a']).then(done);
  await flushPromises();
  expect(done).not.toHaveBeenCalled();
  await ticket('t-a');
  expect(done).toHaveBeenCalledWith({ pictures: new Map([['a', { ticket: 't-a' }]]), files: new Map() });
  expect(await settle([])).toEqual({ pictures: new Map(), files: new Map() });
});

test('waiting ends when one fails, is removed or was never there', async () => {
  const { add, remove, settle } = setup();
  add('picture', 'a', file('a.png'));
  add('picture', 'b', file('b.png'));
  await flushPromises();
  const failing = expect(settle(['b', 'a'])).rejects.toThrow('a.png was not uploaded. GameBanana did not take it: No');
  last().answer({ error: 'No' });
  await failing;
  await expect(settle(['a'])).rejects.toThrow('a.png was not uploaded.');
  const removed = expect(settle(['b'])).rejects.toThrow('Something to upload was removed.');
  remove('b');
  await removed;
  await expect(settle(['never'])).rejects.toThrow('Something to upload was removed.');
});

test('another file in the same place counts, and not the one before it', async () => {
  const { add, settle, stateOf } = setup();
  add('picture', 'a', file('old.png'));
  await flushPromises();
  const old = last();
  add('picture', 'a', file('new.png'));
  await flushPromises();
  expect(old.signal.aborted).toBe(true);
  old.answer({ _sTicketId: 'old' });
  await flushPromises();
  expect(stateOf('a')).toEqual({ at: 'busy', part: 0 });
  await ticket('new');
  expect((await settle(['a'])).pictures.get('a')).toEqual({ ticket: 'new' });
});

test('leaving the page stops everything', async () => {
  const { add, settle, leave } = setup();
  add('picture', 'a', file('a.png'));
  add('picture', 'b', file('b.png'));
  await flushPromises();
  const waiting = expect(settle(['a', 'b'])).rejects.toThrow('Something to upload was removed.');
  leave();
  await waiting;
  await flushPromises();
  expect([asked.length, last().signal.aborted]).toEqual([1, true]);
});

test('each upload begins with a form that is not too old, and fails when there is none', async () => {
  const freshen = vi.fn(async () => Date.now());
  const { add, again, remove, limits, stateOf } = setup(LIMITS, freshen);
  let give!: (at: number) => void;
  freshen.mockImplementationOnce(() => new Promise((done) => (give = done)));
  add('picture', 'a', file('a.png'));
  await flushPromises();
  expect([asked.length, stateOf('a')]).toEqual([0, { at: 'busy', part: 0 }]);
  limits.value = { ...LIMITS, pictures: limit('newer') };
  give(Date.now());
  await flushPromises();
  expect(last()).toMatchObject({ name: 'a.png', token: 'newer' });
  freshen.mockRejectedValueOnce(new Error('No form.'));
  for (const name of ['b', 'c', 'd']) add('picture', name, file(`${name}.png`));
  await ticket('t-a');
  // The others do not each ask for it in vain.
  expect([asked.length, stateOf('b'), stateOf('c'), freshen.mock.calls.length]).toEqual([1, { at: 'failed', why: 'No form.' }, { at: 'waiting' }, 2]);
  freshen.mockRejectedValueOnce(new Error('No form.'));
  remove('b');
  await flushPromises();
  expect([asked.length, stateOf('c'), stateOf('d')]).toEqual([1, { at: 'failed', why: 'No form.' }, { at: 'waiting' }]);
  // What was taken out meanwhile is not sent.
  freshen.mockImplementationOnce(() => new Promise((done) => (give = done)));
  again('c');
  remove('c');
  give(Date.now());
  await flushPromises();
  await ticket('t-d');
  expect([names(), stateOf('d')]).toEqual([['a.png', 'd.png'], { at: 'done' }]);
});

test('only what was uploaded with a form that is too old by now goes again', async () => {
  const start = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(start);
  const { add, renew, settle, stateOf } = setup();
  add('picture', 'a', file('a.png'));
  await flushPromises();
  await ticket('old');
  clock.mockReturnValue(start + 20 * 60_000);
  add('picture', 'b', file('b.png'));
  await flushPromises();
  await ticket('t-b');
  renew('picture');
  await flushPromises();
  expect(asked).toHaveLength(2);
  clock.mockReturnValue(start + 31 * 60_000);
  renew('file');
  await flushPromises();
  expect(asked).toHaveLength(2);
  renew('picture');
  await flushPromises();
  expect([names(), stateOf('a'), stateOf('b')]).toEqual([['a.png', 'b.png', 'a.png'], { at: 'busy', part: 0 }, { at: 'done' }]);
  await ticket('new');
  expect((await settle(['a', 'b'])).pictures).toEqual(new Map([['a', { ticket: 'new' }], ['b', { ticket: 't-b' }]]));
  clock.mockRestore();
});
