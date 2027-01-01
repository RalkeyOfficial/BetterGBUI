import { type Change, CHANGES } from '../../api/logs';

export interface Suggestion {
  version: string;
  about: string;
}

/** Null for what does not count up, such as a date or a name. */
function numbersIn(version: string): { v: string; numbers: number[] } | null {
  const [, v, ...parts] = /^(v?)(0|[1-9]\d*)(?:\.(0|[1-9]\d*))?(?:\.(0|[1-9]\d*))?$/i.exec(version.trim()) ?? [];
  if (v === undefined || parts.some((part) => /^(19|20)\d\d$/.test(part ?? ''))) return null;
  return { v, numbers: parts.filter(Boolean).map(Number) };
}

/** Versions that can come after this one, if it counts up. */
export function nextVersions(now: string): Suggestion[] {
  const read = numbersIn(now);
  if (!read) return [];
  const { v, numbers: [big, middle, small = 0] } = read;
  return [
    ...(middle === undefined ? [] : [{ version: `${v}${big}.${middle}.${small + 1}`, about: 'small fix' }]),
    { version: `${v}${big}.${(middle ?? 0) + 1}`, about: 'something new' },
    { version: `${v}${big! + 1}.0`, about: 'big change' },
  ];
}

/** How far the first is ahead of the second, or null when that cannot be told. */
function ahead(one: string, other: string): number | null {
  const [a, b] = [numbersIn(one)?.numbers, numbersIn(other)?.numbers];
  return a && b ? ([0, 1, 2].map((i) => (a[i] ?? 0) - (b[i] ?? 0)).find(Boolean) ?? 0) : null;
}

/** Versions for a new update, counting on from the newest of the version of the post and that of its last update. */
export function versionsFor(post: string, last: string): Suggestion[] {
  const by = ahead(post, last);
  const waiting = post !== '' && (by === null ? post !== last : by > 0);
  const next = nextVersions(!last || (by ?? 0) > 0 ? post : last).filter(({ version }) => version !== post);
  return waiting ? [{ version: post, about: 'on your post now' }, ...next] : next;
}

/** The changes in a pasted list, one on each line. */
export function readLines(text: string): Change[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const said = line.replace(/^\s*[-*+•](?=[\s\p{L}])/u, '').trim();
    const [, before = '', last] = /^(.*\S)\s*,\s*(\w+)$/.exec(said) ?? [];
    const kind = CHANGES.find((one) => one.toLowerCase() === last?.toLowerCase());
    if (kind) return { kind, text: before };
    return said ? { kind: '', text: said } : [];
  });
}
