import { pageGet } from '../api/client';
import { linksIn, plainText } from '../nav/html';
import { gb, isGameBanana, ORIGIN } from '../origin';
import { type FormCopy, readCopy } from './copy';

/** For the page and its scripts together. */
const LONGEST = 20_000;
const DONE = 'bgbui:form-done';
/** Notes on the frame that a script stopped or did not load. A picture that does not load says nothing about the form. */
const WATCH = `window.addEventListener('error', (event) => {
  if (event.target === window || event.target.tagName === 'SCRIPT') frameElement.dataset.failed = '';
}, true)`;
/** What a script inside the page has when it is for statistics, advertisements or finding ad blockers. */
const NOT_FOR_FORM = /googletagmanager|gtag\(|dataLayer|quantserve|adshield|blockAdBlock/;
/** GameBanana's own file that finds ad blockers, which some of them block. */
const DETECTOR = '/js/Bab.js';

/** GameBanana shows something else instead of the form. */
export class FormRefused extends Error {
  constructor(
    /** What GameBanana says instead, as plain text. */
    readonly said: string,
    readonly link: { name: string; href: string } | null,
  ) {
    super(`GameBanana has no form: ${said}`);
  }
}

export class FormGone extends Error {
  constructor(
    readonly reason: 'login' | 'failed',
    options?: ErrorOptions,
  ) {
    super(`GameBanana's form did not open: ${reason}`, options);
  }
}

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

function isNeeded(script: HTMLScriptElement): boolean {
  const src = script.getAttribute('src');
  if (src === null) return !NOT_FOR_FORM.test(script.textContent ?? '');
  if (!URL.canParse(src, ORIGIN)) return false;
  const url = new URL(src, ORIGIN);
  return (isGameBanana(url.href) && url.pathname.startsWith('/js/') && url.pathname !== DETECTOR) || (url.protocol === 'https:' && url.hostname === 'ajax.googleapis.com');
}

/** The page with only what its form needs, which says when its scripts are done and whether one failed. */
export function cleanPage(html: string): string {
  const page = parse(html);
  for (const script of page.querySelectorAll('script')) if (!isNeeded(script)) script.remove();
  page.querySelectorAll('link, img, iframe, style, meta[http-equiv]').forEach((one) => one.remove());
  const base = page.createElement('base');
  base.href = gb('/');
  const first = page.createElement('script');
  first.textContent = WATCH;
  page.head.prepend(base, first);
  const last = page.createElement('script');
  last.textContent = `frameElement.dispatchEvent(new Event('${DONE}'))`;
  page.body.append(last);
  // The frame reads the page once more, and each time the first line break in a text is dropped.
  for (const text of page.querySelectorAll('textarea')) if (text.textContent?.startsWith('\n')) text.prepend('\n');
  return `<!DOCTYPE html>${page.documentElement.outerHTML}`;
}

/** Whether GameBanana made this page for a guest. */
export const saysGuest = (page: Document): boolean => [...page.querySelectorAll('script:not([src])')].some((one) => /\bg_bIsGuest\s*=\s*true/.test(one.textContent ?? ''));
const isForGuest = (page: Document): boolean => page.querySelector('input[type="password"]') !== null || saysGuest(page);

function refusalOn(page: Document): Error {
  const content = page.querySelector('#MainContent');
  content?.querySelectorAll('#MainContentHeader, .Description, .BananaTip, script, style').forEach((one) => one.remove());
  const said = plainText(content?.innerHTML);
  return said ? new FormRefused(said, linksIn(content!.innerHTML)[0] ?? null) : new FormGone('failed');
}

/** Lets GameBanana's own scripts fill in its form, where nobody sees it. */
async function readInFrame(html: string, stop: AbortSignal): Promise<FormCopy> {
  stop.throwIfAborted();
  const frame = document.createElement('iframe');
  frame.hidden = true;
  // Without `allow-forms` nothing in it can send the form.
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  frame.srcdoc = html;
  try {
    await new Promise((resolve, reject) => {
      frame.addEventListener(DONE, resolve, { once: true });
      stop.addEventListener('abort', () => reject(stop.reason), { once: true });
      document.documentElement.append(frame);
    });
    // Without what that script adds, less would be sent than GameBanana's own page sends.
    if (frame.dataset.failed !== undefined) throw new Error('A script of the form failed.');
    return readCopy(frame.contentDocument!);
  } finally {
    frame.remove();
  }
}

/** GameBanana's form for a new post, as it is now. Rejects with `FormRefused` or `FormGone`, or with the reason of the signal. */
export async function openForm(slug: string, game: number | null, signal: AbortSignal): Promise<FormCopy> {
  const path = `${slug}/add${game === null ? '' : `?gameid=${game}`}`;
  const stop = AbortSignal.any([signal, AbortSignal.timeout(LONGEST)]);
  try {
    const html = await pageGet(path, { timeoutMs: LONGEST, signal: stop });
    const page = parse(html);
    if (isForGuest(page)) throw new FormGone('login');
    if (!page.querySelector('form.MainForm')) throw refusalOn(page);
    const copy = await readInFrame(cleanPage(html), stop);
    return { ...copy, action: new URL(copy.action, gb(path)).href };
  } catch (error) {
    signal.throwIfAborted();
    throw error instanceof FormGone || error instanceof FormRefused ? error : new FormGone('failed', { cause: error });
  }
}
