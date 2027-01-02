import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { reactive } from 'vue';
import { findPost, type Sent, sendPost } from '../../src/form/send';
import type { PostValues } from '../../src/form/values';
import { FULL_FORM, LEAST, uploaded } from '../fixtures/filled.ts';
import { mistakesIn, modForm, nameOf, refusal, refusedForm } from '../fixtures/forms.ts';
import { record } from '../fixtures/lists.ts';
import { json, stubFetch } from './fetch';
import { frames, runScripts } from './forms';

type Ask = Parameters<typeof sendPost>[0];
const ADD = 'https://gamebanana.com/mods/add?gameid=19567';
const ME = 1000001;

/** Every request for the form, in order. */
let asked: { method: string; url: string; init: RequestInit }[] = [];
/** What GameBanana does with what is sent. */
let answer: (init: RequestInit) => Response | Promise<Response> = () => page('https://gamebanana.com/mods/900001', 'The new post');
/** The form it gives, with a token of its own each time. */
let form: (token: string) => string = (token) => modForm(19567, token);

/** A page as it arrives, maybe after a redirect. */
const page = (url: string, html: string, status = 200) => Object.defineProperties(new Response(html, { status }), { url: { value: url }, redirected: { value: url !== ADD } });
const guest = (html: string) => html.replace('g_bIsGuest = false', 'g_bIsGuest = true');
const sends = () => asked.filter((one) => one.method === 'POST');
const entriesOf = (init: RequestInit): [string, string][] => [...new URLSearchParams(init.body as string)];

beforeEach(() => {
  asked = [];
  vi.stubGlobal('fetch', (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    asked.push({ method, url, init });
    return new Promise<Response>((resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(init.signal!.reason));
      init.signal?.throwIfAborted();
      Promise.resolve(method === 'POST' ? answer(init) : page(url, form(`token-${asked.length}`))).then(resolve, reject);
    });
  });
});
const [usualAnswer, usualForm] = [answer, form];
afterEach(() => {
  [answer, form] = [usualAnswer, usualForm];
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  frames().forEach((one) => one.remove());
});

/** Sends a mod, and does what the browser does with each frame that appears. */
function send(values: Partial<PostValues> = {}, more: Partial<Ask> = {}, signal = new AbortController().signal): Promise<Sent> {
  const done = new Set<Element>();
  const look = setInterval(() => {
    for (const frame of frames()) {
      if (done.has(frame) || !frame.contentDocument?.querySelector('form.MainForm')) continue;
      done.add(frame);
      runScripts(frame.contentDocument, frame);
    }
  }, 1);
  const ask: Ask = { slug: 'mods', game: 19567, account: ME, who: async () => ME, values: { ...LEAST, ...values }, done: async () => uploaded(), ...more };
  return sendPost(ask, signal).finally(() => clearInterval(look));
}

