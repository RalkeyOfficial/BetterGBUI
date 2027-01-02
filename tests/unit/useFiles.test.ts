import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { effectScope, ref, shallowRef } from 'vue';
import type { UploadLimits } from '../../src/form/copy';
import { emptyValues, type Picture, type PostFile } from '../../src/form/values';
import { useFiles } from '../../src/ui/form/useFiles';
import { useUploads } from '../../src/ui/form/useUploads';

/** What the browser keeps, by the id, and how much that can be together. */
const kept = vi.hoisted(() => ({ files: new Map<string, File>(), most: Infinity, dropped: [] as string[] }));
vi.mock('../../src/form/unfinished', () => ({
  keepFile: async (_account: number, _draft: string, id: string, file: File) => {
    kept.files.delete(id);
    const fits = [...kept.files.values()].reduce((sum, { size }) => sum + size, file.size) <= kept.most;
    if (fits) kept.files.set(id, file);
    return fits;
  },
  dropFile: async (_account: number, _draft: string, id: string) => (kept.dropped.push(id), kept.files.delete(id)),
}));

interface Waiting<T> { file: File; signal?: AbortSignal; done: (made: T) => Promise<unknown>; fail: (why: string) => Promise<unknown> }
/** What is prepared and uploaded now, until the test answers. */
const work = vi.hoisted(() => ({ prepare: [] as unknown[], upload: [] as unknown[] }));
const preparing = work.prepare as Waiting<{ file: File; note: string }>[];
const uploading = work.upload as (Waiting<string> & { kind: string })[];
vi.mock('../../src/form/picture', async (original) => ({
  ...(await original<object>()),
  prepare: (file: File) => new Promise((resolve, reject) => preparing.push({ file, done: (made) => (resolve(made), flushPromises()), fail: (why) => (reject(new Error(why)), flushPromises()) })),
}));
vi.mock('../../src/form/upload', async (original) => {
  const send = (kind: string, answer: (given: string) => object) => (file: File, _token: string, signal: AbortSignal) =>
    new Promise((resolve, reject) => uploading.push({ kind, file, signal, done: (given) => (resolve(answer(given)), flushPromises()), fail: (why) => (reject(new Error(why)), flushPromises()) }));
  return { ...(await original<object>()), sendPicture: send('picture', (ticket) => ({ ticket })), sendFile: send('file', (row) => ({ row, receipt: `of ${row}` })) };
});

const PICTURES: UploadLimits = { token: 'd', slots: 4, bytes: 6_100_000, formats: ['jpg', 'jpeg', 'gif', 'png'], least: 2, size: { min: [400, 100], max: [2560, 2048] } };
const FILES: UploadLimits = { token: 'sdpid', slots: 3, bytes: 1000, formats: ['zip', 'rar', '7z'], least: 1 };
const LIMITS = { pictures: PICTURES, files: FILES };

const file = (name: string, size = 10, type = '') => new File([new Uint8Array(size)], name, { type });
const shot = (name: string, size = 10) => file(name, size, `image/${name.split('.').at(-1)}`);
const picture = (id: string, name: string, caption = ''): Picture => ({ id, name, caption });
const row = (id: string, name: string, more: Partial<PostFile> = {}): PostFile => ({ id, name, size: 10, about: '', version: '', ...more });

let scopes: ReturnType<typeof effectScope>[] = [];
function setup({ limits: given = LIMITS, pictures = [], files = [], lost: names = [], found = {} }: { limits?: typeof LIMITS | null; pictures?: Picture[]; files?: PostFile[]; lost?: string[]; found?: Record<string, File> } = {}) {
  const limits = shallowRef(given);
  const isLoading = ref(given === null);
  const values = ref({ ...emptyValues(), pictures, files });
  const lost = ref(names);
  const scope = effectScope();
  scopes.push(scope);
  const all = scope.run(() => useFiles({ account: 1, draft: 'aaaaaaaa', values, lost, found: new Map(Object.entries(found)), limits: () => limits.value, isLoading: () => isLoading.value, uploads: useUploads(() => limits.value, async () => Date.now()) }))!;
  const namesIn = (kind: 'pictures' | 'files') => values.value[kind].map((one) => one.name);
  return { ...all, limits, isLoading, values, lost, leave: () => scope.stop(), names: namesIn, idOf: (name: string) => [...values.value.pictures, ...values.value.files].find((one) => one.name === name)!.id };
}
const sent = () => uploading.map((one) => one.file.name);

