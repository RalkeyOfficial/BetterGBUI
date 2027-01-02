import { computed, type ComputedRef, getCurrentScope, onScopeDispose, reactive, ref, type Ref, shallowReactive, shallowRef, watch } from 'vue';
import type { UploadLimits } from '../../form/copy';
import { endingOf, isPicture, prepare } from '../../form/picture';
import { dropFile, keepFile } from '../../form/unfinished';
import { versionIn } from '../../form/upload';
import { newId, type Picture, type PostFile, type PostValues } from '../../form/values';
import type { Uploaded } from '../../form/write';
import { size } from '../format';
import type { UploadState, useUploads } from './useUploads';

export type Kind = 'picture' | 'file';
/** `missing` is for what the browser did not keep, and `refused` for what cannot be uploaded as it is. */
export type FileState = { at: 'missing' } | { at: 'refused'; why: string } | { at: 'preparing' } | UploadState;
type Limits = { pictures: UploadLimits; files: UploadLimits };

const KINDS: Kind[] = ['picture', 'file'];
const PLACES = { picture: 'pictures', file: 'files' } as const;

const { compare } = new Intl.Collator('en', { numeric: true });
const withoutEnding = (name: string) => name.replace(/\.[^.]*$/, '');
/** `2.png` before `10.png`, and `mod.zip` before `mod-small.zip`. */
const byName = (a: { name: string }, b: { name: string }) => compare(withoutEnding(a.name), withoutEnding(b.name)) || compare(a.name, b.name);
const namesOf = (list: { name: string }[]) => list.map(({ name }) => name).join(', ');

const inWords = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list.join());
const ZIP_FIRST = 'Put it in a zip first.';
const tooMany = (kind: Kind, { slots }: UploadLimits) => `GameBanana takes at most ${slots} ${PLACES[kind]}.`;
/** Why it cannot be uploaded, as far as that shows on the outside. Without the limits of the form less is known. */
function whyNot(kind: Kind, file: File, limits: UploadLimits | undefined): string {
  if (!file.size) return 'An empty file cannot be uploaded.';
  if (kind === 'picture') return isPicture(file) ? '' : 'This only takes pictures.';
  if (!limits) return '';
  const { formats, bytes } = limits;
  if (!formats.includes(endingOf(file.name))) return `GameBanana only takes ${inWords(formats)} here.${formats.includes('zip') ? ` ${ZIP_FIRST}` : ''}`;
  return file.size > bytes ? `GameBanana takes files of at most ${size(bytes)}.` : '';
}

/** Names with the same reason belong in one sentence. */
class Refusals {
  private readonly names = new Map<string, string[]>();
  add(name: string, why: string): void {
    this.names.set(why, [...(this.names.get(why) ?? []), name]);
  }
  get said(): string[] {
    return [...this.names].map(([why, names]) => `${names.join(', ')} ${names.length === 1 ? 'was' : 'were'} not added. ${why}`);
  }
}

interface Given {
  account: number;
  draft: string;
  values: Ref<PostValues>;
  /** The names of what the browser did not keep. */
  lost: Ref<string[]>;
  /** What it did keep, by the ids in the values. */
  found: Map<string, File>;
  limits: () => Limits | null;
  /** Whether the form that gives the limits is still on its way. */
  isLoading: () => boolean;
  uploads: ReturnType<typeof useUploads>;
}

/**
 * The pictures and files of a post. What stands in the values is what is posted, in that order.
 * Each of them is kept with the unfinished post, prepared and uploaded from here, and what is no longer in the values is stopped and removed.
 */
