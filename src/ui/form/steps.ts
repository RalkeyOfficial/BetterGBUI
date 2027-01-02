import type { FormCopy, FormField } from '../../form/copy';
import { emptyValues, type PostValues } from '../../form/values';
import { isRequired, type PartKey, PARTS, STEPS } from './parts';

/** The last step, with the whole post. */
export const CHECK = STEPS.length - 1;
/** Who can see the post. It belongs to Check and not to a part of its own. */
export const ACCESS = 'Status';
/** The values of GameBanana for that. */
export const PUBLIC = '0';
export const PRIVATE = '2';

/** What is chosen for that, or what GameBanana's form starts with. Empty when that is not known. */
export const accessOf = ({ plain }: PostValues, copy: FormCopy | null): string => plain[ACCESS] ?? copy?.parts.find(({ id }) => id === ACCESS)?.fields[0]?.value ?? '';

/** The list to choose that in. Not there when GameBanana's form does not offer these two. */
export function accessField(copy: FormCopy | null): FormField | null {
  const part = copy?.parts.find(({ id }) => id === ACCESS);
  const [one, ...more] = part && !part.locked ? part.fields : [];
  return one && !more.length && [PUBLIC, PRIVATE].every((value) => one.options.some(([other]) => other === value)) ? one : null;
}

export const isOurs = (id: string): id is PartKey => Object.hasOwn(PARTS, id);
const SETTINGS = STEPS.findIndex(({ title }) => title === 'Settings');
/** Of a part of ours, or of one of GameBanana by its id. Those we do not know are in Settings. */
export const stepOf = (id: string): number => (isOurs(id) ? STEPS.findIndex(({ parts }) => parts.includes(id)) : id === ACCESS ? CHECK : SETTINGS);
export const hashOf = (step: number): string => `#${STEPS[step]!.title.toLowerCase()}`;

/** What stands behind the `#` of an address: a step, or the id of a part of GameBanana, such as `#Requirements`. */
export function placeAt(hash: string): { step: number; part: PartKey | null } | null {
  const step = STEPS.findIndex((_, i) => hashOf(i) === hash);
  if (step >= 0) return { step, part: null };
  const id = hash.slice(1);
  if (id === ACCESS) return { step: CHECK, part: null };
  const part = (Object.keys(PARTS) as PartKey[]).find((key) => PARTS[key].ids.includes(id));
  return part ? { step: stepOf(part), part } : null;
}

/** Required and recommended parts are open. The others are one line. */
export const isMain = (part: PartKey, copy: FormCopy | null): boolean => isRequired(part, copy) || PARTS[part].advice !== undefined;

const EMPTY = JSON.stringify(emptyValues());
/** Nothing was typed or chosen yet. */
export const isEmpty = (values: PostValues): boolean => JSON.stringify(values) === EMPTY;
