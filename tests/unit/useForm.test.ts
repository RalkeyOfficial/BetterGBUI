import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { nextTick } from 'vue';
import { type Form, startForm } from '../../src/ui/form/useForm';
import { type FormCopy, readCopy } from '../../src/form/copy';
import { formPage } from './forms';

const store = vi.hoisted(() => ({ isFull: false, kept: [] as { title: string }[], most: Infinity, files: [] as string[] }));
vi.mock('../../src/form/unfinished', () => ({
  keepUnfinished: async (_account: number, _draft: string, post: { values: { title: string } }) => {
    const { title } = post.values;
    await new Promise((done) => setTimeout(done));
    if (!store.isFull) store.kept.push({ title });
    return !store.isFull;
  },
  dropUnfinished: async () => true,
  keepFile: async (_account: number, _draft: string, _id: string, { name, size }: File) => size <= store.most && store.files.push(name) > 0,
  dropFile: async () => true,
}));
/** GameBanana's form each time it was asked for, until the test answers. */
const opens = vi.hoisted(() => [] as { done: (copy: FormCopy) => void; fail: (why: Error) => void }[]);
vi.mock('../../src/form/frame', async (original) => ({ ...(await original<object>()), openForm: (_slug: string, _game: number, signal: AbortSignal) => new Promise((done, fail) => {
  opens.push({ done, fail });
  signal.addEventListener('abort', () => fail(signal.reason));
}) }));
vi.mock('../../src/ui/account', async () => ({ account: (await import('vue')).shallowRef({ id: 1 }), reloadAccount: async () => {} }));

/** Pictures that are on their way, until the test answers. */
const sent = vi.hoisted(() => [] as { name: string; done: (given: { url: string }) => void; fail: (why: Error) => void }[]);
vi.mock('../../src/api/writing', () => ({ uploadPicture: ({ name }: File) => new Promise((done, fail) => sent.push({ name, done, fail })) }));

let page: VueWrapper;
let form: Form;
beforeEach(() => {
  store.isFull = false;
  store.kept = [];
  store.most = Infinity;
  store.files = [];
  opens.length = 0;
  const begin = { model: 'Mod', account: 1, draft: 'aaaaaaaa', was: '', game: { id: 3, name: 'Celeste', icon: '' }, isOwn: true, found: null };
  page = mount({ setup: () => ((form = startForm(begin)), () => null) });
});
afterEach(() => {
  page.unmount();
  vi.restoreAllMocks();
});

test('it can be waited for until everything up to now is kept', async () => {
  expect(await form.settled()).toBe(true);
  expect(store.kept).toEqual([]);
  form.values.value.title = 'One';
  form.values.value.title = 'Two';
  expect(await form.settled()).toBe(true);
  expect(store.kept).toEqual([{ title: 'Two' }]);
  store.isFull = true;
  form.values.value.title = 'Three';
  expect(await form.settled()).toBe(false);
  store.isFull = false;
  form.values.value.title = 'Four';
  expect(await form.settled()).toBe(true);
  expect(store.kept.at(-1)).toEqual({ title: 'Four' });
});

test('what GameBanana said about a part goes away when that part changes, and only then', async () => {
  const all = { Name: 'Too long.', WhoIsTheCreator: 'Not you.', CommentsMode: 'No.', License: 'Which one?', Mood: 'Cheer up.' };
  form.values.value.title = 'One';
  form.said.value = { ...all };
  form.step.value = 3;
  form.values.value.body = '<p>Text</p>';
  form.values.value.plain.Jam = '21';
  await nextTick();
  expect(form.said.value).toEqual(all);
  const left = async () => (await nextTick(), Object.keys(form.said.value));
  form.values.value.title = 'Two';
  expect(await left()).toEqual(['WhoIsTheCreator', 'CommentsMode', 'License', 'Mood']);
  // The same part to us, with two of GameBanana behind it.
  form.values.value.credits.push({ id: 'h', name: 'Key Authors', people: [] });
  expect(await left()).toEqual(['CommentsMode', 'License', 'Mood']);
  form.values.value.plain.CommentsMode = 'locked';
  form.values.value.license.rights[0] = 'yes';
  expect(await left()).toEqual(['Mood']);
  delete form.values.value.plain.Mood;
  expect(await left()).toEqual(['Mood']);
  form.values.value.plain.Mood = '1';
  expect(await left()).toEqual([]);
  // Another message about the same part is there until the next change.
  form.said.value = { Name: 'Still too long.' };
  expect(await left()).toEqual(['Name']);
  form.values.value.title = 'Three';
  expect(await left()).toEqual([]);
});