test('a good form is sent once, to its own address and as a browser would, and gives the new post', async () => {
  expect(await send()).toEqual({ is: 'posted', id: 900001 });
  expect(asked.map(({ method, url }) => [method, url])).toEqual([['GET', ADD], ['POST', ADD]]);
  const { init } = sends()[0]!;
  expect(init).toMatchObject({ credentials: 'include', cache: 'no-store', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  expect(init.redirect ?? 'follow').toBe('follow');
  const sent = entriesOf(init);
  expect(mistakesIn(sent)).toEqual({});
  expect(sent[0]).toEqual(['_%made-up', 'made-up-secret']);
  expect(sent.at(-1)).toEqual(['FormName', 'token-1']);
});

test('in Firefox the page itself sends it, and nothing else', async () => {
  const own = globalThis.fetch;
  const byPage: string[] = [];
  vi.stubGlobal('content', { fetch: (url: string, init: RequestInit) => (byPage.push(`${init.method} ${url}`), own(url, init)) });
  expect(await send()).toEqual({ is: 'posted', id: 900001 });
  expect(byPage).toEqual([`POST ${ADD}`]);
  expect(sends()).toHaveLength(1);
});

test('line breaks go out as a browser sends them, and every other sign arrives as it was', async () => {
  const body = '<p>1</p>\n<p>2</p>\r\n<p>3</p>\r<p>50% a+b & "c" = é 試</p>';
  await send({ body });
  const sent = sends()[0]!.init;
  expect(entriesOf(sent)).toContainEqual([nameOf('Article'), '<p>1</p>\r\n<p>2</p>\r\n<p>3</p>\r\n<p>50% a+b & "c" = é 試</p>']);
  expect(sent.body).not.toMatch(/(?<!%0D)%0A|%0D(?!%0A)/);
});

test('each time it is sent the form is opened anew, because its token works once', async () => {
  await send();
  await send();
  expect(sends().map(({ init }) => entriesOf(init).at(-1)![1])).toEqual(['token-1', 'token-3']);
});

test('the text of the license has the name and the year of today', async () => {
  vi.useFakeTimers({ now: new Date(2031, 5, 1), toFake: ['Date'] });
  await send({ license: { id: 'mit', name: 'Sam <3', own: '', rights: [] } });
  const text = entriesOf(sends()[0]!.init).find(([name]) => name === nameOf('License'))![1];
  expect(text).toContain('Copyright (c) 2031 Sam &lt;3');
});

test.each(['?a=1', '#files', '?a=1#files'])('an address of a post with %s behind it is still that of a post', async (more) => {
  answer = () => page(`https://gamebanana.com/mods/900001${more}`, 'The new post');
  expect(await send()).toEqual({ is: 'posted', id: 900001 });
});

test('a new post that does not open has been posted all the same', async () => {
  answer = () => page('https://gamebanana.com/mods/900001', '', 503);
  expect(await send()).toEqual({ is: 'posted', id: 900001 });
});

test.each([
  ['another section', 'https://gamebanana.com/tools/900001'],
  ['something below a post', 'https://gamebanana.com/mods/edit/900001'],
  ['a page of a post', 'https://gamebanana.com/mods/900001/edit'],
  ['no post', 'https://gamebanana.com/mods/0'],
  ['a list', 'https://gamebanana.com/mods'],
  ['another site', 'https://gamebanana.com.example.com/mods/900001'],
  ['a server of GameBanana for files', 'https://files.gamebanana.com/mods/900001'],
  ['a number behind a question mark', `${ADD}&back=/mods/900001`],
])('it is unclear when it ends at the address of %s', async (_, url) => {
  answer = () => page(url, '<p>Something</p>');
  expect(await send()).toEqual({ is: 'unclear', said: '' });
  expect(sends()).toHaveLength(1);
});

test('a refused form gives each message at its part', async () => {
  answer = (init) => page(ADD, refusedForm(19567, 'next', { Name: 'Field was blank', ...mistakesIn(entriesOf(init)) }));
  expect(await send({ files: [], title: ' ' })).toEqual({ is: 'refused', parts: { Name: 'Field was blank', Files: 'At least 1 file is required' }, rest: [] });
  expect(sends()).toHaveLength(1);
});

test('messages are plain text, several of a part go together, and others keep their place', async () => {
  const more = '<p class="InputError RedColor">Try  <b>another</b></p>';
  answer = () =>
    page(ADD, refusedForm(1, 'next', { Name: 'Field <i>was</i> &quot;bad&quot;', Files: '' })
      .replace('<fieldset id="Category"', `${more}$&`)
      .replace('</ul>', '<li class="RedColor">You post too much</li></ul>')
      .replace('<wrapper class="InputWatchersWrapper">', `<fieldset id="Inner">${more}</fieldset>$&`));
  expect(await send()).toEqual({ is: 'refused', parts: { Name: 'Field was "bad" Try another' }, rest: ['Try another', 'You post too much'] });
});

const WOOPS = 'Woops - something went wrong. Please check the form';
// The browser sends a form again when its connection breaks. It may have been taken the first time, and then this is the answer.
test.each([
  ['only a message for all of it', refusedForm(1, 'next', {}), WOOPS],
  ['a message outside the parts', refusedForm(1, 'next', {}).replace('<fieldset id="Name"', '<p class="InputError">You post <b>too</b> much</p>$&'), `You post too much ${WOOPS}`],
  ['good news', modForm(1, 'next').replace('<div class="Content">', '<ul class="LogMessages"><li class="GreenColor">Mod added</li></ul>$&'), 'Mod added'],
  ['no message', modForm(1, 'next'), ''],
])('a form that comes back with %s is unclear', async (_, html, said) => {
  answer = () => page(ADD, html);
  expect(await send()).toEqual({ is: 'unclear', said });
  expect(sends()).toHaveLength(1);
});

test.each<[string, () => Response | Promise<Response>]>([
  ['no answer', () => Promise.reject(new TypeError('offline'))],
  ['an error of GameBanana', () => page(ADD, 'Oops', 500)],
  ['a form with an error of GameBanana', () => page(ADD, refusedForm(1, 'next', { Name: 'Field was blank' }), 500)],
  ['a page we do not know', () => page(ADD, '<html><body>Just a moment...</body></html>')],
  ['another page with a form', () => page('https://gamebanana.com/mods/edit/900001', modForm(1, 'next'))],
  ['a form for a guest', () => page(ADD, guest(refusedForm(1, 'next', { Name: 'Field was blank' })))],
  ['another page for a guest', () => page('https://gamebanana.com/mods', guest(refusal('Mods', 'All mods')))],
  ['the page to log in of another site', () => page('https://example.com/members/account/login', guest(refusal('Login', '')))],
  ['a page that asks for a password', () => page('https://gamebanana.com/members/settings', '<script>var g_bIsGuest = false;</script><form><input type="password" name="a"></form>')],
  ['a page that breaks off', () => Object.defineProperty(page(ADD, ''), 'text', { value: () => Promise.reject(new TypeError('broken')) })],
])('%s is unclear, and is not sent again', async (_, given) => {
  answer = given;
  expect(await send()).toEqual({ is: 'unclear', said: '' });
  expect(sends()).toHaveLength(1);
});

test('no answer within a minute is unclear', async () => {
  const limits: { ms: number; control: AbortController }[] = [];
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    limits.push({ ms, control: new AbortController() });
    return limits.at(-1)!.control.signal;
  });
  answer = () => new Promise(() => {});
  const sending = send();
  await vi.waitFor(() => expect(sends()).toHaveLength(1));
  expect(limits.at(-1)!.ms).toBe(60_000);
  limits.at(-1)!.control.abort(new DOMException('Too late', 'TimeoutError'));
  expect(await sending).toEqual({ is: 'unclear', said: '' });
  expect(sends()).toHaveLength(1);
});

