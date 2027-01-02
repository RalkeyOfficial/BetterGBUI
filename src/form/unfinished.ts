import { type Draft, draftsOf, dropDraft, keepDraft } from '../drafts';
import { now } from '../ui/format';
import { emptyValues, type PostValues } from './values';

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

/** Another version of the extension can have kept it, with more or less in it. Null when it is no post. */
function read(value: unknown): Unfinished | null {
  if (!isObject(value) || typeof value.model !== 'string' || !isObject(value.game) || !isObject(value.values)) return null;
  const { model, step, skipped, missing } = value;
  const game = filled(value.game, { id: 0, name: '', icon: '' });
  return game.id ? { model, game, step: filled(step, 0), values: filled(value.values, emptyValues()), skipped: textsIn(skipped), missing: textsIn(missing) } : null;
}

/** With the time it went to GameBanana without an answer, or 0. False when the browser keeps nothing. */
export const keepUnfinished = (account: number, draft: string, post: Unfinished, sentAt = 0): Promise<boolean> =>
  // The browser cannot keep what Vue watches, so it gets a copy.
  keepDraft(account, placeOf(draft), { at: sentAt || now(), sent: sentAt > 0, value: JSON.parse(JSON.stringify(post)) });

/** The newest first. Never rejects. */
export async function listUnfinished(account: number): Promise<{ id: string; at: number; sent: boolean; post: Unfinished }[]> {
  const all = await draftsOf<unknown>(account, ROOT);
  return all
    .flatMap(({ place, draft }) => {
      const id = place.slice(ROOT.length);
      // Those below it are its files.
      const post = id.includes('/') ? null : read(draft?.value);
      return post ? [{ id, at: filled(draft.at, 0), sent: draft.sent === true, post }] : [];
    })
    .sort((a, b) => b.at - a.at);
}

/** What changes the files goes one after the other, so that together they stay below the limit. */
let last: Promise<unknown> = Promise.resolve();
const inTurn = (act: () => Promise<boolean>): Promise<boolean> => {
  const mine = last.then(act);
  last = mine;
  return mine;
};

/** False when there is no more room for it. */
export const keepFile = (account: number, draft: string, id: string, file: File): Promise<boolean> =>
  inTurn(async () => {
    const others = await filesKept(account, draft);
    others.delete(id);
    const together = [...others.values()].reduce((sum, { size }) => sum + size, file.size);
    return together <= MOST && keepDraft(account, `${placeOf(draft)}/${id}`, { at: now(), sent: false, value: file });
  });

/** The files that are kept with a post, by their id. */
export async function filesKept(account: number, draft: string): Promise<Map<string, File>> {
  const start = `${placeOf(draft)}/`;
  const all: { place: string; draft: Draft<File> }[] = await draftsOf<File>(account, start);
  return new Map(all.map(({ place, draft: { value } }) => [place.slice(start.length), value]));
}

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
