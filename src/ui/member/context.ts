import { inject, type InjectionKey, type Ref } from 'vue';
import type { Entry } from '../../api/entries';
import type { Page, SectionCount } from '../../api/lists';
import type { Numbers, Profile } from '../../api/profile';

export interface MemberContext {
  /** Follows what is remembered of it, so also a refresh. */
  profile: Readonly<Profile>;
  /** For when the visitor did something with it. */
  change(patch: Partial<Profile>): void;
  /** Null while some are still on their way. */
  numbers: Readonly<Ref<Partial<Numbers> | null>>;
  /** How many of everything they posted. Empty until it is known. */
  counts: Readonly<Ref<SectionCount[]>>;
  /** The start of the list of all submissions. Its total differs from the number GameBanana puts in the head. Undefined until it is known, null when it did not load. */
  posted: Readonly<Ref<Page<Entry> | null | undefined>>;
  /** Whether the visitor may comment. Null until it is known, and for guests. */
  may: Readonly<Ref<boolean | null>>;
}
export const MEMBER: InjectionKey<MemberContext> = Symbol('member');
export const useMember = (): MemberContext => inject(MEMBER)!;
