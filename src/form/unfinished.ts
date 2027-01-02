import { type Draft, draftsOf, dropDraft, keepDraft, readDrafts } from '../drafts';
import { now } from '../ui/format';
import { emptyValues, LONG_TEXTS, type LongText, type PostValues } from './values';

/** A new post that was not sent yet. */
export interface Unfinished {
  model: string;
  game: { id: number; name: string; icon: string };
  /** The step it stopped at, counted from 0. */
  step: number;
  values: PostValues;
  /** Recommended parts that were left out. */
  skipped: string[];
  /** Names of pictures and files that are not kept. */
  missing: string[];
  /** Names of pictures for a text that were still on their way. */
  pending?: Partial<Record<LongText, string[]>>;
  /** Not there when it never went to GameBanana. */
  went?: Went;
}
/** What is known of the times it went to GameBanana, to find out whether it is there. It stays, whatever the answer was. */
export interface Went {
  /** The first time, in seconds. */
  at: number;
  /** Every title it went out with. */
  titles: string[];
  /** Posts with such a title of which the user said they are another one. */
  known: number[];
  /** Whether it ever went out as private. */
  isPrivate: boolean;
}

/** All files of one post together. */
const MOST = 100_000_000;
const ROOT = 'New/';
const placeOf = (draft: string): string => ROOT + draft;

export const newDraftId = (): string => crypto.randomUUID().slice(0, 8);

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const textsIn = (value: unknown): string[] => (Array.isArray(value) ? value.filter((one) => typeof one === 'string') : []);

/** Gives what is missing, or is something else than it should be, its empty value. */
function filled<T>(value: unknown, empty: T): T {
  if (!isObject(empty)) return typeof value === typeof empty && Array.isArray(value) === Array.isArray(empty) ? (value as T) : empty;
  if (!isObject(value)) return empty;
  return { ...value, ...Object.fromEntries(Object.entries(empty).map(([key, one]) => [key, filled(value[key], one)])) } as T;
}

// In Firefox, what comes from the store is of the page, and nothing of the extension can be added to a list in it.
const copied = <T>(value: T): T => JSON.parse(JSON.stringify(value));

/** Another version of the extension can have kept it, with more or less in it. Null when it is no post. */
function read(value: unknown): Unfinished | null {
  if (!isObject(value) || typeof value.model !== 'string' || !isObject(value.game) || !isObject(value.values)) return null;
  const { model, step, skipped, missing, pending, went } = value;
  const game = filled(value.game, { id: 0, name: '', icon: '' });
  return game.id
    ? copied({
        model, game, step: filled(step, 0), values: filled(value.values, emptyValues()), skipped: textsIn(skipped), missing: textsIn(missing),
        ...(isObject(pending) && { pending: Object.fromEntries(LONG_TEXTS.flatMap((of) => (textsIn(pending[of]).length ? [[of, textsIn(pending[of])]] : []))) }),
        ...(isObject(went) && { went: { at: filled(went.at, 0), titles: textsIn(went.titles), known: Array.isArray(went.known) ? went.known.filter((one) => typeof one === 'number') : [], isPrivate: went.isPrivate === true } }),
      })
    : null;
}

/** With the time it went to GameBanana without an answer, or 0. False when the browser keeps nothing. */
export const keepUnfinished = (account: number, draft: string, post: Unfinished, sentAt = 0): Promise<boolean> =>
  // The browser cannot keep what Vue watches, so it gets a copy.
  keepDraft(account, placeOf(draft), { at: sentAt || now(), sent: sentAt > 0, value: copied(post) });

type Listed = { id: string; at: number; sent: boolean; post: Unfinished };
/** The newest first. Rejects when the browser does not give them. */
export async function readUnfinished(account: number): Promise<Listed[]> {
  const all = await readDrafts<unknown>(account, ROOT);
  return all
    .flatMap(({ place, draft }) => {
      const id = place.slice(ROOT.length);
      // Those below it are its files.
      const post = id.includes('/') ? null : read(draft?.value);
      return post ? [{ id, at: filled(draft.at, 0), sent: draft.sent === true, post }] : [];
    })
    .sort((a, b) => b.at - a.at);
}
/** The same, but none when the browser does not give them. Never rejects. */
export const listUnfinished = (account: number): Promise<Listed[]> => readUnfinished(account).catch(() => []);

/** What changes the files goes one after the other, so that together they stay below the limit. Gives false after an error, and goes on with the next. */
let last: Promise<unknown> = Promise.resolve();
const inTurn = (act: () => Promise<boolean>): Promise<boolean> => {
  const mine = last.then(act).catch(() => false);
  last = mine;
  return mine;
};

const filesPlace = (draft: string): string => `${placeOf(draft)}/`;
const filesIn = (kept: { place: string; draft: Draft<unknown> }[], start: string): Map<string, File> =>
  new Map(kept.flatMap(({ place, draft }) => (draft?.value instanceof File ? [[place.slice(start.length), draft.value]] : [])));

/** False when there is no room for it, or the browser does not take it. What was there under this id is gone then too. */
export const keepFile = (account: number, draft: string, id: string, file: File): Promise<boolean> =>
  inTurn(async () => {
    const start = filesPlace(draft);
    // First, so that an older file never comes back in place of the one on screen.
    if (!(await dropDraft(account, start + id))) return false;
    const others = filesIn(await readDrafts(account, start), start);
    const together = [...others.values()].reduce((sum, { size }) => sum + size, file.size);
    return together <= MOST && keepDraft(account, start + id, { at: now(), sent: false, value: file });
  });

export const dropFile = (account: number, draft: string, id: string): Promise<boolean> => inTurn(() => dropDraft(account, filesPlace(draft) + id));

/** The files that are kept with a post, by their id. */
export const filesKept = async (account: number, draft: string): Promise<Map<string, File>> => filesIn(await draftsOf(account, filesPlace(draft)), filesPlace(draft));

/** Takes its files along. Only for who has it, see `claim`. */
export const dropUnfinished = (account: number, draft: string): Promise<boolean> => inTurn(() => dropDraft(account, placeOf(draft)));

/** Only there in Firefox. */
declare const exportFunction: undefined | (<T>(act: T, target: Window) => T);

/** Keeps other tabs from changing or posting it, until what this gives is called or the tab closes. Null when one of them has it. */
export function claim(draft: string): Promise<(() => void) | null> {
  const unguarded = () => {};
  return new Promise((resolve) => {
    // Without locks nobody knows of the other tabs, and writing goes before that.
    if (!navigator.locks) return resolve(unguarded);
    const hold = (lock: Lock | null) => (lock ? new window.Promise<void>((free) => resolve(free)) : resolve(null));
    // Firefox lets go at once when it gets a promise of the extension, because it only waits for one of the page.
    const given = typeof exportFunction === 'function' ? exportFunction(hold, window) : hold;
    navigator.locks.request(`bgbui:draft:${draft}`, { ifAvailable: true }, given).catch(() => resolve(unguarded));
  });
}
