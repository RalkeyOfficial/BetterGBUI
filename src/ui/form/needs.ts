import { type Need, newId, type NeedKind, type NeedState } from '../../form/values';
import type { IconName } from '../icons';

// What a mod can need. Each kind only has those words of GameBanana's second list that make sense for it.

type Words = [on: NeedState, off: NeedState];
interface NeedInfo {
  title: string;
  icon: IconName;
  example: string;
  about: string;
  words: Words[];
}
export const NEEDS: Record<NeedKind, NeedInfo> = {
  mod: { title: 'Mod or program', icon: 'download', example: 'XXMI Launcher', about: 'Something people download. Choose Uninstalled for a mod that breaks yours.', words: [['Installed', 'Uninstalled']] },
  file: { title: 'File', icon: 'file', example: 'd3dx.ini', about: 'A file that has to be in the folder of the game, or that has to be gone.', words: [['Present', 'Absent']] },
  setting: { title: 'Setting', icon: 'settings', example: 'Bloom', about: 'Something in the menu or the settings file of the game.', words: [['On', 'Off'], ['Enabled', 'Disabled'], ['True', 'False']] },
  other: { title: 'Something else', icon: 'circle-plus', example: '16 GB of memory', about: 'Such as hardware, a Windows version or a DLC.', words: [] },
};
export const KINDS = Object.keys(NEEDS) as NeedKind[];

export const newNeed = (kind: NeedKind, more: Partial<Need> = {}): Need => ({ id: newId(), kind, name: '', url: '', level: 'Required', state: NEEDS[kind].words[0]?.[0] ?? '', ...more });

type Said = Pick<Need, 'kind' | 'state'>;
/** The two words to choose from now, or null for a kind without any. */
export const wordsOf = ({ kind, state }: Said): Words | null => NEEDS[kind].words.find((pair) => pair.includes(state as NeedState)) ?? NEEDS[kind].words[0] ?? null;
/** Whether people have to get it somewhere. Nobody has to for what has to be gone or off. */
export const hasLink = ({ kind, state }: Said): boolean => ['mod', 'file'].includes(kind) && !KINDS.some((one) => NEEDS[one].words.some(([, off]) => off === state));
/** The same with other words, counted from 0. */
export const inWords = (need: Said, at: number): NeedState => NEEDS[need.kind].words[at]![wordsOf(need)![1] === need.state ? 1 : 0];
/** What an earlier requirement is, by its words. Most have none at all, and are something to download. */
export const kindOf = ({ level, state }: Pick<Need, 'level' | 'state'>): NeedKind => (state ? KINDS.find((kind) => NEEDS[kind].words.some((pair) => pair.includes(state)))! : level ? 'other' : 'mod');
