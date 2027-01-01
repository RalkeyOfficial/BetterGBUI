import type { UpdateForm } from '../../api/logs';

// Changing an update compares three things: the form, what each part of it began from, and what is on GameBanana now.

export type Part = keyof UpdateForm;
type Parts = Partial<UpdateForm>;

/** What someone changed in an update. The rest stays as it is on GameBanana, also when others change it meanwhile. */
export interface Edits {
  now: Parts;
  /** What the same parts began from. */
  was: Parts;
}

/** The parts of an update with their titles, in the order of the dialog. */
const TITLES: Record<Part, string> = { version: 'Version', changes: 'What changed', files: 'Files', significant: 'Is this a significant update?', title: 'Title', text: 'Blurb' };
const PARTS = Object.keys(TITLES) as Part[];

/** Files have no order. Lines without words are not sent, so they only count with `all`. */
function same(part: Part, a: Parts, b: Parts, all = false): boolean {
  const [one, other] = [a, b].map((form) => {
    if (part === 'files') return JSON.stringify([...form.files!].sort((x, y) => x - y));
    return JSON.stringify(part === 'changes' && !all ? form.changes!.filter((line) => line.text.trim()) : form[part]);
  });
  return one === other;
}
const pick = (form: Parts, parts: Part[]): Parts => Object.fromEntries(parts.map((part) => [part, form[part]]));

export function editsOf(form: UpdateForm, from: UpdateForm, there: UpdateForm): Edits {
  const parts = PARTS.filter((part) => !same(part, form, from) && !same(part, form, there));
  return { now: pick(form, parts), was: pick(from, parts) };
}

/** What a part begins from, once the form has the same as GameBanana. */
export const settled = (form: UpdateForm, from: UpdateForm, there: UpdateForm): UpdateForm => ({ ...from, ...pick(there, PARTS.filter((part) => same(part, form, there))) });

/** What is new on GameBanana, in the parts nobody touched. The part someone is in waits. */
export const newerOf = (form: UpdateForm, from: UpdateForm, there: UpdateForm, busy?: string): Parts =>
  pick(there, PARTS.filter((part) => part !== busy && same(part, form, from, true) && !same(part, from, there)));

/** The titles of the parts that were also changed on GameBanana. */
export const clashesOf = (was: Parts, there: UpdateForm): string[] => PARTS.filter((part) => part in was && !same(part, was, there)).map((part) => TITLES[part]);