const urls = { made: 0, open: new Map<string, Blob>() };
beforeEach(() => {
  Object.assign(kept, { files: new Map(), most: Infinity, dropped: [] });
  preparing.length = uploading.length = 0;
  urls.open.clear();
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    const url = `blob:${++urls.made}`;
    urls.open.set(url, blob as Blob);
    return url;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url) => void urls.open.delete(url));
});
afterEach(() => {
  scopes.forEach((scope) => scope.stop());
  scopes = [];
  vi.restoreAllMocks();
});

test('what was added together is sorted by name, and everything has its place before the form is there', async () => {
  const { choose, names, stateOf, idOf, limits, isBusy } = setup({ limits: null });
  choose('picture', ['10.png', 'b.png', '2.png', 'B.png', 'a.png', '1.png'].map((name) => shot(name)));
  choose('picture', [shot('0.png')]);
  expect(names('pictures')).toEqual(['1.png', '2.png', '10.png', 'a.png', 'b.png', 'B.png', '0.png']);
  await flushPromises();
  expect([preparing.length, stateOf(idOf('1.png')), isBusy.value]).toEqual([0, { at: 'preparing' }, false]);
  // One at a time, in the order on screen.
  limits.value = { ...LIMITS, pictures: { ...PICTURES, slots: 50 } };
  await flushPromises();
  expect(preparing.map((one) => one.file.name)).toEqual(['1.png']);
  expect(isBusy.value).toBe(true);
  await preparing[0]!.done({ file: preparing[0]!.file, note: '' });
  expect([preparing.map((one) => one.file.name), sent()]).toEqual([['1.png', '2.png'], ['1.png']]);
});

test('the short name comes first, whatever stands behind it in the others', () => {
  const { choose, names } = setup({ limits: null });
  choose('file', ['mod-1.2-small.zip', 'mod-1.2 (2).zip', 'mod-1.2.zip', 'mod-1.10.zip'].map((name) => file(name)));
  expect(names('files')).toEqual(['mod-1.2.zip', 'mod-1.2 (2).zip', 'mod-1.2-small.zip', 'mod-1.10.zip']);
});

test('what cannot be uploaded is named with the reason, and the others go on', async () => {
  const { choose, drop, names, refused } = setup();
  choose('file', [file('d.zip'), file('notes.txt'), file('empty.zip', 0), file('no ending'), file('big.zip', 1001), file('試作 "v2".ZIP'), file('c.rar')]);
  expect(names('files')).toEqual(['c.rar', 'd.zip', '試作 "v2".ZIP']);
  expect(refused.file).toEqual([
    'big.zip was not added. GameBanana takes files of at most 1 KB.',
    'empty.zip was not added. An empty file cannot be uploaded.',
    'no ending, notes.txt were not added. GameBanana only takes zip, rar and 7z here. Put it in a zip first.',
  ]);
  choose('file', [file('e.zip'), file('f.zip')]);
  expect(refused.file).toEqual(['e.zip, f.zip were not added. GameBanana takes at most 3 files.']);
  choose('picture', [shot('1.png'), file('a.zip'), shot('0.png', 0), file('2.JPG')]);
  expect(names('pictures')).toEqual(['1.png', '2.JPG']);
  expect(refused.picture).toEqual(['0.png was not added. An empty file cannot be uploaded.', 'a.zip was not added. This only takes pictures.']);
  drop([], ['My mod', 'other.zip']);
  expect(refused.file).toEqual(['My mod, other.zip were not added. A folder cannot be uploaded. Put it in a zip first.']);
});

