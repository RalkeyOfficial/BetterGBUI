import { formSend } from '../api/client';
import { sublog } from '../api/profileLists';
import { plainName, plainText } from '../nav/html';
import { gb, ORIGIN } from '../origin';
import { FormGone, FormRefused, openForm, saysGuest } from './frame';
import { licenseText } from './licenses';
import type { PostValues } from './values';
import { NoPlace, strange, type Uploaded, write } from './write';

// The only place that makes a post. Until the request begins nothing is sent, and after that only a clear answer counts.

export type Sent =
  | { is: 'posted'; id: number }
  /** GameBanana said no, or something has no place on its form and nothing was sent. Messages by the id of the part, and the others. */
  | { is: 'refused'; parts: Record<string, string>; rest: string[] }
  /** It may have worked. `said` is what GameBanana says, if anything. */
  | { is: 'unclear'; said: string }
  /** Nothing was posted. `said` is for people, and empty when `why` says enough. */
  | { is: 'stopped'; why: 'login' | 'account' | 'strange' | 'failed'; said: string };

interface Ask {
  slug: string;
  game: number | null;
  account: number;
  /** Who is logged in now, asked anew. */
  who: () => Promise<number | null>;
  values: PostValues;
  /** Waits for the uploads. */
  done: () => Promise<Uploaded>;
}

/** What GameBanana says above a form with mistakes, wherever they are. */
const GENERAL = /^Woops\b/;
const LOGIN = gb('/members/account/login');
/** In seconds. */
const CLOCK_IS_OFF = 300;

/** Ends the sending before the request, with this as the outcome. */
class NotSent extends Error {
  constructor(readonly outcome: Sent) {
    super('Nothing was sent.');
  }
}
const stopped = (why: (Sent & { is: 'stopped' })['why'], said = ''): Sent => ({ is: 'stopped', why, said });
const unclear = (said = ''): Sent => ({ is: 'unclear', said });
const failed = (said: string) => new NotSent(stopped('failed', said));

/** Our own reasons are plain errors with a sentence. Those of the browser are not for people. */
const reasonIn = (error: unknown): string => (error instanceof Error && error.constructor === Error ? error.message : 'Something went wrong before it was sent. Try again.');

/** Waits for this, but no longer than the signal lasts. When it fails, `otherwise` says what stops the sending. */
function wait<T>(work: () => Promise<T>, signal: AbortSignal, otherwise: (error: unknown) => NotSent): Promise<T> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    work().then(resolve, (error) => reject(otherwise(error)));
  });
}

function whyNoForm(error: unknown): NotSent {
  if (error instanceof FormRefused) return failed(error.said);
  if (error instanceof FormGone && error.reason === 'login') return new NotSent(stopped('login'));
  return failed('GameBanana did not open its form. Try again in a moment.');
}

/** Everything up to the request: the address, and what to send. */
async function fillIn({ slug, game, account, who, values: given, done }: Ask, signal: AbortSignal): Promise<{ action: URL; entries: [string, string][] }> {
  // The uploads can take long, and what goes out is what was there at the click. This also copies what Vue watches.
  const values: PostValues = JSON.parse(JSON.stringify(given));
  const uploaded = await wait(done, signal, (error) => failed(reasonIn(error)));
  const copy = await wait(() => openForm(slug, game, signal), signal, whyNoForm);
  const action = new URL(copy.action);
  if (strange(copy).length || action.origin !== ORIGIN) throw new NotSent(stopped('strange'));
  const { id, name } = values.license;
  const license = id ? await wait(() => licenseText(id, name, new Date().getFullYear()), signal, () => failed('The text of the license could not be loaded. Try again in a moment.')) : '';
  // As late as possible, because a post in the name of someone else cannot be taken back.
  const now = await wait(who, signal, () => failed('GameBanana did not say who is logged in. Try again in a moment.'));
  if (now !== account) throw new NotSent(stopped(now === null ? 'login' : 'account'));
  return { action, entries: write(copy, values, { license }, uploaded) };
}

