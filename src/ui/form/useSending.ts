import { inject, type InjectionKey, nextTick, onMounted, onScopeDispose, provide, type Ref, shallowRef, watch } from 'vue';
import { findPost, type Sent, sendPost } from '../../form/send';
import { readUnfinished, type Went } from '../../form/unfinished';
import { LONG_TEXTS } from '../../form/values';
import { viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { after, madeOld } from '../../queries/changes';
import { tellTabs } from '../../queries/tabs';
import { whoNow } from '../../session';
import { reloadAccount } from '../account';
import { now } from '../format';
import { say } from '../post/toast';
import { goTo } from '../views/router';
import { PARTS, type PartKey, STEPS } from './parts';
import { ACCESS, accessField, accessOf, isOurs, PRIVATE } from './steps';
import { type Form, wentOf } from './useForm';
import { othersIn } from './useTodo';

// The button Post. One click sends one post at most, and nothing here sends without a click.

/** What the page waits for. Only `sending` has something on its way. */
export type Phase = '' | 'uploads' | 'looking' | 'sending';
/** What the page has to say after a click on Post. */
export type Outcome =
  | { is: 'missing' }
  /** An upload did not work, so nothing was sent. */
  | { is: 'unready'; said: string }
  /** The parts are ids of GameBanana. `at` is the one that opens, as in `go`, or empty. */
  | { is: 'refused'; parts: string[]; rest: string[]; at: string }
  | Extract<Sent, { is: 'stopped' }>
  /** It went out without an answer, and GameBanana does not show it. */
  | { is: 'unclear'; said: string }
  /** It went out before, and GameBanana does not say what there is. */
  | { is: 'unseen'; said: string }
  /** A post with this title since the first time. `isBefore` when the next one was not sent for it. */
  | { is: 'found'; id: number; isBefore: boolean }
  /** The browser still has this draft as one that was not sent, and does not change that. */
  | { is: 'unkept' }
  /** Another tab sent or removed this draft. */
  | { is: 'elsewhere' };

export interface Sending {
  phase: Ref<Phase>;
  outcome: Ref<Outcome | null>;
  post(): Promise<void>;
  /** The same, with what is on screen known. */
  postAnyway(): Promise<void>;
  lookAgain(): Promise<void>;
  /** The post that was found is this one. */
  isThis(id: number): Promise<void>;
  /** It is another one. Goes on with sending when it stopped for that. */
  isAnother(id: number): Promise<void>;
  /** Stops waiting for uploads. */
  cancel(): void;
}

/** What is known of earlier tries, to put back when one did not get there. */
type Marks = { sentAt: number; went: Went | null };

/** Later than any post. */
const NEVER = Infinity;

const SENDING: InjectionKey<Sending> = Symbol('sending');
export const useSend = (): Sending => inject(SENDING)!;

/** In the order of the form. */
const inOrder = (ids: string[]): string[] => {
  const all = STEPS.flatMap(({ parts }) => parts);
  return ids.sort((a, b) => (all.indexOf(a as PartKey) + 1 || Infinity) - (all.indexOf(b as PartKey) + 1 || Infinity));
};
/** Our part behind an id of GameBanana, or that id. */
export const partBehind = (id: string): string => Object.keys(PARTS).find((key) => isOurs(key) && PARTS[key].ids.includes(id)) ?? id;

export function useSending(form: Form): Sending {
  const { account: me, model, game, draft, values, copy, said, sentAt, went, kept, todo, pictures } = form;
  const phase = shallowRef<Phase>('');
  const outcome = shallowRef<Outcome | null>(null);
  /** The click that is being worked on. */
  let click: AbortController | null = null;
  let isPosted = false;
  let isLeft = false;
  /** Whether the visitor knows by now that it may be there. */
  let isTold = false;
  /** What the visitor saw and still wants to send. */
  let agreed = new Set<Outcome['is']>();
  /** The part to go to when the form can be used again. Until then nothing in it takes the focus. */
  let toPart = '';

  const stops = () => todo.value.filter(({ must }) => must);
  function toFirstStop(): Outcome {
    STEPS.forEach((_, i) => form.tried.add(i));
    toPart = stops()[0]!.id;
    return { is: 'missing' };
  }
  const isPrivate = () => accessOf(values.value, copy.value) === PRIVATE;
  const refusedPictures = () => LONG_TEXTS.flatMap((of) => pictures.states[of].refused.map((why) => ({ of, why })));

  /** Null when everything is there, or when the visitor no longer waits. */
  async function waitForUploads({ signal }: AbortController): Promise<Outcome | null> {
    const stopped = new Promise<void>((done) => signal.addEventListener('abort', () => done(), { once: true }));
    const known = refusedPictures().map(({ of, why }) => `${of} ${why}`);
    if (pictures.isBusy()) {
      let unwatch = () => {};
      await Promise.race([stopped, new Promise<void>((done) => (unwatch = watch(pictures.isBusy, (is) => is || done())))]);
      unwatch();
      await nextTick();
    }
    if (signal.aborted) return null;
    const lost = refusedPictures().filter(({ of, why }) => {
      const at = known.indexOf(`${of} ${why}`);
      if (at >= 0) known.splice(at, 1);
      return at < 0;
    });
    if (lost.length) {
      toPart = lost[0]!.of;
      return { is: 'unready', said: lost.map(({ why }) => why).join(' ') };
    }
    const why = await Promise.race([stopped.then(() => ''), form.uploaded().then(() => '', (error: Error) => error.message)]);
    if (signal.aborted) return null;
    if (stops().length) return toFirstStop();
    return why ? { is: 'unready', said: why } : null;
  }

  /** Another tab can only have it in a browser without locks. What that one noted down about sending it counts here too from then on. */
  async function isChangedElsewhere(): Promise<boolean> {
    if (!(await form.settled()) || !kept.value) return false;
    const all = await readUnfinished(me).catch(() => null);
    if (!all) return false;
    const mine = all.find(({ id }) => id === draft);
    if (!mine) return true;
    const isSame = mine.sent === sentAt.value > 0 && (mine.post.went === undefined || JSON.stringify(mine.post.went) === JSON.stringify(went.value));
    if (!isSame) {
      if (mine.sent) sentAt.value = mine.at;
      went.value = wentOf(mine.post, sentAt.value) ?? went.value;
    }
    return !isSame;
  }

  /** Null when GameBanana shows no such post. Only one from `from` on, in seconds, can be surely this one. */
  async function look(isBefore: boolean, from = NEVER, words = ''): Promise<Outcome | { is: 'sure'; id: number } | null> {
    const { at, titles, known } = went.value!;
    try {
      const found = await findPost(me, model, [...new Set([...titles, values.value.title])], at, known, from);
      if (!found) return null;
      return found.sure && from !== NEVER ? { is: 'sure', id: found.id } : { is: 'found', id: found.id, isBefore };
    } catch {
      return { is: 'unseen', said: words };
    }
  }

  /** Every list that can have it, also in other tabs. */
  async function tell(): Promise<void> {
    const old = after.posted(model, game.id, me);
    await madeOld(old);
    tellTabs(old);
  }
  async function finish(id: number): Promise<void> {
    isPosted = true;
    await form.forget();
    void tell();
    if (isLeft) return;
    goTo(viewHref({ name: 'post', model, id, tab: 'overview' }));
    say('Posted');
  }

  /** `at` is the time of the click. */
  async function read(sent: Sent, before: Marks, at: number): Promise<Outcome | null> {
    if (sent.is === 'posted') {
      await finish(sent.id);
      return null;
    }
    if (sent.is === 'unclear') void tell();
    // Whoever left does not see it, so the mark stays and it is looked up when the draft is opened again.
    if (isLeft) return null;
    if (sent.is === 'unclear') {
      phase.value = 'looking';
      // After an earlier try without an answer, the clocks cannot tell whose post it is. Calling it this one would take away what was changed since.
      const found = await look(false, before.sentAt ? NEVER : at, sent.said);
      if (found?.is !== 'sure') return found ?? { is: 'unclear', said: sent.said };
      await finish(found.id);
      return null;
    }
    // It did not get there, so what was known before this click counts.
    sentAt.value = before.sentAt;
    if (sent.is === 'refused') {
      said.value = { ...sent.parts };
      if ('Screenshots' in sent.parts) form.attached.renew('picture');
      if ('Files' in sent.parts) form.attached.renew('file');
      const there = othersIn(values.value, copy.value, '').map(({ id }) => id);
      toPart = inOrder(Object.keys(sent.parts).map(partBehind)).find((id) => isOurs(id) || (id === ACCESS && accessField(copy.value)) || there.includes(id)) ?? '';
      return { is: 'refused', parts: Object.keys(sent.parts), rest: sent.rest, at: toPart };
    }
    // Only this can be the answer of GameBanana. It takes nothing from guests, but the browser can have sent it twice.
    if (sent.why !== 'login') went.value = before.went;
    if (sent.why === 'login' || sent.why === 'account') void reloadAccount();
    return sent;
  }

  async function work(mine: AbortController): Promise<Outcome | null> {
    const { signal } = mine;
    const unready = await waitForUploads(mine);
    if (unready || signal.aborted) return unready;
    if (!agreed.has('elsewhere') && (await isChangedElsewhere())) return { is: 'elsewhere' };
    if (signal.aborted) return null;
    if (went.value && !agreed.has('unseen')) {
      phase.value = 'looking';
      const found = await look(true);
      if (found) return found as Outcome;
      if (sentAt.value && !isTold) return { is: 'unclear', said: '' };
    }
    if (signal.aborted) return null;

    phase.value = 'sending';
    const before: Marks = { sentAt: sentAt.value, went: went.value };
    const at = Math.floor(now());
    const { title } = values.value;
    went.value = {
      at: before.went?.at ?? at,
      titles: [...new Set([...(before.went?.titles ?? []), title])],
      known: before.went?.known ?? [],
      isPrivate: (before.went?.isPrivate ?? false) || isPrivate(),
    };
    sentAt.value ||= at;
    if (!(await form.settled()) && !agreed.has('unkept')) {
      const rows = await readUnfinished(me).catch(() => null);
      const row = rows?.find(({ id }) => id === draft);
      const isMarked = row?.sent && JSON.stringify(row.post.went) === JSON.stringify(went.value);
      // Without a draft in the browser there is nothing that could go out again.
      if (rows ? row && !isMarked : form.wasKept()) {
        sentAt.value = before.sentAt;
        went.value = before.went;
        return { is: 'unkept' };
      }
    }
    if (signal.aborted) return null;
    said.value = {};
    const sent = await sendPost({ slug: sectionOf(model).slug, game: game.id, account: me, who: whoNow, values: values.value, done: form.uploaded }, signal).catch(() => null);
    // It only gives nothing when the page was left before the request.
    return sent && read(sent, before, at);
  }

  function goThere(): void {
    if (toPart) form.go(toPart);
    toPart = '';
  }
  /** Runs one click, and no other one meanwhile. */
  async function start(first: Phase, act: (mine: AbortController) => Promise<Outcome | null>): Promise<void> {
    if (phase.value || isPosted || isLeft) return;
    const mine = (click = new AbortController());
    phase.value = first;
    outcome.value = null;
    let end: Outcome | null = null;
    try {
      end = await act(mine);
    } finally {
      if (click === mine && !isPosted) {
        click = null;
        phase.value = '';
        outcome.value = end;
        if (end && ['unclear', 'unseen', 'found', 'elsewhere'].includes(end.is)) isTold = true;
        goThere();
      }
    }
  }
  async function send(): Promise<void> {
    if (phase.value || isPosted) return;
    if (stops().length) {
      outcome.value = toFirstStop();
      return goThere();
    }
    // Until then nobody can see or choose who can see the post.
    if (!copy.value) return;
    await start('uploads', work);
  }
  const post = () => {
    if (!phase.value) agreed = new Set();
    return send();
  };
  const postAnyway = () => {
    if (!phase.value && outcome.value) agreed.add(outcome.value.is);
    return send();
  };
  /** What came of looking without sending anything. It never takes the draft away by itself. */
  const lookNow = async (): Promise<Outcome> => {
    return ((await look(false)) as Outcome | null) ?? { is: 'unclear', said: '' };
  };
  const lookAgain = () => start('looking', lookNow);
  async function isThis(id: number): Promise<void> {
    if (phase.value || isPosted) return;
    phase.value = 'looking';
    await finish(id);
  }
  async function isAnother(id: number): Promise<void> {
    const now = outcome.value;
    if (phase.value || isPosted || now?.is !== 'found') return;
    went.value = { ...went.value!, known: [...went.value!.known, id] };
    if (now.isBefore) return send();
    outcome.value = { is: 'unclear', said: '' };
  }
  function cancel(): void {
    if (phase.value !== 'uploads') return;
    click?.abort();
    click = null;
    phase.value = '';
  }

  form.staying.value = () => {
    if (phase.value === 'uploads') return 'Your post waits for its uploads, and it does not go out when you leave.';
    return phase.value === 'sending' ? 'Your post is on its way to GameBanana. When you leave now, you do not see whether it worked.' : '';
  };
  watch(() => outcome.value?.is === 'missing' && !stops().length, (is) => is && (outcome.value = null));
  // It went out before this page was opened.
  onMounted(async () => {
    if (!sentAt.value) return;
    const found = await lookNow();
    if (phase.value || outcome.value || isPosted || isLeft || !sentAt.value) return;
    outcome.value = found;
    isTold = true;
  });
  onScopeDispose(() => {
    isLeft = true;
    click?.abort(new Error('The page was left.'));
  });

  const sending: Sending = { phase, outcome, post, postAnyway, lookAgain, isThis, isAnother, cancel };
  provide(SENDING, sending);
  return sending;
}