test('what was added before the form was there is checked once it is, without losing its place', async () => {
  const { choose, names, limits, stateOf, idOf, remove, stuck } = setup({ limits: null });
  choose('file', ['a.txt', 'b.zip', 'c.zip', 'd.zip', 'e.zip'].map((name) => file(name)));
  expect(names('files')).toHaveLength(5);
  limits.value = LIMITS;
  await flushPromises();
  expect(stateOf(idOf('a.txt'))).toEqual({ at: 'refused', why: 'GameBanana only takes zip, rar and 7z here. Put it in a zip first.' });
  expect(stateOf(idOf('e.zip'))).toEqual({ at: 'refused', why: 'GameBanana takes at most 3 files.' });
  expect(stuck('file')).toBe('a.txt, e.zip cannot be uploaded. Choose something else or take it out.');
  expect(sent()).toEqual(['b.zip']);
  // Then there is room.
  remove(idOf('b.zip'));
  await flushPromises();
  expect(stateOf(idOf('e.zip'))).toEqual({ at: 'waiting' });
  await uploading[1]!.done('c');
  await uploading[2]!.done('d');
  expect(sent()).toEqual(['b.zip', 'c.zip', 'd.zip', 'e.zip']);
});

test('a converted picture keeps the name of the user, and is what is uploaded, kept and shown', async () => {
  const { choose, values, urlOf, stateOf, uploaded } = setup();
  const original = shot('My "best".webp');
  choose('picture', [original]);
  const { id } = values.value.pictures[0]!;
  await flushPromises();
  expect([kept.files.get(id), urls.open.get(urlOf(id))]).toEqual([original, original]);
  const end = uploaded();
  const made = shot('My "best".png');
  await preparing[0]!.done({ file: made, note: 'Converted from WebP to PNG' });
  expect(values.value.pictures).toEqual([{ id, name: 'My "best".webp', caption: '', note: 'Converted from WebP to PNG' }]);
  expect([uploading[0]!.file, kept.files.get(id), urls.open.get(urlOf(id)), urls.open.size]).toEqual([made, made, made, 1]);
  expect(stateOf(id)).toEqual({ at: 'busy', part: 0 });
  await uploading[0]!.done('ticket');
  expect(await end).toEqual({ pictures: new Map([[id, { ticket: 'ticket' }]]), files: new Map() });
});

test('a picture that cannot be prepared says why, and the next one goes on', async () => {
  const { choose, stateOf, idOf, stuck, uploaded } = setup();
  choose('picture', [shot('1.png'), shot('2.png')]);
  await flushPromises();
  const end = uploaded().catch((error: Error) => error.message);
  await preparing[0]!.fail('This picture is 300 x 300 px.');
  expect(stateOf(idOf('1.png'))).toEqual({ at: 'refused', why: 'This picture is 300 x 300 px.' });
  expect(stuck('picture')).toBe('1.png cannot be uploaded. Choose something else or take it out.');
  expect(await end).toBe(stuck('picture'));
  expect(preparing.map((one) => one.file.name)).toEqual(['1.png', '2.png']);
});

test('what is taken out stops, wherever it was, and leaves nothing behind', async () => {
  const { choose, remove, values, idOf, urlOf } = setup();
  choose('picture', [shot('1.png'), shot('2.png'), shot('3.png')]);
  choose('file', [file('a.zip'), file('b.zip')]);
  await flushPromises();
  await preparing[0]!.done({ file: preparing[0]!.file, note: '' });
  const ids = ['1.png', '2.png', 'a.zip'].map(idOf);
  ids.forEach(remove);
  await flushPromises();
  expect(uploading.slice(0, 2).map((one) => [one.file.name, one.signal!.aborted])).toEqual([['a.zip', true], ['1.png', true]]);
  expect(sent()).toEqual(['a.zip', '1.png', 'b.zip']);
  // It was being prepared.
  await preparing[1]!.done({ file: shot('2.png'), note: 'Made smaller' });
  expect(sent()).not.toContain('2.png');
  expect(preparing.map((one) => one.file.name)).toEqual(['1.png', '2.png', '3.png']);
  expect([kept.dropped.sort(), [...kept.files.values()].map((one) => one.name)]).toEqual([ids.sort(), ['3.png', 'b.zip']]);
  expect([...urls.open.keys()]).toEqual([urlOf(idOf('3.png'))]);
  // However it goes.
  values.value.files = [];
  await flushPromises();
  expect([uploading[2]!.signal!.aborted, kept.files.size]).toEqual([true, 1]);
});

