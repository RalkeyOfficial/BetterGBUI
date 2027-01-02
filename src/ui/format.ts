/** 6498 as "6.5k". */
export function short(n: number): string {
  if (n >= 999_500) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 9950) return `${Math.round(n / 1e3)}k`;
  return n >= 1000 ? `${(n / 1e3).toFixed(1)}k` : String(n);
}

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
export const now = (): number => Date.now() / 1000;

/** How long ago, as "5m", "3h", "2d", "4mo" or "1y". */
export function ago(time: number, at = now()): string {
  const seconds = Math.max(0, at - time);
  if (seconds < HOUR) return `${Math.max(1, Math.floor(seconds / MINUTE))}m`;
  if (seconds < DAY) return `${Math.floor(seconds / HOUR)}h`;
  if (seconds < 31 * DAY) return `${Math.floor(seconds / DAY)}d`;
  if (seconds < 365 * DAY) return `${Math.floor(seconds / (30.42 * DAY))}mo`;
  return `${Math.floor(seconds / (365 * DAY))}y`;
}

/** The same in words, as "5 minutes". */
export function lasting(time: number, at = now()): string {
  const [, n, unit] = /^(\d+)(\w+)$/.exec(ago(time, at))!;
  return amount(Number(n), { m: 'minute', h: 'hour', d: 'day', mo: 'month', y: 'year' }[unit!]!);
}
export const longAgo = (time: number, at = now()): string => `${lasting(time, at)} ago`;

/** 1500000 bytes as "1.5 MB". */
export function size(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(bytes >= 1e7 ? 0 : 1)} MB`;
  return bytes >= 1000 ? `${Math.round(bytes / 1000)} KB` : `${bytes} B`;
}

/** A date and time to show when someone points at how long ago something was. */
export const moment = (time: number): string => new Date(time * 1000).toLocaleString('en', { dateStyle: 'long', timeStyle: 'short' });

/** A date, as "May 3, 2020". */
export const day = (time: number): string => new Date(time * 1000).toLocaleDateString('en', { dateStyle: 'long' });

/** "2027-01-31" as "31 January 2027", and nothing for a day that does not exist. */
export function dateOf(date: string): string {
  const at = new Date(date);
  return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(date) ? at.toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' }) : '';
}

export const isRecent = (time: number): boolean => now() - time < DAY;
export const full = (n: number): string => n.toLocaleString('en');
export const amount = (n: number, one: string, more = `${one}s`): string => `${full(n)} ${n === 1 ? one : more}`;

/** As many letters of a long name as fit, without its middle. What tells two of them apart often stands at the end. */
export const inMiddle = (name: string, most = 52): string => (name.length > most ? `${name.slice(0, most - 22)}…${name.slice(-21)}` : name);