test('leaving is only a problem when something was filled in that is not kept', async () => {
  const LOST = 'This browser keeps nothing for GameBanana, so what you filled in is gone when you leave.';
  const isStopped = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  const go = vi.fn();
  expect([form.whyStay(), isStopped(), form.mayLeave(go)]).toEqual(['', false, true]);
  form.values.value.title = 'One';
  await form.settled();
  await nextTick();
  expect([form.whyStay(), isStopped(), form.mayLeave(go), form.leaving.value]).toEqual(['', false, true, null]);
  store.isFull = true;
  form.values.value.title = 'Two';
  await form.settled();
  await nextTick();
  expect([form.whyStay(), isStopped(), form.mayLeave(go)]).toEqual([LOST, true, false]);
  expect(form.leaving.value).toMatchObject({ why: LOST });
  form.leaving.value = null;
  expect([go.mock.calls.length, isStopped()]).toEqual([0, true]);
  form.values.value.title = '';
  await nextTick();
  expect([form.whyStay(), isStopped()]).toEqual(['', false]);
  form.values.value.title = 'Three';
  await nextTick();
  expect(isStopped()).toBe(true);
  // After a yes nothing asks again, not even the browser.
  form.mayLeave(() => go(form.whyStay(), isStopped(), form.mayLeave(go)));
  form.leaveNow();
  expect([go.mock.calls, form.leaving.value]).toEqual([[['', false, true]], null]);
  page.unmount();
  await flushPromises();
  expect(isStopped()).toBe(false);
});

test('a picture goes to the text that is on screen when it arrives, or else at the end of what was written', async () => {
  const file = (name: string) => new File(['x'], name);
  const arrive = async (url: string) => (sent.shift()!.done({ url }), await flushPromises());
  form.values.value.body = '<p>Look</p>';
  const got: string[] = [];
  const hide = form.pictures.show('body', { putPicture: (url) => got.push(`first ${url}`) });
  void form.pictures.add('body', ['a', 'b', 'c', 'd'].map(file));
  const state = form.pictures.states.body;
  expect([state.busy, form.pictures.states.notes.busy]).toEqual([4, 0]);
  expect(form.whyStay()).toBe('A picture for your text is still being uploaded, so it is gone when you leave.');
  await arrive('1');
  hide();
  await arrive('2');
  form.pictures.show('body', { putPicture: (url) => got.push(`second ${url}`) });
  await arrive('3');
  sent.shift()!.fail(new Error('down'));
  await flushPromises();
  expect(got).toEqual(['first 1', 'second 3']);
  expect(form.values.value.body).toBe('<p>Look</p><img src="2">');
  expect({ ...state }).toEqual({ busy: 0, refused: ['d was not added. Try again in a moment.'] });
  expect(form.whyStay()).toBe('');
  // Choosing again is a new try.
  void form.pictures.add('body', [file('d')]);
  expect(state.refused).toEqual([]);
  await arrive('4');
});

test('leaving is a problem while a file is uploaded, and when it cannot be kept', async () => {
  const sending = () => new Promise<Response>(() => {});
  vi.stubGlobal('fetch', sending);
  store.most = 100;
  form.attached.choose('file', [new File(['x'], 'mod.zip')]);
  await flushPromises();
  // Without the form nothing goes on, and everything is kept.
  expect(form.whyStay()).toBe('');
  form.copy.value = readCopy(formPage());
  expect(form.whyStay()).toBe('Your files are still being uploaded, and that starts again when you come back.');
  form.attached.choose('file', [new File(['x'.repeat(101)], 'large.zip')]);
  await flushPromises();
  expect(form.whyStay()).toBe('There is no room in this browser to keep large.zip, so you have to choose it again when you come back.');
  form.attached.choose('file', [new File(['x'.repeat(101)], 'huge.zip')]);
  await flushPromises();
  expect(form.whyStay()).toBe('There is no room in this browser to keep large.zip, huge.zip, so you have to choose them again when you come back.');
  await form.forget();
  expect(form.whyStay()).toBe('');
  vi.unstubAllGlobals();
});

