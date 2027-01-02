import { computed, type ComputedRef, inject, type InjectionKey, onMounted, onScopeDispose, provide, reactive, ref, type Ref, shallowRef, type ShallowRef, watch } from 'vue';
import type { FormCopy } from '../../form/copy';
import { FormGone, FormRefused, openForm } from '../../form/frame';
import { licenseOf, licenseText } from '../../form/licenses';
import { dropUnfinished, keepUnfinished, type Unfinished, type Went } from '../../form/unfinished';
import { emptyValues, type PostValues } from '../../form/values';
import { strange, type Uploaded } from '../../form/write';
import { parseView, viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { queryClient } from '../../queries/client';
import { keys } from '../../queries/keys';
import { account, reloadAccount } from '../account';
import { useLoad } from '../browse/useLoad';
import { goTo, guardLeaving, setAddress, useAddress } from '../views/router';
import { answerOf, PARTS, type PartKey, STEPS } from './parts';
import { CHECK, hashOf, isEmpty, placeAt, stepOf } from './steps';
import { nameOfWay, useCategory } from './useCategory';
import { useFiles } from './useFiles';
import { useMe } from './useMe';
import { usePictures } from './usePictures';
import { type Todo, useTodo } from './useTodo';
import { isStale, useUploads } from './useUploads';

export interface FormState {
  values: Ref<PostValues>;
  /** GameBanana's form, or null as long as there is none that can be used. */
  copy: ShallowRef<FormCopy | null>;
  /** Who began the post. It is kept and sent for this account only. */
  account: number;
  game: { id: number; name: string; icon: string };
  /** Counted from 0. Setting it adds a place to the history. */
  step: Ref<number>;
  /** Recommended parts that were left out. */
  skipped: Ref<string[]>;
  /** What GameBanana said about a part, by its own id for it. It goes away when that part changes. */
  said: Ref<Record<string, string>>;
  /** The pictures and files of the post itself. */
  attached: ReturnType<typeof useFiles>;
  /** Those inside the long texts. */
  pictures: ReturnType<typeof usePictures>;
  /** The chosen category with those it is in, and how to choose another. */
  category: ReturnType<typeof useCategory>;
  /** Who posts it, whose name has to be loaded. */
  self: ReturnType<typeof useMe>;
  /** What is filled in for a part, in one line. */
  shown(part: PartKey): string;
  /** Opens a part of ours, or one of GameBanana by its id, wherever it is. */
  go(id: string): void;
}

/** What came of opening GameBanana's form. */
export type Opening = { is: 'loading' | 'ready' | 'failed' | 'login' | 'strange' } | { is: 'refused'; said: string; link: FormRefused['link'] };

/** What only the page itself needs. */
export interface Form extends FormState {
  /** Whether the browser ever kept something of it. */
  wasKept(): boolean;
  model: string;
  draft: string;
  /** When it went to GameBanana without an answer, or 0. */
  sentAt: Ref<number>;
  /** Every time it went there, whatever the answer was, or null. */
  went: Ref<Went | null>;
  /** Names of pictures and files that could not be kept. */
  lost: Ref<string[]>;
  opening: ShallowRef<Opening>;
  /** Opens GameBanana's form once more. */
  reopen(): void;
  /** What keeps it from being posted. */
  open: ComputedRef<PartKey[]>;
  /** What would make it better, also when it was left out. */
  advice: ComputedRef<{ part: PartKey; why: string }[]>;
  /** Why a part in `open` is there. */
  whyOf(part: PartKey): string;
  /** Everything that is open, also what is not in a part of ours. What stops the post comes first. */
  todo: ComputedRef<Todo[]>;
  /** Steps that were on screen, and those someone wanted to go on from. */
  seen: Set<number>;
  tried: Set<number>;
  /** Parts of one line that are open. */
  unfolded: Set<string>;
  /** The part to go to. Another object each time, so that it can be the same one again. */
  target: ShallowRef<{ part: string } | null>;
  /** Whether "Before you go on" is there. */
  asking: Ref<boolean>;
  /** Whether the browser has all of it. Null as long as there is nothing to keep. */
  kept: Ref<boolean | null>;
  /** Ends when everything up to now is kept, with whether that worked. */
  settled(): Promise<boolean>;
  /** What GameBanana gave for the pictures and files. Waits for what is still on its way, and rejects with a sentence when something cannot be posted. */
  uploaded(): Promise<Uploaded>;
  /** Why leaving the page now is a problem, in a sentence, or empty. */
  whyStay(): string;
  /** Whether the page can be left now. If not, the visitor is asked, and `go` comes after a yes. */
  mayLeave(go: () => void): boolean;
  /** The question on screen about leaving. */
  leaving: ShallowRef<{ why: string; go: () => void } | null>;
  /** The yes to that. */
  leaveNow(): void;
  /** Gives the reasons to stay that come before all others, or an empty one. */
  staying: ShallowRef<() => string>;
  /** Removes what is kept. Nothing is kept after that. */
  forget(): Promise<boolean>;
}

/** What a form begins with. */
export interface Begin {
  model: string;
  account: number;
  draft: string;
  /** The draft the address asked for, when that was not there and this post came in its place. */
  was: string;
  game: FormState['game'];
  /** Whether this tab began it, so that addresses without a draft belong to it too. */
  isOwn: boolean;
  /** What was kept of it. */
  found: { post: Unfinished; sentAt: number; files: Map<string, File> } | null;
}

const OWN = 'bgbui:own-post';
/** The last post that was begun in this tab, and the one that was not there for it. */
export function ownPost(): { draft: string; was: string } {
  try {
    const [draft = '', was = ''] = (sessionStorage.getItem(OWN) ?? '').split(' ');
    return { draft, was };
  } catch {
    return { draft: '', was: '' };
  }
}
function rememberOwn(draft: string, was: string): void {
  try {
    sessionStorage.setItem(OWN, `${draft} ${was}`);
  } catch {
    // Then going back after a reload begins a new one, and offers this one.
  }
}
/** Whether an address with this draft, or without one, is about this post. */
export const isAbout = (asked: string, { draft, was, isOwn }: Pick<Begin, 'draft' | 'was' | 'isOwn'>): boolean => (asked ? asked === draft || asked === was : isOwn);

/** What is known of the times it went out. Of an older version of the extension that is only the last time. */
export const wentOf = ({ went, values }: Unfinished, sentAt: number): Went | null => went ?? (sentAt ? { at: sentAt, titles: [values.title], known: [], isPrivate: false } : null);

const FORM: InjectionKey<Form> = Symbol('form');
export const useForm = (): Form => inject(FORM)!;

/** Everything about one post, from its first letter until the page is left or it is posted. */
export function startForm({ model, account: me, draft, was, game: ofGame, isOwn, found }: Begin): Form {
  const game = reactive({ ...ofGame });
  const values = ref(found?.post.values ?? emptyValues());
  const skipped = ref(found?.post.skipped ?? []);
  const lost = ref(found?.post.missing ?? []);
  const sentAt = ref(found?.sentAt ?? 0);
  const went = ref(found && wentOf(found.post, found.sentAt));
  const pictures = usePictures(values, found?.post.pending);

  const at = ref(Math.min(Math.max(found?.post.step ?? 0, 0), CHECK));
  const seen = reactive(new Set(found ? Array.from({ length: at.value + 1 }, (_, i) => i) : []));
  const tried = reactive(new Set<number>());
  // What was not done yet has to be in sight.
  const unfolded = reactive(new Set<string>(values.value.typedTag ? ['tags'] : []));
  const target = shallowRef<{ part: string } | null>(null);
  const asking = ref(false);

  const kept = ref<boolean | null>(found ? true : null);
  let hasKept = found !== null;
  let hasBegun = found !== null;
  let isDirty = false;
  /** The page was left, or the post is gone. */
  let isOver = false;
  let keeping = Promise.resolve(true);
  function keep(): void {
    if (!isDirty || isOver) return;
    isDirty = false;
    hasBegun ||= !isEmpty(values.value);
    if (!hasBegun) return;
    const pending = pictures.waiting.value;
    const post: Unfinished = { model, game, step: at.value, values: values.value, skipped: skipped.value, missing: lost.value, ...(Object.keys(pending).length && { pending }), ...(went.value && { went: went.value }) };
    keeping = keepUnfinished(me, draft, post, sentAt.value).then((worked) => {
      hasKept ||= worked;
      if (isOver) return worked;
      kept.value = worked;
      if (worked && !isInAddress) {
        isInAddress = true;
        rememberOwn(draft, was);
      }
      complete();
      return worked;
    });
  }
  function settled(): Promise<boolean> {
    keep();
    return keeping;
  }
  /** Together for what changes at the same time, but before the tab can close. */
  function change(): void {
    if (!isDirty) queueMicrotask(keep);
    isDirty = true;
  }
  watch([values, skipped, lost, sentAt, went, pictures.waiting, game], change, { deep: true, flush: 'sync' });
  watch(at, change, { flush: 'sync' });
  function forget(): Promise<boolean> {
    isOver = true;
    attached.stop();
    window.removeEventListener('beforeunload', stopClosing);
    return dropUnfinished(me, draft);
  }

  const address = useAddress();
  let isInAddress = found !== null;
  const isHere = (url: URL): boolean => {
    const view = parseView(url);
    return view?.name === 'add' && view.model === model && view.game === game.id && isAbout(view.draft, { draft, was, isOwn });
  };
  const placeOf = (step: number): URL => new URL(hashOf(step), viewHref({ name: 'add', model, game: game.id, draft: isInAddress ? draft : '' }));
  /** The address always says which step and post are on screen. */
  function complete(): void {
    const url = placeOf(at.value);
    if (isHere(address.value) && url.href !== address.value.href) setAddress(url);
  }
  function unfold(part: string): void {
    unfolded.add(part);
    target.value = { part };
  }
  function follow(url: URL): void {
    if (isOver || !isHere(url)) return;
    const place = placeAt(url.hash);
    if (place) at.value = place.step;
    if (place?.part) unfold(place.part);
    else if (target.value && stepOf(target.value.part) !== at.value) target.value = null;
    complete();
  }
  follow(address.value);
  watch(address, follow, { flush: 'sync' });
  watch(at, (step) => {
    asking.value = false;
    seen.add(step);
  }, { immediate: true });
  const step = computed({ get: () => at.value, set: (to) => goTo(placeOf(to).href) });
  function go(part: string): void {
    asking.value = false;
    unfold(part);
    if (stepOf(part) !== at.value) step.value = stepOf(part);
  }
  /** Someone who does something else meanwhile is not taken away from it. */
  const stay = () => (target.value = null);

  const copy = shallowRef<FormCopy | null>(null);
  const opening = shallowRef<Opening>({ is: 'loading' });
  let openedAt = 0;
  watch(copy, () => (openedAt = Date.now()), { flush: 'sync' });
  let control = new AbortController();
  let opened = Promise.resolve();
  const reopen = () => void (opened = loadForm());
  async function loadForm(): Promise<void> {
    control.abort();
    const { signal } = (control = new AbortController());
    opening.value = { is: 'loading' };
    try {
      const opened = await openForm(sectionOf(model).slug, game.id, signal);
      if (signal.aborted) return;
      // Without the parts we need, showing what it has would hide what was filled in.
      const isStrange = strange(opened).length > 0;
      copy.value = isStrange ? null : opened;
      opening.value = { is: isStrange ? 'strange' : 'ready' };
    } catch (error) {
      if (signal.aborted) return;
      opening.value = error instanceof FormRefused ? { is: 'refused', said: error.said, link: error.link } : { is: error instanceof FormGone ? error.reason : 'failed' };
      if (opening.value.is === 'login') void reloadAccount();
    }
  }
  reopen();
  /** What GameBanana gives with its form does not stay good, and someone can be busy for hours. */
  async function freshen(): Promise<number> {
    if (isStale(openedAt) && opening.value.is !== 'loading') reopen();
    while (opening.value.is === 'loading' && !isOver) await opened;
    if (!copy.value || isStale(openedAt)) throw new Error("GameBanana's form could not be loaded again. Try again in a moment.");
    return openedAt;
  }
  // What the form offers belongs to who is logged in.
  watch(() => account.value?.id === me, (isMe) => isMe && reopen());

  const MINUTE = 60_000;
  /** Someone can log out or change to another account in another tab, where we do not see it. */
  function lookWho(): void {
    if (document.visibilityState === 'hidden') return;
    const { dataUpdatedAt = 0 } = queryClient.getQueryState(keys.account) ?? {};
    if (account.value?.id !== me || opening.value.is === 'login' || Date.now() - dataUpdatedAt > MINUTE) void reloadAccount();
  }
  onMounted(() => {
    lookWho();
    document.addEventListener('visibilitychange', lookWho);
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, stay, true);
  });

  const said = ref<Record<string, string>>({});
  /** What was filled in when each of them came. */
  const before = new Map<string, string>();
  watch(said, (now) => {
    before.clear();
    for (const id of Object.keys(now)) before.set(id, answerOf(id, values.value));
  }, { deep: true, flush: 'sync' });
  watch(values, () => {
    const isSame = ([id]: [string, string]) => before.get(id) === answerOf(id, values.value);
    const all = Object.entries(said.value);
    if (!all.every(isSame)) said.value = Object.fromEntries(all.filter(isSame));
  }, { deep: true });

  const category = useCategory(model, values);
  const shown = (part: PartKey) => (part === 'category' && nameOfWay(category.path.value)) || PARTS[part].shown(values.value, copy.value);

  const self = useMe(me, values, () => ['Credits', 'License'].includes(STEPS[at.value]!.title) || values.value.credits.some(({ people }) => people.some((one) => one.me && !one.name)));
  const limits = () => (copy.value?.pictures && copy.value.files ? { pictures: copy.value.pictures, files: copy.value.files } : null);
  const attached = useFiles({ account: me, draft, values, lost, found: found?.files ?? new Map(), limits, isLoading: () => opening.value.is === 'loading', uploads: useUploads(limits, freshen) });
  /** What it looks at has to be reactive, because the browser is only told when the answer changes. */
  function whyStay(): string {
    if (isOver || isFree) return '';
    const first = staying.value();
    if (first) return first;
    if (kept.value === false && !isEmpty(values.value)) return 'This browser keeps nothing for GameBanana, so what you filled in is gone when you leave.';
    if (pictures.isBusy()) return 'A picture for your text is still being uploaded, so it is gone when you leave.';
    const unkept = [...attached.unkept('file'), ...attached.unkept('picture')];
    if (unkept.length) return `There is no room in this browser to keep ${unkept.join(', ')}, so you have to choose ${unkept.length === 1 ? 'it' : 'them'} again when you come back.`;
    if (attached.isBusy.value) return 'Your files are still being uploaded, and that starts again when you come back.';
    return '';
  }
  const staying = shallowRef(() => '');
  /** The visitor wants to go, whatever is lost. */
  let isFree = false;
  const leaving = shallowRef<{ why: string; go: () => void } | null>(null);
  function mayLeave(go: () => void): boolean {
    const why = whyStay();
    if (why) leaving.value = { why, go };
    return !why;
  }
  function leaveNow(): void {
    const go = leaving.value?.go;
    leaving.value = null;
    isFree = true;
    window.removeEventListener('beforeunload', stopClosing);
    go?.();
  }
  const unguard = guardLeaving((to, go) => (to !== null && isHere(to)) || mayLeave(go));
  function stopClosing(event: BeforeUnloadEvent): void {
    event.preventDefault();
    // Chrome before 119 only looks at this.
    event.returnValue = true;
  }
  // Only as long as it is needed, because Firefox loads a page with this again after Back.
  watch(() => whyStay() !== '', (has) => (has ? window.addEventListener('beforeunload', stopClosing) : window.removeEventListener('beforeunload', stopClosing)));

  onScopeDispose(() => {
    unguard();
    window.removeEventListener('beforeunload', stopClosing);
    keep();
    isOver = true;
    control.abort();
    document.removeEventListener('visibilitychange', lookWho);
    for (const type of ['pointerdown', 'keydown']) window.removeEventListener(type, stay, true);
  });

  const year = new Date().getFullYear();
  /** The same one as in the field of the license. */
  const long = useLoad(() => licenseText(values.value.license.id, '', year), () => keys.kept('license', values.value.license.id), () => licenseOf(values.value.license.id)?.text === null);
  /** The license without its text. Trying again does not make it better until the text is there. */
  const textless = ref('');
  watch(long.failed, (has) => has && (textless.value = values.value.license.id), { immediate: true });
  function stuckIn(part: PartKey): string {
    if (part === 'files') return attached.stuck('file');
    if (part === 'pics') return attached.stuck('picture');
    if (part === 'category' && category.isLost.value) return 'GameBanana no longer has this category. Choose another one.';
    return part === 'license' && textless.value === values.value.license.id && textless.value && !long.data.value ? 'The text of this license could not be loaded. Try again there, or choose another one.' : '';
  }
  const { open, advice, whyOf, todo } = useTodo({ values, copy, account: me, said, stuckIn, refused: (of) => pictures.states[of].refused });

  const form: Form = { model, account: me, draft, game, values, skipped, lost, sentAt, went, copy, opening, reopen, step, said, attached, pictures, category, self, shown, go, open, advice, whyOf, todo, seen, tried, unfolded, target, asking, kept, wasKept: () => hasKept, settled, uploaded: attached.uploaded, whyStay, mayLeave, leaving, leaveNow, staying, forget };
  provide(FORM, form);
  return form;
}