test.each([
  ['the page to log in', 'https://gamebanana.com/members/account/login?back=1', '<form><input type="password" name="a"></form>'],
  ['a page for a guest at the address of the form', ADD, 'You must log in'],
])('%s means that GameBanana took nothing', async (_, url, content) => {
  answer = () => page(url, guest(refusal('Login', content)));
  expect(await send()).toEqual({ is: 'stopped', why: 'login', said: '' });
  expect(sends()).toHaveLength(1);
});

const NEW = '<fieldset id="NewThing" class="RequiredInput"><input type="text" name="new" maxlength="20"></fieldset>';
const without = (id: string) => (html: string) => html.replace(new RegExp(`<fieldset id="${id}"[^]*?</fieldset>`), '');

test.each<[string, Sent, { values?: Partial<PostValues>; ask?: Partial<Ask>; form?: (token: string) => string }]>([
  ['the login that expired', { is: 'stopped', why: 'login', said: '' }, { ask: { who: async () => null } }],
  ['a form for a guest', { is: 'stopped', why: 'login', said: '' }, { form: () => guest(modForm()) }],
  ['another account', { is: 'stopped', why: 'account', said: '' }, { ask: { who: async () => 5 } }],
  ['an account that is not known', { is: 'stopped', why: 'failed', said: 'GameBanana did not say who is logged in. Try again in a moment.' }, { ask: { who: () => Promise.reject(new Error('http')) } }],
  ['a required part we do not know', { is: 'stopped', why: 'strange', said: '' }, { form: (token) => modForm(1, token).replace('<fieldset id="Version"', `${NEW}$&`) }],
  ['a form that goes somewhere else', { is: 'stopped', why: 'strange', said: '' }, { form: (token) => modForm(1, token).replace('class="MainForm"', '$& action="https://example.com/mods/add"') }],
  ['no form but words', { is: 'stopped', why: 'failed', said: 'You post too much.' }, { form: () => refusal('Add Mod', 'You <b>post</b> too much.') }],
  ['a page without a form', { is: 'stopped', why: 'failed', said: 'GameBanana did not open its form. Try again in a moment.' }, { form: () => '<html><body></body></html>' }],
  ['a private post while the form has no Access', { is: 'refused', parts: { Status: 'GameBanana has no place for this on its form right now.' }, rest: [] }, { values: { plain: { Status: '2' } }, form: (token) => without('Status')(modForm(1, token)) }],
  ['an upload that failed', { is: 'stopped', why: 'failed', said: 'a.zip was not uploaded. This file is empty.' }, { ask: { done: () => Promise.reject(new Error('a.zip was not uploaded. This file is empty.')) } }],
  ['an upload that is missing', { is: 'stopped', why: 'failed', said: 'new.zip was not uploaded.' }, { values: { files: [{ id: 'new', name: 'new.zip', size: 1, about: '', version: '' }] } }],
  ['a mistake of ours', { is: 'stopped', why: 'failed', said: 'Something went wrong before it was sent. Try again.' }, { ask: { done: () => Promise.reject(new TypeError('x is undefined')) } }],
  ['a license that does not load', { is: 'stopped', why: 'failed', said: 'The text of the license could not be loaded. Try again in a moment.' }, { values: { license: { ...LEAST.license, id: 'gone' } } }],
])('%s: nothing is sent', async (_, sent, { values, ask, form: given }) => {
  if (given) form = given;
  expect(await send(values, ask)).toEqual(sent);
  expect(sends()).toHaveLength(0);
});