test('a file that cannot be posted keeps its part open, and is no reason for advice', async () => {
  form.attached.choose('file', [new File(['x'], 'mod.zip'), new File(['x'], 'notes.txt')]);
  await flushPromises();
  expect([form.open.value.includes('files'), form.advice.value.map(({ part }) => part).includes('files')]).toEqual([false, true]);
  form.copy.value = readCopy(formPage());
  expect([form.open.value[0], form.whyOf('files'), form.advice.value.map(({ part }) => part).includes('files')]).toEqual(['files', 'notes.txt cannot be uploaded. Choose something else or take it out.', false]);
  await expect(form.uploaded()).rejects.toThrow('notes.txt cannot be uploaded.');
});

test('posting does not wait for a form that could not be loaded', async () => {
  const end = form.uploaded().then(() => 'posted', (error: Error) => error.message);
  form.attached.choose('file', [new File(['x'], 'mod.zip')]);
  const why = form.uploaded().then(() => 'posted', (error: Error) => error.message);
  form.opening.value = { is: 'failed' };
  expect([await end, await why]).toEqual(['posted', "GameBanana's form is not there, so nothing can be uploaded. Load it again first."]);
});

const way = (...names: string[]) => names.map((name, i) => ({ id: i + 1, name, inside: 1 }));

test('the way to the chosen category is known without asking, also after a reload', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  expect([form.category.path.value, form.shown('category')]).toEqual([[], '']);
  form.category.choose(way('Character Skins', 'Sunbringer'));
  expect(form.values.value.category).toBe(2);
  expect(form.category.path.value.map(({ name }) => name)).toEqual(['Character Skins', 'Sunbringer']);
  expect(form.shown('category')).toBe('Character Skins > Sunbringer');
  const values = JSON.parse(JSON.stringify(form.values.value));
  page.unmount();
  page = mount({ setup: () => ((form = startForm({ model: 'Mod', account: 1, draft: 'aaaaaaaa', was: '', game: { id: 3, name: 'Celeste', icon: '' }, isOwn: true, found: { post: { model: 'Mod', game: { id: 3, name: 'Celeste', icon: '' }, step: 0, values, skipped: [], missing: [] }, sentAt: 0, files: new Map() } })), () => null) });
  await flushPromises();
  expect(form.shown('category')).toBe('Character Skins > Sunbringer');
  expect(form.shown('title')).toBe('');
  expect(fetch).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

test('a category of which the way is not known gets its name from GameBanana', async () => {
  const fetch = vi.fn(async () => new Response(JSON.stringify({ _sName: 'Sonic' })));
  vi.stubGlobal('fetch', fetch);
  form.category.choose(way('Skins'));
  form.values.value.category = 20;
  await vi.waitFor(() => expect(form.shown('category')).toBe('Sonic'));
  expect(form.category.path.value).toEqual([{ id: 20, name: 'Sonic', inside: 0 }]);
  expect(fetch).toHaveBeenCalledTimes(1);
  form.values.value.category = 0;
  await nextTick();
  expect(form.shown('category')).toBe('');
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })));
  form.values.value.category = 21;
  await flushPromises();
  expect(form.shown('category')).toBe('Chosen');
  vi.unstubAllGlobals();
});

const todo = () => form.todo.value.map(({ id, step, must }) => [id, step, must]);
const why = (id: string) => form.todo.value.find((one) => one.id === id)?.why;

test('one list has what is needed first and then what makes it better, each once and with its step', async () => {
  expect(form.todo.value.filter(({ must }) => must).map(({ need }) => need)).toEqual(['a file', '2 pictures', 'a title', 'a category', 'a text', 'who made it', 'whether it is a port', 'AI use']);
  expect(todo().slice(-6)).toEqual([['version', 0, false], ['reqs', 1, false], ['install', 1, false], ['subtitle', 3, false], ['ratings', 3, false], ['license', 5, false]]);
  // What was left out is still there.
  form.skipped.value = ['subtitle'];
  expect(todo()).toContainEqual(['subtitle', 3, false]);
});

