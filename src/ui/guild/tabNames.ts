import type { GuildModel, GuildTab } from '../../mode';

export const TAB_NAMES: Record<GuildTab, string> = { overview: 'Overview', submissions: 'Submissions', featured: 'Featured', members: 'Members', open: 'Open positions', rules: 'Rules', manage: 'Manage' };
const ONLY_STUDIOS: GuildTab[] = ['submissions', 'featured', 'open'];
/** Manage is not for everyone, so it comes separately. */
export const tabsOf = (model: GuildModel): GuildTab[] => (Object.keys(TAB_NAMES) as GuildTab[]).filter((tab) => tab !== 'manage' && (model === 'Studio' || !ONLY_STUDIOS.includes(tab)));
