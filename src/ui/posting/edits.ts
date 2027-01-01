import type { UpdateForm } from '../../api/logs';

/** What someone changed in an update. The rest stays as it is on GameBanana, also when others change it meanwhile. */
export interface Edits {
  now: Partial<UpdateForm>;
  /** The same parts, as they were on GameBanana when that began. */
  was: Partial<UpdateForm>;
}

/** The parts of an update with their titles, in the order of the dialog. */
const TITLES: Record<keyof UpdateForm, string> = { version: 'Version', changes: 'What changed', files: 'Files', significant: 'Is this a significant update?', title: 'Title', text: 'Blurb' };
const PARTS = Object.keys(TITLES) as (keyof UpdateForm)[];

/** Lines without words are not sent, and files have no order. */
function same(part: keyof UpdateForm, a: Partial<UpdateForm>, b: Partial<UpdateForm>): boolean {
  const [one, other] = [a, b].map((form) => JSON.stringify(part === 'changes' ? form.changes!.filter((line) => line.text.trim()) : part === 'files' ? [...form.files!].sort((x, y) => x - y) : form[part]));
  return one === other;
}
const pick = (form: Partial<UpdateForm>, parts: (keyof UpdateForm)[]): Partial<UpdateForm> => Object.fromEntries(parts.map((part) => [part, form[part]]));

/** What differs in `form` from how it is on GameBanana. `was` comes from before, and counts for parts that still differ. */
export function editsOf(form: UpdateForm, there: UpdateForm, was: Edits['was'] = {}): Edits {
  const parts = PARTS.filter((part) => !same(part, form, there));
  return { now: pick(form, parts), was: pick({ ...there, ...was }, parts) };
}

/** What is new on GameBanana in the parts that nobody is changing here. */
export const newerOf = (before: UpdateForm, there: UpdateForm, was: Edits['was']): Partial<UpdateForm> => pick(there, PARTS.filter((part) => !(part in was) && !same(part, before, there)));

/** The titles of the parts that were also changed on GameBanana. */
export const clashesOf = (was: Edits['was'], there: UpdateForm): string[] => PARTS.filter((part) => part in was && !same(part, was, there)).map((part) => TITLES[part]);
