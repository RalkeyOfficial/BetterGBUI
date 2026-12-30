import { sectionOf } from '../../nav/sections';

const OWN: Record<string, string> = { start: 'Get started', about: 'About', featured: 'Featured', replies: 'Latest replies' };

/** What a tab of a game is called. */
export const gameTabName = (tab: string): string => OWN[tab] ?? sectionOf(tab).name;
export const isSectionTab = (tab: string): boolean => !(tab in OWN);