test('going on uploads again what was kept, and names what was not', async () => {
  const { stateOf, lost, stuck, uploaded, values } = setup({
    pictures: [picture('p1', 'same.png', 'First'), picture('p2', 'same.png', 'Second'), { ...picture('p3', 'a.webp'), note: 'Converted from WebP to PNG' }],
    files: [row('f1', 'old.zip'), row('f2', 'gone.zip'), row('f3', 'mod.zip')],
    // The older one of `old.zip` could not be removed. Nothing says that `gone.zip` was not kept.
    lost: ['same.png', 'old.zip', 'removed before.zip'],
    found: { p2: shot('same.png'), p3: shot('a.png'), f1: file('older.zip'), f3: file('mod.zip') },
  });
  await flushPromises();
  expect(['p1', 'p2', 'p3', 'f1', 'f2', 'f3'].map((id) => stateOf(id).at)).toEqual(['missing', 'preparing', 'preparing', 'missing', 'missing', 'busy']);
  expect(lost.value).toEqual(['same.png', 'old.zip', 'gone.zip']);
  expect(stuck('file')).toBe('old.zip, gone.zip have to be chosen again.');
  expect(stuck('picture')).toBe('same.png has to be chosen again.');
  await expect(uploaded()).rejects.toThrow('old.zip, gone.zip have to be chosen again.');
  await preparing[0]!.done({ file: preparing[0]!.file, note: '' });
  await preparing[1]!.done({ file: preparing[1]!.file, note: '' });
  await uploading[1]!.done('t');
  expect(sent()).toEqual(['mod.zip', 'same.png', 'a.png']);
  expect(values.value.pictures[2]!.note).toBe('Converted from WebP to PNG');
});

test('a file that is chosen again goes back to its place, with everything that was typed about it', async () => {
  const { choose, replace, values, lost, stateOf, refused } = setup({
    pictures: [picture('p1', 'same.png', 'First'), picture('p2', 'same.png', 'Second'), picture('p3', 'b.png')],
    files: [row('f1', 'mod-1.2.zip', { about: 'All', version: '1.2' }), row('f2', 'extra-1.2.zip', { version: 'beta' }), row('f3', 'mod.zip')],
    lost: [],
    found: { p3: shot('b.png'), f3: file('mod.zip') },
  });
  await flushPromises();
  choose('picture', [shot('same.png'), shot('new.png')]);
  expect(values.value.pictures.map(({ name, caption }) => [name, caption])).toEqual([['same.png', 'First'], ['same.png', 'Second'], ['b.png', ''], ['new.png', '']]);
  const [first, second] = values.value.pictures;
  // Another id, so that what was kept under the old one never comes back.
  expect(first!.id).not.toBe('p1');
  expect([stateOf(first!.id).at, stateOf(second!.id).at]).toEqual(['preparing', 'missing']);
  replace('f1', file('mod-1.3.zip', 20));
  replace('f2', file('extra-1.3.zip'));
  replace('f3', file('notes.txt'));
  await flushPromises();
  expect(values.value.files.map(({ id: _, ...one }) => one)).toEqual([
    { name: 'mod-1.3.zip', size: 20, about: 'All', version: '1.3' },
    { name: 'extra-1.3.zip', size: 10, about: '', version: 'beta' },
    { name: 'mod.zip', size: 10, about: '', version: '' },
  ]);
  expect(refused.file).toEqual(['notes.txt was not added. GameBanana only takes zip, rar and 7z here. Put it in a zip first.']);
  expect([lost.value, kept.dropped]).toEqual([['same.png'], ['p1', 'f1', 'f2']]);
});

