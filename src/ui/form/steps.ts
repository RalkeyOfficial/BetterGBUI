import type { FormCopy } from '../../form/copy';
import { emptyValues, type PostValues } from '../../form/values';
import { type PartKey, PARTS, STEPS } from './parts';

/** The last step, with the whole post. */
export const CHECK = STEPS.length - 1;
/** Who can see the post. It belongs to Check and not to a part of its own. */
const ACCESS = 'Status';

export const stepOf = (part: PartKey): number => STEPS.findIndex(({ parts }) => parts.includes(part));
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

/** As GameBanana's form says, and what is known of it until that is there. */
export function isRequired(part: PartKey, copy: FormCopy | null): boolean {
  const { ids, need } = PARTS[part];
  return copy ? copy.parts.some((one) => one.required && ids.includes(one.id)) : need !== undefined;
}

/** Required and recommended parts are open. The others are one line. */
export const isMain = (part: PartKey, copy: FormCopy | null): boolean => isRequired(part, copy) || PARTS[part].advice !== undefined;

const EMPTY = JSON.stringify(emptyValues());
/** Nothing was typed or chosen yet. */
export const isEmpty = (values: PostValues): boolean => JSON.stringify(values) === EMPTY;