export function useFiles({ account, draft, values, lost, found, limits, isLoading, uploads }: Given) {
  /** What is there to upload. Of a picture that was converted, this is the new one. */
  const files = shallowReactive(new Map<string, File>());
  const urls = shallowReactive(new Map<string, string>());
  /** Pictures that cannot be prepared, with the reason. */
  const broken = shallowReactive(new Map<string, string>());
  /** What went on to be uploaded. */
  const ready = shallowReactive(new Set<string>());
  const noRoom = shallowReactive(new Set<string>());
  const keeping = ref(0);
  /** Everything that had a place, also when it is no longer there. */
  const known = new Set<string>();
  let isOver = false;

  const listOf = (kind: Kind): (Picture | PostFile)[] => values.value[PLACES[kind]];
  const all = () => KINDS.flatMap(listOf);
  const limitsOf = (kind: Kind) => limits()?.[PLACES[kind]];

  function put(kind: Kind, id: string, file: File): void {
    files.set(id, file);
    if (kind === 'file') return;
    hide(id);
    urls.set(id, URL.createObjectURL(file));
  }
  function hide(id: string): void {
    const url = urls.get(id);
    if (url) URL.revokeObjectURL(url);
    urls.delete(id);
  }
  async function keep(id: string): Promise<void> {
    const file = files.get(id)!;
    keeping.value++;
    const worked = await keepFile(account, draft, id, file);
    keeping.value--;
    if (files.get(id) !== file) return;
    if (worked) noRoom.delete(id);
    else noRoom.add(id);
  }
  function discard(id: string): void {
    known.delete(id);
    uploads.remove(id);
    hide(id);
    for (const one of [files, broken, ready, noRoom]) one.delete(id);
    void dropFile(account, draft, id).then(() => {
      // There can be room now for what was too large.
      if (!isOver) for (const other of [...noRoom]) void keep(other);
    });
  }

  const refusals = computed(() => {
    const reasons = new Map<string, string>();
    for (const kind of KINDS) {
      const limit = limitsOf(kind);
      let places = limit?.slots ?? Infinity;
      for (const { id } of listOf(kind)) {
        const file = files.get(id);
        const why = broken.get(id) ?? ((file && whyNot(kind, file, limit)) || (places ? '' : tooMany(kind, limit!)));
        if (why) reasons.set(id, why);
        else places--;
      }
    }
    return reasons;
  });
  function stateOf(id: string): FileState {
    if (!files.has(id)) return { at: 'missing' };
    const why = refusals.value.get(id);
    if (why) return { at: 'refused', why };
    return ready.has(id) ? uploads.stateOf(id) : { at: 'preparing' };
  }

  function send(kind: Kind, id: string): void {
    ready.add(id);
    uploads.add(kind, id, files.get(id)!);
  }
  const isNext = ({ id }: { id: string }) => files.has(id) && !ready.has(id) && !refusals.value.has(id);
  let isPreparing = false;
  /** One at a time, because a large picture takes a lot of memory. */
  async function prepareAll(): Promise<void> {
    if (isPreparing) return;
    isPreparing = true;
    for (;;) {
      const limit = isOver ? undefined : limitsOf('picture');
      const id = limit && values.value.pictures.find(isNext)?.id;
      if (!id) break;
      const file = files.get(id)!;
      const made = await prepare(file, limit).catch((error: Error) => (error.constructor === Error ? error.message : 'This picture could not be prepared. Choose another one.'));
      const one = values.value.pictures.find((picture) => picture.id === id);
      if (isOver || !one || files.get(id) !== file) continue;
      if (typeof made === 'string') {
        broken.set(id, made);
        continue;
      }
      // Without one, it can be a picture that was converted before the page was closed.
      if (made.note) one.note = made.note;
      if (made.file !== file) {
        put('picture', id, made.file);
        void keep(id);
      }
      send('picture', id);
    }
    isPreparing = false;
  }
  /** Makes everything follow what is in the values now. */
  function tend(): void {
    if (isOver) return;
    const there = new Set(all().map(({ id }) => id));
    for (const id of known) if (!there.has(id)) discard(id);
    there.forEach((id) => known.add(id));
    if (!limits()) return;
    for (const one of values.value.files.filter(isNext)) send('file', one.id);
    void prepareAll();
  }

  // What was kept, but not what stands for a file that was not. Two can have the same name, and those without a file count first.
  const gone = [...lost.value];
  const without = all().filter(({ id }) => !found.has(id));
  for (const { name } of without) if (gone.includes(name)) gone.splice(gone.indexOf(name), 1);
  for (const kind of KINDS) for (const { id, name } of listOf(kind)) if (found.has(id) && !gone.includes(name)) put(kind, id, found.get(id)!);
  for (const id of found.keys()) known.add(id);
  watch(refusals, tend, { immediate: true });
  watch(() => all().filter(({ id }) => !files.has(id) || noRoom.has(id)).map(({ name }) => name), (names) => {
    if (names.join('\n') !== lost.value.join('\n')) lost.value = names;
  }, { immediate: true });

  /** Why others were not added. */
  const refused = reactive<Record<Kind, string[]>>({ picture: [], file: [] });
  const went = ref<{ kind: Kind; count: number; refused: string[] }[]>([]);
  const placeOf = (id: string) => values.value.files.findIndex((one) => one.id === id);
  const guess = ref({ version: '', id: '', at: 0 });
  /** The version that was taken from the name of a file, as long as that is there and nothing came before it. */
  const guessed = computed(() => (placeOf(guess.value.id) >= 0 && placeOf(guess.value.id) <= guess.value.at ? guess.value.version : ''));

  function takeVersion({ id, version }: PostFile): void {
    if (!version || values.value.version.trim()) return;
    values.value.version = version;
    guess.value = { version, id, at: placeOf(id) };
  }
  /** Puts a file in the place of another one. It gets a new id, so what was kept under the old one never comes back. */
  function swap(kind: Kind, old: string, file: File): void {
    const id = newId();
    put(kind, id, file);
    if (kind === 'picture') Object.assign(values.value.pictures.find((one) => one.id === old)!, { id, name: file.name, note: undefined });
    else {
      const one = values.value.files.find((row) => row.id === old)!;
      const version = versionIn(file.name);
      const isTyped = one.version && one.version !== versionIn(one.name);
      Object.assign(one, { id, name: file.name, size: file.size, version: isTyped ? one.version : version || one.version });
      takeVersion({ ...one, version });
    }
    void keep(id);
  }
  function add(kind: Kind, given: File[], { folders = [], isPasted = false }: { folders?: string[]; isPasted?: boolean } = {}): void {
    const limit = limitsOf(kind);
    const no = new Refusals();
    folders.forEach((name) => no.add(name, `A folder cannot be uploaded. ${ZIP_FIRST}`));
    let count = 0;
    for (const file of [...given].sort(byName)) {
      const { name } = file;
      // Every picture that was copied out of a program or page has the same name, so that says nothing.
      const missing = isPasted && /^image\.\w+$/.test(name) ? undefined : listOf(kind).find((one) => one.name === name && !files.has(one.id));
      const why = whyNot(kind, file, limit) || (limit && !missing && listOf(kind).length >= limit.slots ? tooMany(kind, limit) : '');
      if (why) {
        no.add(name, why);
        continue;
      }
      count++;
      if (missing) {
        swap(kind, missing.id, file);
        continue;
      }
      const id = newId();
      put(kind, id, file);
      if (kind === 'picture') values.value.pictures.push({ id, name, caption: '' });
      else {
        const one = { id, name, size: file.size, about: '', version: versionIn(name) };
        values.value.files.push(one);
        takeVersion(one);
      }
      void keep(id);
    }
    refused[kind] = no.said;
    went.value.push({ kind, count, refused: no.said });
  }
  /** What was added together is sorted by name. What was missing goes back to its own place. */
  function choose(kind: Kind, given: File[]): void {
    went.value = [];
    if (given.length) add(kind, given);
  }
  function paste(pictures: File[]): void {
    went.value = [];
    add('picture', pictures, { isPasted: true });
  }
  /** Pictures go to the pictures and everything else to the files, wherever it was dropped. */
  function drop(given: File[], folders: string[] = []): void {
    went.value = [];
    const pictures = given.filter(isPicture);
    const others = given.filter((file) => !isPicture(file));
    if (pictures.length) add('picture', pictures);
    if (others.length || folders.length) add('file', others, { folders });
  }
  /** For one that is missing or that cannot be uploaded. False when this one cannot be uploaded either. */
  function replace(id: string, file: File): boolean {
    const kind = KINDS.find((one) => listOf(one).some((item) => item.id === id))!;
    const why = whyNot(kind, file, limitsOf(kind));
    const no = new Refusals();
    if (why) no.add(file.name, why);
    else swap(kind, id, file);
    refused[kind] = no.said;
    return !why;
  }
  function remove(id: string): void {
    for (const kind of KINDS) {
      const list = listOf(kind);
      const at = list.findIndex((one) => one.id === id);
      if (at >= 0) list.splice(at, 1);
    }
  }

  const orderNow = () => values.value.pictures.map(({ id }) => id);
  /** The order from before it was sorted, and the one after that. */
  const sorted = shallowRef<{ before: string[]; after: string } | null>(null);
  /** Nothing changed the order since. */
  const isSorted = computed(() => sorted.value?.after === orderNow().join());
  /** By name, and back again. */
  function sortPictures(): void {
    const before = orderNow();
    if (isSorted.value) {
      const own = sorted.value!.before;
      values.value.pictures.sort((a, b) => own.indexOf(a.id) - own.indexOf(b.id));
      sorted.value = null;
      return;
    }
    values.value.pictures.sort(byName);
    const after = orderNow().join();
    sorted.value = after === before.join() ? null : { before, after };
  }

  /** What keeps these from being posted, in a sentence, or empty. */
  const problems = computed(() => Object.fromEntries(KINDS.map((kind) => {
    const at = (state: FileState['at']) => listOf(kind).filter(({ id }) => stateOf(id).at === state);
    const [missing, no, failed] = [at('missing'), at('refused'), at('failed')];
    return [kind, [
      missing.length && `${namesOf(missing)} ${missing.length === 1 ? 'has' : 'have'} to be chosen again.`,
      no.length && `${namesOf(no)} cannot be uploaded. Choose something else or take it out.`,
      failed.length && `${namesOf(failed)} ${failed.length === 1 ? 'was' : 'were'} not uploaded. Try again or take it out.`,
    ].filter(Boolean).join(' ')];
  })) as Record<Kind, string>);
  const stuck = (kind: Kind): string => problems.value[kind];

  const isGoing = ({ id }: { id: string }) => ['preparing', 'waiting', 'busy'].includes(stateOf(id).at);
  /** Something is prepared, uploaded or kept. What waits for the form does not count. */
  const isBusy: ComputedRef<boolean> = computed(() => keeping.value > 0 || (limits() !== null && all().some(isGoing)));
  /** The names of what is there, but too large for the browser to keep. */
  const unkept = (kind: Kind): string[] => listOf(kind).filter(({ id }) => noRoom.has(id) && stateOf(id).at !== 'preparing').map(({ name }) => name);

  const scope = getCurrentScope()!;
  const leaving = new Set<() => void>();
  /** What GameBanana gave for everything that is in the values now. Waits for what is still on its way, and rejects with a sentence when something cannot be posted or will never be there. */
  function uploaded(): Promise<Uploaded> {
    const ids = all().map(({ id }) => id);
    function whyNever(): string {
      if (isOver) return 'The page was left.';
      const there = new Set(all().map(({ id }) => id));
      if (ids.some((id) => !there.has(id))) return 'Something was taken out or replaced meanwhile. Try again.';
      if (!limits() && !isLoading()) return "GameBanana's form is not there, so nothing can be uploaded. Load it again first.";
      return stuck('file') || stuck('picture');
    }
    return new Promise((resolve, reject) => {
      let isDone = false;
      const end = (tell: () => void) => {
        if (isDone) return;
        isDone = true;
        leaving.delete(check);
        stopWatching?.();
        tell();
      };
      const check = () => {
        const why = whyNever();
        if (why) end(() => reject(new Error(why)));
        else if (ids.every((id) => stateOf(id).at === 'done')) end(() => uploads.settle(ids).then(resolve, reject));
      };
      leaving.add(check);
      const stopWatching = isOver ? undefined : scope.run(() => watch(() => [whyNever(), ...ids.map((id) => stateOf(id).at)], check));
      check();
    });
  }

  /** Nothing is prepared, uploaded or kept after this. */
  function stop(): void {
    isOver = true;
    for (const id of known) uploads.remove(id);
    [...leaving].forEach((check) => check());
  }
  onScopeDispose(() => {
    stop();
    for (const id of [...urls.keys()]) hide(id);
  });

  return { choose, paste, drop, replace, remove, again: uploads.again, renew: uploads.renew, sortPictures, isSorted, stateOf, urlOf: (id: string) => urls.get(id) ?? '', refused, went, guessed, stuck, unkept, isBusy, uploaded, stop };
}
