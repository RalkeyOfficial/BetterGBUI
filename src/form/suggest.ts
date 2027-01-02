import { ApiError, pageGet } from '../api/client';
import { count, nameFrom, text as textOf } from '../api/entries';
import { searchList } from '../api/lists';
import { loadPost } from '../api/post';
import { sublog } from '../api/profileLists';
import { asks, kept, queryClient } from '../queries/client';
import { keys } from '../queries/keys';
import type { Need } from './values';
import { LEVELS, STATES } from './write';

// What can be filled in with a click. All of these reject when GameBanana does not answer, so that a search that failed does not look like one without results. Typing by hand never waits for them.

/** Fewer letters than this find too much. */
const LEAST = 2;
const AT_MOST = 5;
/** Kinds of posts with requirements like those of a mod. */
const WITH_NEEDS = ['Mod', 'Tool', 'Sound', 'Script', 'Model'];

/** What came of those that worked. Fails only when none of them did. */
async function ofThose<T>(asked: Promise<T>[]): Promise<T[]> {
  const all = await Promise.allSettled(asked);
  const worked = all.flatMap((one) => (one.status === 'fulfilled' ? [one.value] : []));
  const failed = all.find((one) => one.status === 'rejected');
  if (failed && !worked.length) throw failed.reason;
  return worked;
}

/** Tools first, then mods. `about` tells those with the same name apart. Rejects when the signal stops it. */
export async function findNeeds(text: string, signal: AbortSignal): Promise<{ name: string; url: string; about: string }[]> {
  const term = text.trim();
  if (term.length < LEAST) return [];
  const pages = await ofThose(['Tool', 'Mod'].map((model) => searchList({ term, model, fields: ['name'] })(1, signal)));
  signal.throwIfAborted();
  return pages.flatMap(({ items }) => items.slice(0, AT_MOST).map(({ name, url, kind, game }) => ({ name, url, about: game ? `${kind} for ${game.name}` : `${kind} on GameBanana` })));
}

/** The level and state are empty when the post did not say them. */
export type EarlierNeed = Pick<Need, 'name' | 'url' | 'level' | 'state'>;

async function readNeeds(member: number, signal: AbortSignal): Promise<EarlierNeed[]> {
  const { items } = await sublog(member, { sort: 'date', down: true, name: '' })(1, signal);
  const posts = await ofThose(items.filter((one) => WITH_NEEDS.includes(one.model)).slice(0, AT_MOST).map((one) => loadPost(one.model, one.id, signal)));
  const found = new Map<string, EarlierNeed>();
  for (const { name, url, note, kind } of posts.flatMap((post) => post.needs ?? [])) {
    const known = found.get(name.toLowerCase());
    const said = <T extends string>(words: T[]) => words.find((word) => word === note || word === kind);
    if (!known) found.set(name.toLowerCase(), { name, url, level: said(LEVELS) ?? '', state: said(STATES) ?? '' });
    else known.url ||= url;
  }
  return [...found.values()];
}
/** The requirements of a member's five latest posts that can have them, the newest first. Kept until they post something, or for ten minutes after they were loaded. */
export const earlierNeeds = (member: number): Promise<EarlierNeed[]> =>
  queryClient.fetchQuery({ queryKey: [...keys.member(member), 'earlier needs'], queryFn: asks((signal) => readNeeds(member, signal)), staleTime: Infinity });

/** Asks what GameBanana's own forms ask. It calls its JSON a page, and says `false` for nothing. */
async function askForm(name: string, params: Record<string, string>, signal: AbortSignal): Promise<Record<string, unknown>> {
  const said = await pageGet(`responders/${name}?${new URLSearchParams(params)}`, { signal });
  signal.throwIfAborted();
  let answer: any;
  try {
    answer = JSON.parse(said);
  } catch {
    throw new ApiError('shape');
  }
  if (answer?._sErrorCode) throw new ApiError('http', 200, textOf(answer._sErrorMessage), String(answer._sErrorCode));
  if (answer && typeof answer !== 'object') throw new ApiError('shape');
  return answer || {};
}

/** Members whose name starts with this. Rejects when the signal stops it. */
export async function findMembers(text: string, signal: AbortSignal): Promise<{ id: number; name: string }[]> {
  const name = text.trim();
  if (name.length < LEAST) return [];
  const rows = Object.values<any>(await askForm('us', { name }, signal));
  const found = rows.map((row) => ({ id: count(row?.[0]), name: nameFrom(row?.[1]) })).filter((one) => one.id && one.name);
  if (rows.length && !found.length) throw new ApiError('shape');
  return found;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isNothing = (value: unknown) => isObject(value) && !Object.keys(value).length;

/** The library of tags for a category, 0 for none yet. Each tag is written as it is sent, so it starts with its group: "Software Used: Blender" in "Software Used". */
export const tagsFor = (category: number): Promise<[group: string, tags: string[]][]> =>
  kept(keys.kept('tags', category), async (signal) => {
    const sets = Object.values(await askForm('sar', { method: 'Webpage\\Generic\\Edit\\EditForm\\Tags', section: 'Mod', catid: String(category) }, signal)).filter((set) => !isNothing(set));
    const lists = sets.flatMap((set) => (isObject(set) && !Array.isArray(set) ? Object.entries(set) : [])).filter((entry): entry is [string, Record<string, unknown>] => isObject(entry[1]));
    if (sets.length && !lists.length) throw new ApiError('shape');
    const groups = new Map<string, Set<string>>();
    for (const [title, tags] of lists) {
      const group = nameFrom(title);
      const names = Object.values(tags).map(nameFrom).filter(Boolean);
      if (names.length) groups.set(group, new Set([...(groups.get(group) ?? []), ...names.map((name) => `${group}: ${name}`)]));
    }
    if (!groups.size && lists.some(([, tags]) => !isNothing(tags))) throw new ApiError('shape');
    return [...groups].map(([group, tags]): [string, string[]] => [group, [...tags]]);
  });