test('what goes out is what was filled in at the click, whatever changes meanwhile', async () => {
  const values = reactive(structuredClone(FULL_FORM));
  await send({}, {
    values,
    done: async () => {
      values.title = 'Later';
      values.tags.push('later');
      values.license.own = '<p>Later</p>';
      return uploaded();
    },
  });
  const sent = entriesOf(sends()[0]!.init);
  expect(sent).toContainEqual([nameOf('Name'), FULL_FORM.title]);
  expect(sent).toContainEqual([nameOf('License'), FULL_FORM.license.own]);
  expect(sent.filter(([name]) => name === `${nameOf('Tags')}[]`).map(([, value]) => value)).toEqual(FULL_FORM.tags);
});

test('the account is asked as late as possible, and everything in order', async () => {
  const order: string[] = [];
  form = (token) => (order.push('form'), modForm(1, token));
  answer = () => (order.push('send'), page('https://gamebanana.com/mods/1', ''));
  await send(FULL_FORM, {
    done: async () => {
      order.push('uploads');
      await new Promise((end) => setTimeout(end, 20));
      order.push('uploaded');
      return uploaded();
    },
    who: async () => (order.push('who'), ME),
  });
  expect(order).toEqual(['uploads', 'uploaded', 'form', 'who', 'send']);
});

const never = () => new Promise<never>(() => {});
test.each<[string, Partial<Ask>]>([
  ['the uploads', { done: never }],
  ['the account', { who: never }],
])('stopping while it waits for %s sends nothing, and gives the reason', async (_, ask) => {
  const control = new AbortController();
  const sending = send({}, ask, control.signal);
  setTimeout(() => control.abort(new Error('left')), 50);
  await expect(sending).rejects.toThrow('left');
  expect(sends()).toHaveLength(0);
});