/** What GameBanana says on a form that came back. */
function messagesOn(page: Document): Sent {
  const sets = [...page.querySelectorAll('form.MainForm fieldset[id]')];
  const parts: Record<string, string> = {};
  const rest: string[] = [];
  for (const one of page.querySelectorAll('form.MainForm p.InputError')) {
    const said = plainText(one.innerHTML);
    const id = sets.find((set) => set.contains(one))?.id;
    if (!said) continue;
    if (id) parts[id] = [parts[id], said].filter(Boolean).join(' ');
    else rest.push(said);
  }
  rest.push(...[...page.querySelectorAll('ul.LogMessages li')].map((one) => plainText(one.innerHTML)).filter(Boolean));
  // The browser can send a form again when its connection breaks. This can be the answer to the second one, whose token was used.
  if (!Object.keys(parts).length) return unclear(rest.join(' '));
  return { is: 'refused', parts, rest: rest.filter((said) => !GENERAL.test(said)) };
}

/** The number of the post this is the address of, or 0. */
function postAt(address: string, slug: string): number {
  const { origin, pathname } = new URL(address);
  const [, section, id] = /^\/(\w+)\/(\d+)$/.exec(pathname) ?? [];
  return origin === ORIGIN && section === slug ? Number(id) : 0;
}

/** What the answer means. */
async function read(response: Response, slug: string): Promise<Sent> {
  const id = postAt(response.url, slug);
  if (id) return { is: 'posted', id };
  if (!response.ok) return unclear();
  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  const hasForm = page.querySelector('form.MainForm') !== null;
  // GameBanana takes no posts from guests. After a redirect to any other page it can have been taken.
  const { origin, pathname } = new URL(response.url);
  if (saysGuest(page)) return !hasForm && (!response.redirected || origin + pathname === LOGIN) ? stopped('login') : unclear();
  // A refused form stays at its own address.
  return hasForm && !response.redirected ? messagesOn(page) : unclear();
}

/** Sends a new post, at most once. Rejects with the reason of the signal when that stops before the request began. */
export async function sendPost(ask: Ask, signal: AbortSignal): Promise<Sent> {
  let form: Awaited<ReturnType<typeof fillIn>>;
  try {
    form = await fillIn(ask, signal);
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof NotSent) return error.outcome;
    if (error instanceof NoPlace) return { is: 'refused', parts: error.parts, rest: [] };
    return stopped('failed', reasonIn(error));
  }
  signal.throwIfAborted();
  try {
    return await read(await formSend(form.action.pathname + form.action.search, form.entries, { signal }), ask.slug);
  } catch {
    return unclear();
  }
}

const inOneLine = (title: string) => title.replace(/\s+/g, ' ').trim();

/** Far more than anyone posts in the time a draft is kept. */
const MOST_PAGES = 10;

/**
 * A new post of this member with this title, or one of these, from `since` on and a few minutes before that, because the clock can be off. Both times are in seconds. `sure` is false when it is older than `from`, and can be an earlier post.
 * Passes over those of which the number is known already. GameBanana may leave private ones out, so null does not say that there is none. Rejects when it could not look at all of them and found none.
 */
export async function findPost(account: number, model: string, title: string | string[], since: number, known: number[] = [], from = since): Promise<{ id: number; sure: boolean } | null> {
  const titles = [title].flat().flatMap((one) => [one, plainName(one)]).map(inOneLine);
  const isSure = (one: { added: number }) => one.added >= from;
  let older: { id: number; sure: false } | null = null;
  for (let page = 1; page <= MOST_PAGES; page++) {
    const list = await sublog(account, { sort: 'date', down: true, name: '' })(page).catch((error) => {
      if (!older) throw error;
    });
    if (!list) return older;
    const { items, done } = list;
    const same = items.filter((one) => one.model === model && one.added >= since - CLOCK_IS_OFF && !known.includes(one.id) && titles.includes(inOneLine(one.name)));
    const sure = same.find(isSure);
    if (sure) return { id: sure.id, sure: true };
    if (same[0]) older ??= { id: same[0].id, sure: false };
    if (done || (older && from === Infinity) || items.some((one) => one.added < since - CLOCK_IS_OFF)) return older;
  }
  if (older) return older;
  throw new Error('There are too many posts to look through.');
}
