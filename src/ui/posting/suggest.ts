import { type Change, CHANGES } from '../../api/logs';

/** Versions that can come after this one. Nothing for what does not count up, such as a date or a name. */
export function nextVersions(now: string): { version: string; about: string }[] {
  const [, v, ...parts] = /^(v?)(0|[1-9]\d*)(?:\.(0|[1-9]\d*))?(?:\.(0|[1-9]\d*))?$/i.exec(now.trim()) ?? [];
  if (v === undefined || parts.some((part) => /^(19|20)\d\d$/.test(part ?? ''))) return [];
  const [big, middle, small = 0] = parts.filter(Boolean).map(Number);
  return [
    ...(middle === undefined ? [] : [{ version: `${v}${big}.${middle}.${small + 1}`, about: 'small fix' }]),
    { version: `${v}${big}.${(middle ?? 0) + 1}`, about: 'something new' },
    { version: `${v}${big! + 1}.0`, about: 'big change' },
  ];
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
