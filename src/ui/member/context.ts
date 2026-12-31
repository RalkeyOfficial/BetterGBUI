import { inject, type InjectionKey, type Ref } from 'vue';
import type { SectionCount } from '../../api/lists';
import type { Numbers, Profile } from '../../api/profile';

export interface MemberContext {
  /** Changes when the visitor does something with it. */
  profile: Profile;
  /** Null while some are still on their way. */
  numbers: Ref<Partial<Numbers> | null>;
  /** How many of everything they posted. Empty until it is known. */
  counts: Ref<SectionCount[]>;
  /** Whether the visitor may comment. Null until it is known, and for guests. */
  may: Ref<boolean | null>;
}
export const MEMBER: InjectionKey<MemberContext> = Symbol('member');
export const useMember = (): MemberContext => inject(MEMBER)!;
