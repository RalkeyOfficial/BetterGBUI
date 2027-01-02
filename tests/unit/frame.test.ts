import { afterEach, expect, test, vi } from 'vitest';
import { cleanPage, FormGone, FormRefused, openForm } from '../../src/form/frame';
import { modForm, nameOf, refusal } from '../fixtures/forms.ts';
import { stubFetch } from './fetch';
import { runScripts } from './forms';

const frames = () => [...document.querySelectorAll('iframe')];
const html = (page: string) => () => new Response(page);
const stay = () => new AbortController().signal;
const parse = (page: string) => new DOMParser().parseFromString(page, 'text/html');

/** Does what the browser does with the frame, which has no scripts here. */
async function load(frame: HTMLIFrameElement) {
  await vi.waitFor(() => expect(frame.contentDocument?.querySelector('form.MainForm')).toBeTruthy());
  runScripts(frame.contentDocument!, frame);
}
const appears = (count = 1) => vi.waitFor(() => expect(frames()).toHaveLength(count));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.querySelectorAll('iframe').forEach((one) => one.remove());
});

test('only the scripts that the form needs are kept', () => {
  const kept = [
    '<script>var g_bIsGuest = false;</script>',
    '<script src="https://webfiles.gamebanana.com/js/Generic.js?1"></script>',
    '<script src="/js/Webpage/Generic/Add.js"></script>',
    '<script src="https://ajax.googleapis.com/ajax/libs/jquery/3.6.0/jquery.min.js"></script>',
  ];
  const gone = [
    '<script defer src="https://webfiles.gamebanana.com/StrangeBerry/Static/js/global.js?1"></script>',
    '<script src="https://webfiles.gamebanana.com/js/Bab.js?1"></script>',
    "<script>if (typeof blockAdBlock === 'undefined') adBlockDetected();</script>",
    '<script async src="//cdn.example.com/js/ads.js"></script>',
    '<script src="https://gamebanana.com.example.com/js/Generic.js"></script>',
    '<script src="https://ajax.googleapis.com.example.com/jquery.min.js"></script>',
    '<script src="http://["></script>',
    "<script>load('https://www.googletagmanager.com/gtm.js')</script>",
    "<script>gtag('js', new Date());</script>",
    '<script>window.dataLayer = [];</script>',
    '<script>load("https://secure.quantserve.com/quant.js")</script>',
    '<script>variant = Math.random() < 0.5 ? "admiral" : "adshield";</script>',
  ];
  const page = parse(cleanPage(`<html><head>${gone.join('')}${kept[0]}</head><body>${kept.slice(1).join('')}</body></html>`));
  const scripts = [...page.querySelectorAll('script')].map((one) => one.outerHTML);
  expect(scripts.slice(1, -1)).toEqual(kept);
  expect(scripts[0]).toContain("window.addEventListener('error'");
  expect(scripts.at(-1)).toContain('frameElement');
  expect(page.body.lastElementChild!.outerHTML).toBe(scripts.at(-1));
});

test('nothing that loads something else is kept', () => {
  const page = parse(cleanPage(`<html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/"><link rel="stylesheet" href="/a.css"><style>a{}</style>
    <noscript><img src="/pixel.png"></noscript></head><body><noscript><iframe srcdoc="a"></iframe></noscript><img src="/a.png"><form class="MainForm"><style>b{}</style><input name="a" value="1"></form></body></html>`));
  expect(page.querySelectorAll('link, img, iframe, style, meta[http-equiv]')).toHaveLength(0);
  expect(page.querySelectorAll('meta[charset], form.MainForm input')).toHaveLength(2);
  expect(page.head.firstElementChild!.outerHTML).toBe('<base href="https://gamebanana.com/">');
});

test('the form is read with the login, in a hidden frame that cannot send it and that goes away', async () => {
  const fetch = stubFetch({ '/mods/add': html(modForm(19567)) });
  const opening = openForm('mods', 19567, stay());
  await appears();
  const [frame] = frames();
  expect(frame!.hidden).toBe(true);
  expect(frame!.getAttribute('sandbox')!.split(' ').sort()).toEqual(['allow-same-origin', 'allow-scripts']);
  await load(frame!);
  const copy = await opening;
  expect(copy.parts).toHaveLength(39);
  expect(copy.parts.find((one) => one.id === 'SubmissionAuthors')!.sends).toHaveLength(20);
  expect(copy.action).toBe('https://gamebanana.com/mods/add?gameid=19567');
  expect(fetch).toHaveBeenCalledExactlyOnceWith('https://gamebanana.com/mods/add?gameid=19567', expect.objectContaining({ credentials: 'include', cache: 'no-store' }));
  expect(frames()).toHaveLength(0);
});