test('the version comes from the name of the file, and only fills in what is empty', () => {
  const { choose, values, guessed } = setup();
  choose('file', [file('readme.zip'), file('numbers-1.2.zip'), file('small v3.zip')]);
  expect(values.value.files.map((one) => one.version)).toEqual(['1.2', '', '3']);
  expect([values.value.version, guessed.value]).toEqual(['1.2', '1.2']);
  values.value.version = '2.0';
  choose('file', []);
  expect(values.value.version).toBe('2.0');
  const other = setup();
  other.values.value.version = '5';
  other.choose('file', [file('numbers-1.2.zip')]);
  expect([other.values.value.version, other.guessed.value]).toEqual(['5', '']);
});

test('what does not fit in the browser is said, until it fits or is gone', async () => {
  kept.most = 50;
  const { choose, lost, unkept, remove, idOf } = setup();
  choose('file', [file('big.zip', 90), file('small.zip')]);
  choose('picture', [shot('photo.png', 90)]);
  await flushPromises();
  expect([lost.value, unkept('file'), unkept('picture')]).toEqual([['photo.png', 'big.zip'], ['big.zip'], []]);
  // Smaller than what was chosen.
  await preparing[0]!.done({ file: shot('photo.png', 40), note: 'Made smaller' });
  expect([lost.value, unkept('picture')]).toEqual([['big.zip'], []]);
  remove(idOf('big.zip'));
  await flushPromises();
  expect(lost.value).toEqual([]);
});

test('posting gets what is on screen, and waits for what is still being prepared', async () => {
  const { choose, uploaded, values } = setup();
  choose('picture', [shot('1.png'), shot('2.png')]);
  choose('file', [file('a.zip')]);
  let end: unknown = null;
  void uploaded().then((done) => (end = done));
  await flushPromises();
  await uploading[0]!.done('row');
  await preparing[0]!.done({ file: preparing[0]!.file, note: '' });
  await uploading[1]!.done('t1');
  expect(end).toBeNull();
  await preparing[1]!.done({ file: preparing[1]!.file, note: '' });
  expect(end).toBeNull();
  await uploading[2]!.done('t2');
  const [one, two] = values.value.pictures.map(({ id }) => id);
  expect(end).toEqual({ pictures: new Map([[one, { ticket: 't1' }], [two, { ticket: 't2' }]]), files: new Map([[values.value.files[0]!.id, { row: 'row', receipt: 'of row' }]]) });
});

test('posting stops when an upload fails or the page is left, and a failed one can be tried again', async () => {
  const { choose, uploaded, stuck, again, idOf, isBusy, leave } = setup();
  choose('file', [file('a.zip')]);
  const end = uploaded().catch((error: Error) => error.message);
  await flushPromises();
  await uploading[0]!.fail('GameBanana gave no answer.');
  expect(await end).toBe('a.zip was not uploaded. Try again or take it out.');
  expect([stuck('file'), isBusy.value]).toEqual(['a.zip was not uploaded. Try again or take it out.', false]);
  again(idOf('a.zip'));
  expect([stuck('file'), isBusy.value]).toEqual(['', true]);
  const next = uploaded().catch((error: Error) => error.message);
  leave();
  expect(await next).toBe('The page was left.');
  expect(urls.open.size).toBe(0);
});

test('posting does not wait for what is taken out or replaced meanwhile', async () => {
  const { choose, uploaded, remove, replace, idOf } = setup();
  choose('file', [file('a.zip'), file('b.zip')]);
  const why = () => uploaded().then(() => 'posted', (error: Error) => error.message);
  const first = why();
  await flushPromises();
  remove(idOf('b.zip'));
  expect(await first).toBe('Something was taken out or replaced meanwhile. Try again.');
  const second = why();
  replace(idOf('a.zip'), file('c.zip'));
  expect(await second).toBe('Something was taken out or replaced meanwhile. Try again.');
  const third = why();
  await flushPromises();
  await uploading.find((one) => one.file.name === 'c.zip')!.done('row');
  expect(await third).toBe('posted');
});

