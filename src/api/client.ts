import { gb } from '../origin';

export class ApiError extends Error {
  constructor(
    readonly kind: 'http' | 'timeout' | 'shape' | 'network',
    readonly status?: number,
  ) {
    super(`GameBanana's data feed failed: ${kind}${status ? ` ${status}` : ''}`);
  }
}

async function request(path: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(gb(`/apiv13/${path}`), {
      ...init,
      credentials: 'include',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new ApiError((error as Error).name === 'TimeoutError' ? 'timeout' : 'network');
  }
  if (!response.ok) throw new ApiError('http', response.status);
  return response;
}

async function read<T>(response: Response): Promise<T> {
  let body: any;
  try {
    body = await response.json();
  } catch (error) {
    throw new ApiError((error as Error).name === 'TimeoutError' ? 'timeout' : 'shape');
  }
  if (body?._sErrorCode) throw new ApiError('http', response.status);
  return body;
}

/** A page of a post asks for a lot. More at once than this only makes GameBanana slower. */
const AT_ONCE = 5;
let running = 0;
const waiting: (() => void)[] = [];

export async function apiGet<T>(path: string, timeoutMs = 10_000): Promise<T> {
  if (running >= AT_ONCE) await new Promise<void>((resolve) => waiting.push(resolve));
  else running++;
  try {
    // GameBanana lets browsers keep a guest's answer for ten minutes, which would outlive logging in.
    return await read(await request(path, { cache: 'no-store' }, timeoutMs));
  } finally {
    // The next one takes over this place.
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

/** Changes something on the account and gives the answer. */
export const apiSend = async <T>(method: 'POST' | 'DELETE', path: string): Promise<T> => read(await request(path, { method }, 10_000));

export async function apiPatch(path: string, body: object = {}): Promise<void> {
  const headers = { 'content-type': 'application/json' };
  // Keepalive, because the click that causes it may also leave the page.
  await request(path, { method: 'PATCH', headers, body: JSON.stringify(body), keepalive: true }, 10_000);
}