test('stopping while the form opens sends nothing, and gives the reason', async () => {
  const control = new AbortController();
  form = (token) => (control.abort(new Error('left')), modForm(1, token));
  await expect(send({}, {}, control.signal)).rejects.toThrow('left');
  expect(sends()).toHaveLength(0);
});

test('stopping at the last moment before the request sends nothing, and gives the reason', async () => {
  const control = new AbortController();
  const { pictures, files } = uploaded();
  // Asked when everything is put in the form, which is the last thing before the request.
  const atTheEnd = Object.assign(new Map(files), { get: (id: string) => (control.abort(new Error('left')), files.get(id)) });
  await expect(send({}, { done: async () => ({ pictures, files: atTheEnd }) }, control.signal)).rejects.toThrow('left');
  expect(sends()).toHaveLength(0);
});

test('what was stopped before it began does nothing', async () => {
  const done = vi.fn(async () => uploaded());
  await expect(send({}, { done }, AbortSignal.abort(new Error('left')))).rejects.toThrow('left');
  expect(done).not.toHaveBeenCalled();
  expect(asked).toEqual([]);
});

test('stopping after the sending began is unclear', async () => {
  const control = new AbortController();
  answer = () => never();
  const sending = send({}, {}, control.signal);
  await vi.waitFor(() => expect(sends()).toHaveLength(1));
  control.abort(new Error('left'));
  expect(await sending).toEqual({ is: 'unclear', said: '' });
  expect(sends()).toHaveLength(1);
});

const NOW = 1_800_000_000;
const list = (...records: object[]) => stubFetch({ 'Member/5/Submissions/Sublog': json({ _aMetadata: { _nRecordCount: records.length, _bIsComplete: true }, _aRecords: records }) });
const mine = (id: number, _sName: string, _tsDateAdded = NOW, model = 'Mod') => record(model, id, { _sName, _tsDateAdded });

test('a post is found among the latest of the member by its title', async () => {
  const fetch = list(mine(9, 'Another'), mine(8, ' Green  Hill\n2 '), mine(7, 'Green Hill 2'));
  expect(await findPost(5, 'Mod', '\tGreen Hill 2 ', NOW)).toEqual({ id: 8, sure: true });
  const url = new URL(fetch.mock.calls[0]![0]);
  expect(Object.fromEntries(url.searchParams)).toEqual({ _nPage: '1', _sSort: 'date', _sDirection: 'DESC' });
});

test.each([
  ['a name in HTML', 'Tom &amp; Jerry &lt;3', 'Tom & Jerry <3'],
  ['a name that is not HTML', 'Tom & Jerry <3', 'Tom & Jerry <3'],
  ['a title with a code in it', 'Tom &amp; Jerry', 'Tom &amp; Jerry'],
])('%s is the same title', async (_, name, title) => {
  list(mine(8, name));
  expect(await findPost(5, 'Mod', title, NOW)).toEqual({ id: 8, sure: true });
});

test.each([
  ['an older one', mine(8, 'Green', NOW - 3600)],
  ['another section', mine(8, 'Green', NOW, 'Sound')],
  ['another title', mine(8, 'Green 2')],
  ['other capitals', mine(8, 'green')],
])('%s is not it', async (_, one) => {
  list(one);
  expect(await findPost(5, 'Mod', 'Green', NOW)).toBeNull();
});

test.each([
  [[mine(8, 'Green', NOW - 300)], { id: 8, sure: false }],
  [[mine(8, 'Green', NOW - 301)], null],
  [[mine(8, 'Green', NOW - 1), mine(9, 'Green', NOW)], { id: 9, sure: true }],
])('one that is a few minutes older is found without being sure, and after a sure one: %#', async (records, found) => {
  list(...records);
  expect(await findPost(5, 'Mod', 'Green', NOW)).toEqual(found);
});