test('without a game the address has none', async () => {
  const fetch = stubFetch({ '/mods/add': html(modForm()) });
  const opening = openForm('mods', null, stay());
  await appears();
  await load(frames()[0]!);
  expect((await opening).action).toBe('https://gamebanana.com/mods/add');
  expect(fetch.mock.calls[0]![0]).toBe('https://gamebanana.com/mods/add');
});

test('what GameBanana says instead of a form is passed on', async () => {
  stubFetch({ '/requests/add': html(refusal('Add Request', "You don't have enough points (50) to make a Request!")) });
  const refused = await openForm('requests', 1, stay()).catch((error) => error);
  expect(refused).toBeInstanceOf(FormRefused);
  expect(refused).toMatchObject({ said: "You don't have enough points (50) to make a Request!", link: null });
  expect(frames()).toHaveLength(0);
});

test('with the link in it', async () => {
  stubFetch({ '/blogs/add': html(refusal('Add Blog', 'You must unlock the <a href="/members/settings/unlocks/5#blogs">Blogs Unlock</a><div class="BananaTip">Have your own blog.</div> to access this!')) });
  await expect(openForm('blogs', null, stay())).rejects.toMatchObject({ said: 'You must unlock the Blogs Unlock to access this!', link: { name: 'Blogs Unlock', href: 'https://gamebanana.com/members/settings/unlocks/5#blogs' } });
});

test.each([
  ['a page for a guest', refusal('Add Mod', 'Something').replace('g_bIsGuest = false', 'g_bIsGuest = true')],
  ['a form for a guest', modForm().replace('g_bIsGuest = false', 'g_bIsGuest = true')],
  ['the page to log in', '<html><body><section id="MainContent"><form><input name="a"><input type="password" name="b"></form></section></body></html>'],
])('%s means that the login is gone', async (_, page) => {
  stubFetch({ '/mods/add': html(page) });
  const gone = await openForm('mods', 1, stay()).catch((error) => error);
  expect(gone).toBeInstanceOf(FormGone);
  expect(gone.reason).toBe('login');
});

test.each([
  ['no connection', () => Promise.reject(new TypeError('offline'))],
  ['an error of GameBanana', () => new Response('', { status: 500 })],
  ['a page that says nothing', html('<html><body>Just a moment...</body></html>')],
])('%s is a failure', async (_, answer) => {
  stubFetch({ '/mods/add': answer });
  const gone = await openForm('mods', 1, stay()).catch((error) => error);
  expect(gone).toBeInstanceOf(FormGone);
  expect(gone.reason).toBe('failed');
});

/** Gives the way to let the time of everything that waits run out. */
function clock() {
  const limits: { ms: number; over: () => void }[] = [];
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    const control = new AbortController();
    limits.push({ ms, over: () => control.abort(new DOMException('Too late', 'TimeoutError')) });
    return control.signal;
  });
  return limits;
}

test('a page that takes too long is a failure, after 20 seconds and not before', async () => {
  const limits = clock();
  stubFetch({ '/mods/add': () => new Promise<Response>(() => {}) });
  const opening = expect(openForm('mods', 1, stay())).rejects.toMatchObject({ reason: 'failed' });
  expect(limits.map((one) => one.ms)).toEqual([20_000, 20_000]);
  limits[0]!.over();
  await opening;
});

test('scripts that never end are a failure, and leave no frame', async () => {
  const limits = clock();
  stubFetch({ '/mods/add': html(modForm()) });
  const opening = expect(openForm('mods', 1, stay())).rejects.toMatchObject({ reason: 'failed' });
  await appears();
  limits[0]!.over();
  await opening;
  expect(frames()).toHaveLength(0);
});

test('stopping it removes the frame, and is no failure', async () => {
  stubFetch({ '/mods/add': html(modForm()) });
  const control = new AbortController();
  const opening = openForm('mods', 1, control.signal);
  await appears();
  control.abort();
  await expect(opening).rejects.toBe(control.signal.reason);
  expect(frames()).toHaveLength(0);
});

test('two at once do not get in each other\'s way', async () => {
  stubFetch({ '/mods/add': html(modForm(1, 'first')), '/tools/add': html(modForm(2, 'second')) });
  const first = openForm('mods', 1, stay());
  await appears();
  const second = openForm('tools', 2, stay());
  await appears(2);
  const [, later] = frames();
  await load(later!);
  const copy = await second;
  expect(copy.sends.at(-1)!.entries).toEqual([['FormName', 'second']]);
  expect(copy.parts.find((one) => one.id === 'Category')!.sends[0]).toEqual([nameOf('Category'), '2']);
  expect(frames()).toHaveLength(1);
  await load(frames()[0]!);
  expect((await first).sends.at(-1)!.entries).toEqual([['FormName', 'first']]);
  expect(frames()).toHaveLength(0);
});
