import { plainText } from '../nav/html';
import { gb } from '../origin';

export class ApiError extends Error {
  constructor(
    readonly kind: 'http' | 'timeout' | 'shape' | 'network',
    readonly status?: number,
    /** What GameBanana says about it, if anything. */
    readonly reason = '',
    /** GameBanana's name for the problem, if anything. */
    readonly code = '',
  ) {
    super(`GameBanana's data feed failed: ${kind}${status ? ` ${status}` : ''}`);
  }
}

/** A form with mistakes has a message for each field, anything else has one for all. */
function reasonOf(body: any): string {
  const fields = body?._aErrorData && typeof body._aErrorData === 'object' ? Object.values<any>(body._aErrorData) : [];
  const said = fields.map((f) => f?._sErrorMessage).find((m) => typeof m === 'string' && m) ?? body?._sErrorMessage;
  return typeof said === 'string' ? plainText(said) : '';
}

const codeOf = (body: any): string => (typeof body?._sErrorCode === 'string' ? body._sErrorCode : '');

/** In Firefox the `fetch` of an extension cannot go to sites it has no permission for, and does not say which page asks. That of the page can, and does. */
export const pageFetch: typeof fetch = (...request) => ((globalThis as { content?: { fetch: typeof fetch } }).content ?? globalThis).fetch(...request);

/** Asks once and gives whatever comes back. */
async function answerTo(path: string, init: RequestInit, timeoutMs: number, root = '/apiv13/', cancel?: AbortSignal, get = fetch): Promise<Response> {
  try {
    return await get(gb(root + path), {
      ...init,
      credentials: 'include',
      signal: AbortSignal.any([AbortSignal.timeout(timeoutMs), ...(cancel ? [cancel] : [])]),
    });
  } catch (error) {
    cancel?.throwIfAborted();
    throw new ApiError((error as Error).name === 'TimeoutError' ? 'timeout' : 'network');
  }
}

async function request(...ask: Parameters<typeof answerTo>): Promise<Response> {
  const response = await answerTo(...ask);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError('http', response.status, reasonOf(body), codeOf(body));
  }
  return response;
}

async function read<T>(response: Response, cancel?: AbortSignal): Promise<T> {
  let body: any;
  try {
    body = await response.json();
  } catch (error) {
    cancel?.throwIfAborted();
    const { name } = error as Error;
    // Anything else is a connection that broke halfway.
    throw new ApiError(name === 'TimeoutError' ? 'timeout' : name === 'SyntaxError' ? 'shape' : 'network');
  }
  if (body?._sErrorCode) throw new ApiError('http', response.status, reasonOf(body), codeOf(body));
  return body;
}

/** A page of a post asks for a lot. More at once than this only makes GameBanana slower. */
const AT_ONCE = 5;
let running = 0;
const waiting: (() => void)[] = [];

function myTurn(cancel?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = () => {
      cancel?.removeEventListener('abort', leave);
      resolve();
    };
    const leave = () => {
      waiting.splice(waiting.indexOf(start), 1);
      reject(cancel!.reason);
    };
    cancel?.addEventListener('abort', leave, { once: true });
    waiting.push(start);
  });
}

async function inTurn<T>(get: () => Promise<T>, cancel?: AbortSignal): Promise<T> {
  cancel?.throwIfAborted();
  if (running >= AT_ONCE) await myTurn(cancel);
  else running++;
  try {
    return await get();
  } finally {
    // The next one takes over this place.
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

export interface Ask {
  timeoutMs?: number;
  /** Cancels the request, also while it waits for its turn. */
  signal?: AbortSignal;
}

// GameBanana lets browsers keep a guest's answer for ten minutes, which would outlive logging in.
export const apiGet = <T>(path: string, { timeoutMs = 10_000, signal }: Ask = {}): Promise<T> =>
  inTurn(async () => read<T>(await request(path, { cache: 'no-store' }, timeoutMs, undefined, signal), signal), signal);

/** One of GameBanana's own pages, for what only its HTML says. */
export const pageGet = (path: string, { timeoutMs = 10_000, signal }: Ask = {}): Promise<string> =>
  inTurn(async () => (await request(path, { cache: 'no-store' }, timeoutMs, '/', signal)).text(), signal);

/** Changes something on the account and gives the answer. A form can hold files. */
export async function apiSend<T>(method: 'POST' | 'PATCH' | 'DELETE', path: string, body?: object): Promise<T> {
  if (body instanceof FormData) return read(await request(path, { method, body }, 120_000));
  const json = body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
  return read(await request(path, { method, ...json }, 20_000));
}

/** Sends a file, or a piece of one, to an address outside the data feed, as GameBanana's own page does with jQuery. */
export async function fileSend<T>(path: string, form: FormData, { timeoutMs = 60_000, signal }: Ask, headers?: Record<string, string>): Promise<T> {
  return read(await request(path, { method: 'POST', body: form, headers: { ...headers, 'X-Requested-With': 'XMLHttpRequest' } }, timeoutMs, '/', signal), signal);
}

/** Sends a form to one of GameBanana's own pages, as a browser does, and follows a redirect, never to a page the browser kept. Gives the answer as it is, because where it ended can say more than its status. */
export function formSend(path: string, entries: [string, string][], { timeoutMs = 60_000, signal }: Ask = {}): Promise<Response> {
  const body = new URLSearchParams(entries.map((entry) => entry.map((one) => one.replace(/\r\n?|\n/g, '\r\n')))).toString();
  return answerTo(path, { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body }, timeoutMs, '', signal, pageFetch);
}

export async function apiPatch(path: string, body: object = {}): Promise<void> {
  const headers = { 'content-type': 'application/json' };
  // Keepalive, because the click that causes it may also leave the page.
  await request(path, { method: 'PATCH', headers, body: JSON.stringify(body), keepalive: true }, 10_000);
}