test('looking for it that fails is not the same as finding nothing', async () => {
  stubFetch({ 'Member/5/Submissions/Sublog': json({}, 500) });
  await expect(findPost(5, 'Mod', 'Green', NOW)).rejects.toMatchObject({ kind: 'http', status: 500 });
});

test('it is found by any title it went out with, and what is known to be another post is passed over', async () => {
  list(mine(9, 'Later'), mine(8, 'Green'), mine(7, 'First'));
  expect(await findPost(5, 'Mod', ['First', 'Green'], NOW)).toEqual({ id: 8, sure: true });
  expect(await findPost(5, 'Mod', ['First', 'Green'], NOW, [8])).toEqual({ id: 7, sure: true });
  expect(await findPost(5, 'Mod', ['First', 'Green'], NOW, [8, 7])).toBeNull();
});

test('one from before the time that makes it sure is found, and the newest goes first', async () => {
  list(mine(9, 'Green', NOW + 20), mine(8, 'Green', NOW + 5));
  expect(await findPost(5, 'Mod', 'Green', NOW, [], NOW + 20)).toEqual({ id: 9, sure: true });
  expect(await findPost(5, 'Mod', 'Green', NOW, [9], NOW + 20)).toEqual({ id: 8, sure: false });
  expect(await findPost(5, 'Mod', 'Green', NOW, [], Infinity)).toEqual({ id: 9, sure: false });
});

/** A list of several pages, of which every one is full. */
const pages = (...all: object[][]) => {
  const fetch = vi.fn(async (url: string) => {
    const page = Number(new URL(url).searchParams.get('_nPage'));
    return new Response(JSON.stringify({ _aMetadata: { _nRecordCount: 99, _bIsComplete: page >= all.length }, _aRecords: all[page - 1] ?? [] }));
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
test('someone who posted a lot since then is looked through up to that time, and no further', async () => {
  const day = 86_400;
  const fetch = pages([mine(9, 'a', NOW + 3 * day), mine(8, 'b', NOW + 2 * day)], [mine(7, 'c', NOW + day), mine(6, 'Green', NOW + 1)], [mine(5, 'd', NOW - day)]);
  expect(await findPost(5, 'Mod', 'Green', NOW)).toEqual({ id: 6, sure: true });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(await findPost(5, 'Mod', 'Green', NOW + 2.5 * day)).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(3);
  const endless = pages(...Array.from({ length: 50 }, (_, i) => [mine(1000 - i, 'x', NOW + day)]));
  await expect(findPost(5, 'Mod', 'Green', NOW)).rejects.toThrow();
  expect(endless.mock.calls.length).toBeLessThanOrEqual(10);
});

test('one that was found is not lost when a later page fails, or when there are too many', async () => {
  const fetch = vi.fn(async (url: string) => (new URL(url).searchParams.get('_nPage') === '1'
    ? new Response(JSON.stringify({ _aMetadata: { _nRecordCount: 99, _bIsComplete: false }, _aRecords: [mine(9, 'x', NOW + 9), mine(8, 'Green', NOW + 5)] }))
    : new Response('{}', { status: 500 })));
  vi.stubGlobal('fetch', fetch);
  // Nothing is surely this one, so there is nothing more to look for.
  expect(await findPost(5, 'Mod', 'Green', NOW, [], Infinity)).toEqual({ id: 8, sure: false });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(await findPost(5, 'Mod', 'Green', NOW, [], NOW + 20)).toEqual({ id: 8, sure: false });
  expect(fetch.mock.calls.length).toBeGreaterThan(1);
  pages([mine(8, 'Green', NOW + 5)], ...Array.from({ length: 50 }, (_, i) => [mine(1000 - i, 'x', NOW + 5)]));
  expect(await findPost(5, 'Mod', 'Green', NOW, [], NOW + 20)).toEqual({ id: 8, sure: false });
});