test('the list knows a setting that GameBanana no longer has, also one we do not know and who can see it', () => {
  form.copy.value = readCopy(formPage());
  form.values.value.plain = { Status: '1', Mood: '3', Jam: '99' };
  const all = form.todo.value.filter(({ id }) => ['Status', 'Mood', 'jam'].includes(id));
  expect(all.map(({ id, title, step, must }) => [id, title, step, must])).toEqual([['jam', 'Jam', 6, true], ['Mood', 'Mood', 6, true], ['Status', 'Who can see it', 7, true]]);
  expect(why('Mood')).toBe('GameBanana has no place for this on its form right now.');
  form.values.value.plain = { Status: '2' };
  expect(todo().filter(([id]) => ['Status', 'Mood', 'jam'].includes(id as string))).toEqual([]);
});

test('the list knows a tag that was typed and not added, and a picture that is not in a text, and neither stops the post', async () => {
  form.values.value.typedTag = ' blue ';
  expect(form.todo.value.find(({ id }) => id === 'tags')).toMatchObject({ must: false, step: 3, title: 'Tags', why: '"blue" is not added yet, so it is not in your post.' });
  void form.pictures.add('notes', [new File(['x'], 'd.png')]);
  sent.shift()!.fail(new Error('down'));
  await flushPromises();
  expect(form.todo.value.find(({ id }) => id === 'notes')).toMatchObject({ must: false, why: 'd.png was not added. Try again in a moment.' });
});

test('the list knows a link that is none, and a name without its link, and neither stops the post', () => {
  const row = (name: string, url: string) => ({ id: name, kind: 'mod' as const, name, url, level: '' as const, state: '' as const });
  Object.assign(form.values.value, {
    needs: 'yes', requirements: [row('XXMI', 'see discord'), row('ZZMI', 'example.com/a')],
    alt: [{ url: '', name: 'GitHub' }, { url: 'my page', name: 'Steam' }, { url: ' ', name: '' }, { url: 'https://a.example', name: '' }], media: ['a video', 'b video', 'https://youtu.be/1'],
  });
  const LOOKS = 'A web address looks like https://example.com/something.';
  const all = form.todo.value.filter(({ id }) => ['alt', 'reqs', 'media'].includes(id));
  expect(all.map(({ id, must, why }) => [id, must, why])).toEqual([
    ['alt', false, `“my page” is not a web address. ${LOOKS} Add the link of GitHub, or take it out.`],
    ['reqs', false, `“see discord” is not a web address. ${LOOKS}`],
    ['media', false, `“a video” is not a web address. “b video” is not a web address. ${LOOKS}`],
  ]);
  form.values.value.needs = 'no';
  expect(why('reqs')).toBeUndefined();
  const person = { id: 'p', name: 'Ann', role: 'Sound', url: 'ask her', member: 0, me: false };
  form.values.value.credits = [{ id: 'h', name: 'Included Work', people: [person, { ...person, id: 'q', member: 7, url: 'not sent' }] }];
  form.values.value.who = 'me';
  form.values.value.others = 'yes';
  expect(form.todo.value.find(({ id }) => id === 'authors')).toMatchObject({ must: false, why: `“ask her” is not a web address. ${LOOKS}` });
});

test('a picture for a text that was on its way when the page was closed is named', async () => {
  void form.pictures.add('body', [new File(['x'], 'a.png'), new File(['x'], 'b.png')]);
  expect({ ...form.pictures.waiting.value }).toEqual({ body: ['a.png', 'b.png'] });
  sent.shift()!.done({ url: '1' });
  await flushPromises();
  expect({ ...form.pictures.waiting.value }).toEqual({ body: ['b.png'] });
  page.unmount();
  const game = { id: 3, name: 'Celeste', icon: '' };
  const begin = { model: 'Mod', account: 1, draft: 'aaaaaaaa', was: '', game, isOwn: true, found: { post: { model: 'Mod', game, step: 0, values: JSON.parse(JSON.stringify(form.values.value)), skipped: [], missing: [], pending: { body: ['b.png'] } }, sentAt: 0, files: new Map() } };
  page = mount({ setup: () => ((form = startForm(begin)), () => null) });
  expect(why('body')).toContain('b.png was not added, because the page was closed before it was there.');
});

