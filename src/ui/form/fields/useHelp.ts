import { computed, type ComputedRef, inject, type InjectionKey, provide } from 'vue';

/** What ties a field to what its part says about it. */
export type Help = { 'aria-describedby'?: string; 'aria-required'?: 'true' };

const HELP: InjectionKey<ComputedRef<Help>> = Symbol('help');
const NONE = computed((): Help => ({}));
/** For a field that is the only one of its part, to put on what someone fills in. */
export const useHelp = (): ComputedRef<Help> => inject(HELP, NONE);
export const provideHelp = (help: ComputedRef<Help>): void => provide(HELP, help);
