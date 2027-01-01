import type { UpdateForm } from '../../api/logs';

export type Part = keyof UpdateForm;
type Parts = Partial<UpdateForm>;

/** What someone changed in an update. The rest stays as it is on GameBanana, also when others change it meanwhile. */
export interface Edits {
  now: Parts;
  /** The same parts, as they were on GameBanana when that began. */
  was: Parts;
}

/** The parts of an update with their titles, in the order of the dialog. */
const TITLES: Record<Part, string> = { version: 'Version', changes: 'What changed', files: 'Files', significant: 'Is this a significant update?', title: 'Title', text: 'Blurb' };
const PARTS = Object.keys(TITLES) as Part[];

/** Lines without words are not sent, and files have no order. */
function same(part: Part, a: Parts, b: Parts): boolean {
  const [one, other] = [a, b].map((form) => JSON.stringify(part === 'changes' ? form.changes!.filter((line) => line.text.trim()) : part === 'files' ? [...form.files!].sort((x, y) => x - y) : form[part]));
  return one === other;
}
const pick = (form: Parts, parts: Part[]): Parts => Object.fromEntries(parts.map((part) => [part, form[part]]));

/** What differs in `form` from how it is on GameBanana. `was` comes from before, and counts for parts that still differ. The `unclear` ones always count. */
export function editsOf(form: UpdateForm, there: UpdateForm, was: Parts = {}, unclear: Part[] = []): Edits {
  const parts = PARTS.filter((part) => unclear.includes(part) || !same(part, form, there));
  return { now: pick(form, parts), was: pick({ ...there, ...was }, parts) };
}

/** The titles of the parts that were also changed on GameBanana. */
export const clashesOf = (was: Parts, there: UpdateForm): string[] => PARTS.filter((part) => part in was && !same(part, was, there)).map((part) => TITLES[part]);
