import { computed, type ComputedRef, type Ref } from 'vue';
import { strangeLinks } from '../../form/address';
import type { FormCopy, FormPart } from '../../form/copy';
import { emptyValues, LONG_TEXTS, type LongText, type PostValues } from '../../form/values';
import { creditsIn, needsIn, refusal, unknown } from '../../form/write';
import { answerOf, missing, needOf, type PartKey, PARTS, STEPS, stopped, wanted } from './parts';
import { ACCESS, isOurs, stepOf } from './steps';

/** Something that is still open, in a part of ours or in one of GameBanana. */
export interface Todo {
  /** The key of our part, or else the id of GameBanana. */
  id: string;
  title: string;
  why: string;
  /** What it still needs in a few words, such as "a title". */
  need: string;
  step: number;
  /** Whether it stops the post. */
  must: boolean;
  /** What a button to it says. Of a picture or file that cannot be posted there is nothing to fill in. */
  act: 'Fill it in' | 'Show it';
}

interface Given {
  values: Ref<PostValues>;
  copy: Ref<FormCopy | null>;
  account: number;
  /** What GameBanana said, by its own ids. */
  said: Ref<Record<string, string>>;
  /** Why a part cannot be sent for a reason that is not in the values, or empty. */
  stuckIn: (part: PartKey) => string;
  /** Pictures that did not get in a text. */
  refused: (of: LongText) => string[];
}

const keyOf = (id: string) => (Object.keys(PARTS) as PartKey[]).find((key) => PARTS[key].ids.includes(id));
/** What GameBanana calls a part of its own. */
export const nameOfPart = (id: string, copy: FormCopy | null): string => (id === ACCESS ? 'Who can see it' : copy?.parts.find((one) => one.id === id)?.title || id);

/** Parts of GameBanana we do not know: with a field here, only with one on its `original` form, and filled in but gone from there. */
export function othersIn(values: PostValues, copy: FormCopy | null, original: string): { id: string; part?: FormPart; original?: string }[] {
  if (!copy) return [];
  const { simple, other } = unknown(copy);
  const there = new Set([...simple, ...other].map(({ id }) => id));
  const gone = Object.keys(values.plain).filter((id) => id !== ACCESS && !keyOf(id) && !there.has(id) && refusal(copy, values, id));
  return [...simple.map((part) => ({ id: part.id, part })), ...other.map((part) => ({ id: part.id, part, original })), ...gone.map((id) => ({ id }))];
}

/** What is wrong with the links in a part. They are sent as they are, so this stops nothing. */
const LINKS: [PartKey, (values: PostValues) => string][] = [
  ['alt', ({ alt }) => {
    const bare = alt.filter(({ url, name }) => name.trim() && !url.trim()).map(({ name }) => name.trim());
    return [strangeLinks(...alt.map(({ url }) => url)), bare.length && `Add the link of ${bare.join(' and ')}, or take it out.`].filter(Boolean).join(' ');
  }],
  ['reqs', (values) => (values.needs === 'no' ? '' : strangeLinks(...needsIn(values).map(({ url }) => url)))],
  ['media', ({ media }) => strangeLinks(...media)],
  ['authors', (values) => strangeLinks(...creditsIn(values).flatMap(({ people }) => people).filter(({ member }) => !member).map(({ url }) => url))],
];
const isUntouched = (part: PartKey, values: PostValues) => answerOf(PARTS[part].ids[0]!, values) === answerOf(PARTS[part].ids[0]!, emptyValues());

/** The one list of what is open. The bar, the steps and Check all say what is in here. */
export function useTodo({ values, copy, account, said, stuckIn, refused }: Given) {
  const open = computed(() => {
    const empty = missing(values.value, copy.value);
    return STEPS.flatMap(({ parts }) => parts).filter((part) => empty.includes(part) || stuckIn(part));
  });
  const advice = computed(() => wanted(values.value, [], copy.value, account).filter(({ part }) => !open.value.includes(part)));
  const need = (part: PartKey) => (stuckIn(part) ? PARTS[part].title : needOf(part, copy.value));
  const whyOf = (part: PartKey) => stopped(part, values.value, copy.value) || stuckIn(part) || (isUntouched(part, values.value) ? 'Needed before you can post.' : `Needed to post: ${need(part)}.`);

  /** What is worth a look without stopping anything, by part. */
  const remarks = computed(() => {
    const all = new Map<string, string[]>();
    const add = (id: string, why: string) => all.set(id, [...(all.get(id) ?? []), why]);
    for (const [id, why] of Object.entries(said.value)) add(keyOf(id) ?? id, why);
    const tag = values.value.typedTag.trim();
    if (tag) add('tags', `"${tag}" is not added yet, so it is not in your post.`);
    for (const of of LONG_TEXTS) for (const why of refused(of)) add(of, why);
    for (const [part, say] of LINKS) if (say(values.value)) add(part, say(values.value));
    for (const { part, why } of advice.value) add(part, why);
    return all;
  });
  const row = (id: string, why: string, must: boolean): Todo => ({
    id, why, step: stepOf(id), must,
    ...(isOurs(id) ? { title: PARTS[id].title, need: need(id) } : { title: nameOfPart(id, copy.value), need: nameOfPart(id, copy.value) }),
    act: (id === 'pics' || id === 'files') && stuckIn(id) ? 'Show it' : 'Fill it in',
  });
  const todo: ComputedRef<Todo[]> = computed(() => {
    const form = copy.value;
    // What is not in a part of ours, and has no place on the form.
    const strays = form ? Object.keys(values.value.plain).filter((id) => !keyOf(id) && refusal(form, values.value, id)) : [];
    const stops = [...open.value.map((part) => row(part, whyOf(part), true)), ...strays.map((id) => row(id, refusal(form!, values.value, id), true))];
    const rest = [...remarks.value].filter(([id]) => !stops.some((one) => one.id === id)).map(([id, whys]) => row(id, whys.join(' '), false));
    const place = ({ id }: Todo) => STEPS.flatMap(({ parts }) => parts).indexOf(id as PartKey);
    const inOrder = (a: Todo, b: Todo) => a.step - b.step || (isOurs(a.id) && isOurs(b.id) ? place(a) - place(b) : Number(isOurs(b.id)) - Number(isOurs(a.id)));
    return [...stops.sort(inOrder), ...rest.sort(inOrder)];
  });
  return { open, advice, whyOf, todo };
}