test('posting waits for a form that is loading, and for nothing when there is none or the post is over', async () => {
  const { choose, uploaded, isLoading, limits, stop } = setup({ limits: null });
  choose('file', [file('a.zip')]);
  const why = () => uploaded().then(() => 'posted', (error: Error) => error.message);
  const NO_FORM = "GameBanana's form is not there, so nothing can be uploaded. Load it again first.";
  const first = why();
  isLoading.value = false;
  expect(await first).toBe(NO_FORM);
  expect(await why()).toBe(NO_FORM);
  isLoading.value = true;
  const second = why();
  limits.value = LIMITS;
  isLoading.value = false;
  await flushPromises();
  await uploading[0]!.done('row');
  expect(await second).toBe('posted');
  stop();
  expect(await why()).toBe('The page was left.');
});

test('what had no room is kept once there is', async () => {
  kept.most = 100;
  const { choose, remove, idOf, lost, unkept } = setup();
  choose('file', [file('a.zip', 90), file('b.zip', 60), file('c.zip', 50)]);
  await flushPromises();
  expect([unkept('file'), lost.value]).toEqual([['b.zip', 'c.zip'], ['b.zip', 'c.zip']]);
  remove(idOf('a.zip'));
  await flushPromises();
  expect([unkept('file'), lost.value, [...kept.files.values()].map((one) => one.name)]).toEqual([['c.zip'], ['c.zip'], ['b.zip']]);
});

test('a pasted picture never takes the place of a missing one, because all of them have the same name', async () => {
  const { choose, paste, values, went } = setup({ pictures: [picture('p1', 'image.png', 'Mine')], lost: ['image.png'] });
  paste([shot('image.png')]);
  expect(values.value.pictures.map(({ caption }) => caption)).toEqual(['Mine', '']);
  expect([values.value.pictures[0]!.id, went.value]).toEqual(['p1', [{ kind: 'picture', count: 1, refused: [] }]]);
  choose('picture', [shot('image.png')]);
  expect(values.value.pictures).toHaveLength(2);
  expect(values.value.pictures[0]!.id).not.toBe('p1');
});

test('a real file that is pasted takes the place of a missing one with its name', () => {
  const { paste, values } = setup({ pictures: [picture('p1', 'front.png', 'Mine')], lost: ['front.png'] });
  paste([shot('front.png')]);
  expect(values.value.pictures.map(({ caption }) => caption)).toEqual(['Mine']);
});

test('what is dropped goes to its own part, and the page knows where', () => {
  const { drop, names, went, choose } = setup();
  drop([file('mod.zip'), shot('2.png'), file('photo.webp'), shot('1.png'), file('notes.txt')], ['Textures']);
  expect([names('pictures'), names('files')]).toEqual([['1.png', '2.png', 'photo.webp'], ['mod.zip']]);
  expect(went.value).toEqual([
    { kind: 'picture', count: 3, refused: [] },
    { kind: 'file', count: 1, refused: ['Textures was not added. A folder cannot be uploaded. Put it in a zip first.', 'notes.txt was not added. GameBanana only takes zip, rar and 7z here. Put it in a zip first.'] },
  ]);
  choose('file', [file('b.zip')]);
  expect(went.value).toEqual([{ kind: 'file', count: 1, refused: [] }]);
});

test('nothing goes on or is kept once the post is gone', async () => {
  const { choose, stop } = setup();
  choose('picture', [shot('1.webp')]);
  choose('file', [file('a.zip')]);
  await flushPromises();
  stop();
  kept.files.clear();
  await preparing[0]!.done({ file: shot('1.png'), note: 'Converted' });
  expect([uploading[0]!.signal!.aborted, sent(), kept.files.size]).toEqual([true, ['a.zip'], 0]);
});
