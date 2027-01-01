import { inject, type InjectionKey, type Ref } from 'vue';
import type { Entry } from '../../api/entries';
import type { GuildPage, JoinMode } from '../../api/guild';
import type { GuildMember } from '../../api/guildLists';
import type { Page, SectionCount } from '../../api/lists';
import type { Member } from '../../api/people';
import type { Loaded } from '../browse/useLoad';

/** How the visitor stands with it. Who has nothing to do with it yet gets how joining works. */
export type Standing = 'leader' | 'member' | 'asked' | JoinMode;

export interface GuildContext {
  /** Follows what is remembered of it, so also a refresh. */
  guild: Readonly<GuildPage>;
  /** For when the visitor did something with it. */
  change(patch: Partial<GuildPage>): void;
  /** Asks GameBanana again for how the visitor stands with it. */
  refresh(): void;
  /** Opens the form to join, about an open position or nothing in particular. */
  ask(skill: string): void;
  standing: Readonly<Ref<Standing>>;
  /** Who it belongs to. */
  owner: Readonly<Ref<Member | null>>;
  /** How many of everything it posted. Empty until it is known. */
  counts: Readonly<Ref<SectionCount[]>>;
  /** The start of everything it posted, only for studios, as is `featured`. */
  posted: Loaded<Page<Entry>>;
  featured: Loaded<Page<Entry>>;
  crew: Loaded<Page<GuildMember>>;
  rules: Loaded<string[]>;
  /** How many comments there are, only for clubs. */
  talked: Loaded<{ total: number }>;
  /** Whether the visitor may comment. Null until it is known, and for guests. */
  may: Readonly<Ref<boolean | null>>;
}
export const GUILD: InjectionKey<GuildContext> = Symbol('guild');
export const useGuild = (): GuildContext => inject(GUILD)!;

/** What the button to join says, and the line that goes with it. */
export const JOINING: Record<JoinMode, { button: string; hint: string }> = {
  now: { button: 'Join', hint: 'Anyone can join right away' },
  ask: { button: 'Ask to join', hint: 'The leaders decide who joins' },
  reason: { button: 'Ask to join', hint: 'The leaders decide, and want a reason' },
  closed: { button: 'Closed', hint: 'Not taking new members' },
  unknown: { button: 'Join', hint: '' },
};
export const canAsk = (standing: Standing): standing is 'now' | 'ask' | 'reason' => ['now', 'ask', 'reason'].includes(standing);