test('what was not begun only says that it is needed, and the rest says what is missing', () => {
  const NEEDED = 'Needed before you can post.';
  expect(['files', 'pics', 'title', 'category', 'body', 'authors', 'port', 'ai'].map(why)).toEqual(Array(8).fill(NEEDED));
  form.attached.choose('picture', [new File(['x'], 'a.png', { type: 'image/png' })]);
  Object.assign(form.values.value, { who: 'them', ai: { art: 'no' }, body: '<h2>What it does</h2><p></p>' });
  expect([why('pics'), why('authors'), why('ai'), why('body'), why('port')]).toEqual(['Needed to post: 2 pictures.', 'Needed to post: who made it.', 'Needed to post: AI use.', 'Needed to post: a text.', NEEDED]);
});

test('the list knows a category that is gone', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })));
  form.values.value.category = 21;
  await vi.waitFor(() => expect(form.todo.value.find(({ id }) => id === 'category')).toMatchObject({ must: true, need: 'Category', why: 'GameBanana no longer has this category. Choose another one.' }));
  form.category.choose(way('Skins'));
  expect(why('category')).toBeUndefined();
  vi.unstubAllGlobals();
});

test('what GameBanana said stays in the list until that part changes, and does not stop the next try', async () => {
  form.copy.value = readCopy(formPage());
  form.values.value.title = 'Ellen';
  form.said.value = { Name: 'Too rude.', CommentsMode: 'No.' };
  expect(form.todo.value.filter(({ id }) => ['title', 'comments'].includes(id))).toMatchObject([{ id: 'title', must: false, why: 'Too rude.' }, { id: 'comments', step: 6, must: false, why: 'No.' }]);
  form.values.value.title = 'Ellen 2';
  await nextTick();
  expect(why('title')).toBeUndefined();
});

test('a form that is there for more than half an hour is opened anew before something is uploaded', async () => {
  const start = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(start);
  const tokens: string[] = [];
  vi.stubGlobal('fetch', async (_: string, { body }: RequestInit) => (tokens.push(String((body as FormData).get('sdpid'))), new Response(JSON.stringify({ files: [{ _idFileRow: tokens.length, _sUploadReceiptId: `r${tokens.length}` }] }))));
  const copyWith = (token: string): FormCopy => {
    const copy = readCopy(formPage());
    return { ...copy, files: { ...copy.files!, token } };
  };
  const choose = async (name: string) => (form.attached.choose('file', [new File(['x'], name)]), await flushPromises());
  const stateOf = (name: string) => form.attached.stateOf(form.values.value.files.find((one) => one.name === name)!.id);
  opens[0]!.done(copyWith('first'));
  await flushPromises();
  clock.mockReturnValue(start + 29 * 60_000);
  await choose('a.zip');
  expect([tokens, opens.length]).toEqual([['first'], 1]);

  clock.mockReturnValue(start + 31 * 60_000);
  form.values.value.title = 'Ellen';
  await choose('b.zip');
  expect([tokens.length, opens.length, form.copy.value !== null]).toEqual([1, 2, true]);
  opens[1]!.fail(new Error('down'));
  await flushPromises();
  expect([tokens.length, stateOf('b.zip')]).toEqual([1, { at: 'failed', why: "GameBanana's form could not be loaded again. Try again in a moment." }]);
  form.attached.again(form.values.value.files[1]!.id);
  await flushPromises();
  expect([tokens.length, opens.length]).toEqual([1, 3]);
  // Someone can press the button for that too.
  form.reopen();
  await flushPromises();
  expect([tokens.length, opens.length]).toEqual([1, 4]);
  opens[3]!.done(copyWith('second'));
  await flushPromises();
  expect([tokens, stateOf('b.zip'), stateOf('a.zip')]).toEqual([['first', 'second'], { at: 'done' }, { at: 'done' }]);
  expect([form.values.value.title, form.opening.value]).toEqual(['Ellen', { is: 'ready' }]);
  await choose('c.zip');
  expect([tokens, opens.length]).toEqual([['first', 'second', 'second'], 4]);
  clock.mockRestore();
  vi.unstubAllGlobals();
});
