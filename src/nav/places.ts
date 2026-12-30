import { ApiError } from '../api/client';
import type { SettingsPortal } from '../api/types';
import type { SectionKey } from '../mode';
import { gb } from '../origin';

export type PlaceKey = SectionKey | 'activity' | 'people' | 'status' | 'uploads' | 'bell' | 'menu';

export interface KnownItem {
  key: string;
  place: PlaceKey;
  group: string;
  name: string;
  desc: string;
}
export interface Item extends KnownItem {
  /** GameBanana's own name, so people who know it can still find the item. */
  original: string;
  href: string;
  count: number | null;
}

export const SECTIONS: SectionKey[] = ['account', 'privacy', 'appearance', 'profile', 'creating', 'other'];

export const PLACES: Record<PlaceKey, { title: string; icon: string }> = {
  account: { title: 'Account and security', icon: 'lock' },
  privacy: { title: 'Privacy and content', icon: 'eye' },
  appearance: { title: 'Site appearance', icon: 'palette' },
  profile: { title: 'Your profile', icon: 'user' },
  creating: { title: 'Creating', icon: 'pencil' },
  other: { title: 'Other', icon: 'ellipsis' },
  activity: { title: 'My activity', icon: 'activity' },
  people: { title: 'People', icon: 'users' },
  status: { title: 'Account status', icon: 'shield' },
  uploads: { title: 'My uploads', icon: 'folder-up' },
  bell: { title: 'Notifications', icon: 'bell' },
  menu: { title: 'Avatar menu', icon: 'user' },
};

// Place, then group, then [path without /members/ and the member number, name, description].
const KNOWN: Partial<Record<PlaceKey, Record<string, [string, string, string][]>>> = {
  account: {
    '': [
      ['settings/identity', 'Name, email and avatar', 'Your username, email address, avatar and signature image'],
      ['settings/loginsec', 'Login method and alerts', 'How you log in, and when to warn you about a new login'],
      ['settings/password', 'Password', 'Choose a new password'],
      ['settings/twofa', 'Two-factor authentication', 'Ask for a code when you log in'],
      ['cc/devices', 'Signed-in devices', 'See where you are logged in and remove devices'],
      ['cc/emaillog', 'Emails sent to you', 'Every email GameBanana has sent you'],
      ['apps', 'Installed apps', 'GameBanana apps on your account'],
      ['settings/ripe', 'Ripe membership', 'Your own and gifted subscriptions'],
      ['cc/exchange', 'Game keys', 'Keys you bought, sold or have for sale'],
      ['settings/scrubber', 'Delete account', 'Delete your membership and erase your personal data'],
    ],
  },
  privacy: {
    '': [
      ['settings/contentfiltering', 'Sensitive content', 'Show, warn about or hide each kind of sensitive content'],
      ['cc/visibility', 'Online status and location', 'What other members can see about you'],
      ['settings/memberblocks', 'Blocked members', 'Members who cannot contact you'],
    ],
  },
  appearance: {
    '': [
      ['settings/navoptions', 'Layout and navigation', 'Page width, menus and how lists load'],
      ['settings/subbedgameorder', 'Order of your games', 'Drag your games into the order you want'],
      ['cc/translation', 'Translation language', 'The language submissions are translated into'],
      ['settings/browsinguberstyle', 'Custom site style', 'Your own CSS while you browse'],
      ['settings/shortcuts', 'Personal shortcuts', 'Your own links in the menu'],
    ],
  },
  profile: {
    'Shown on your profile': [
      ['settings/bio', 'About you', 'Short facts about yourself'],
      ['settings/contactinfo', 'Contact details', 'Ways to reach you'],
      ['settings/pcspecs', 'PC specs', 'Your PC parts and other hardware'],
      ['settings/gamingdevices', 'Gaming devices', 'What you play on'],
      ['settings/softwarekit', 'Software you use', 'The programs you make things with'],
      ['settings/communities', 'Communities', 'Your communities on other sites'],
      ['settings/staffprofile', 'Staff blurb', 'Text shown on the staff page'],
    ],
    'Layout and style': [
      ['settings/profilewysiwygeditor', 'Profile layout', 'Drag the parts of your profile into place'],
      ['settings/profiletemplate', 'Profile HTML', 'Write your own profile HTML'],
      ['settings/uberstyle', 'Custom profile style', 'Your own CSS on your profile'],
      ['settings/onlinestatus', 'Online and offline text', 'The label next to your name'],
      ['settings/subjectshaper', 'Submission title style', 'Font and colours of links to your submissions'],
      ['settings/cooltip', 'Profile hover card', 'The card shown when someone points at your avatar'],
      ['settings/cubeatar', '3D avatar cube', 'Turn your avatar into a spinning cube'],
      ['settings/unlocks', 'Unlock extras with points', 'Spend points on more profile features'],
    ],
  },
  creating: {
    '': [
      ['settings/donationmethods', 'Ways to donate', 'Shown on your profile and submissions'],
      ['settings/defaultlicense', 'Default license', 'The license new submissions start with'],
      ['settings/gsa', 'Announcement on all your submissions', 'One message shown on everything you made'],
    ],
  },
  activity: {
    'Following and installing': [
      ['network/subscriptions', 'Subscriptions', 'Games, members and submissions you follow'],
      ['cc/remoteinstalls', 'Queued installs', '1-click installs waiting for your mod manager'],
    ],
    'Submissions': [
      ['lists/likes', 'Liked', 'Submissions you liked'],
      ['lists/thankedsubs', 'Thanked', 'Submissions you thanked'],
      ['featured', 'Featured', 'Submissions featured'],
    ],
    'Community': [
      ['lists/solvedquestions', 'Solved questions', 'Questions you solved'],
      ['lists/votedpolls', 'Polls', 'Polls you voted on'],
      ['lists/ratedideas', 'Ideas', 'Ideas you rated'],
      ['lists/contributedbounties', 'Bounties you added to', 'Bounties you contributed to'],
      ['lists/awardedbounties', 'Bounties you received', 'Bounties awarded to you'],
      ['lists/participatedcontests', 'Contests', 'Contests you entered'],
    ],
    'Points and medals': [
      ['stats/overview', 'Account stats', 'All your numbers in one place'],
      ['stats/points', 'Points stats', 'Where your points come from'],
      ['logs/pointslog', 'Points history', 'Points gained and lost'],
      ['logs/stampslog', 'Stamps history', 'Stamps sent and received'],
      ['stats/medals', 'Medals', 'Medals you received'],
      ['stats/medalprogress', 'Medal progress', 'How close you are to the next ones'],
    ],
  },
  people: {
    '': [
      ['network/buddies', 'Buddies', 'Your buddies and open requests'],
      ['network/subscribers', 'Subscribers', 'Members who follow you'],
      ['network/studios', 'Studios', 'Studios you belong to'],
      ['network/clubs', 'Clubs', 'Clubs you belong to'],
    ],
  },
  status: {
    '': [
      ['cc/withholds', 'Withheld submissions', 'Submissions taken offline until you fix something'],
      ['cc/freezes', 'Freezes', 'Freezes you received'],
      ['cc/gags', 'Gags', 'Gags you received'],
      ['cc/bleeps', 'Bleeps', 'Bleeps you received'],
      ['submissions/support', 'Support tickets', 'Tickets you sent to staff'],
      ['submissions/gmapps', 'Game manager applications', 'Applications you sent in'],
    ],
  },
  uploads: {
    '': [
      ['submissions/sublog', 'All your submissions', 'Everything you uploaded, of every type'],
    ],
  },
  bell: {
    '': [
      ['reminders', 'Reminders', 'Things that need your attention'],
    ],
  },
  menu: {
    '': [
      ['account/logout', 'Log out', 'At the bottom of the avatar menu'],
    ],
  },
};

const ITEMS: KnownItem[] = Object.entries(KNOWN).flatMap(([place, groups]) =>
  Object.entries(groups).flatMap(([group, list]) =>
    list.map(([key, name, desc]) => ({ key, place: place as PlaceKey, group, name, desc })),
  ),
);

/** Items are recognised by their path, because GameBanana may translate their titles. */
export function itemKey(url: string): string {
  return new URL(gb(url)).pathname.replace(/^\/members\//, '').replace(/\/\d+\/?$/, '');
}

export function resolveItems(portal: SettingsPortal): Item[] {
  const entries = Object.values(portal._aCategories ?? {}).flat();
  if (!entries.length || entries.some((entry) => typeof entry?._sUrl !== 'string')) throw new ApiError('shape');
  const items = entries
    .map((entry): Item => {
      const key = itemKey(entry._sUrl);
      const known = ITEMS.find((item) => item.key === key);
      return {
        ...(known ?? { key, place: 'other', group: '', name: entry._sTitle, desc: entry._sDescription ?? '' }),
        original: entry._sTitle,
        href: gb(entry._sUrl),
        count: entry._nCount ?? null,
      };
    });
  const position = (item: Item) => ITEMS.findIndex((known) => known.key === item.key) + 1 || ITEMS.length + 1;
  return items.sort((a, b) => position(a) - position(b));
}

export function whereText(item: KnownItem): string {
  const { title } = PLACES[item.place];
  return SECTIONS.includes(item.place as SectionKey) ? `Settings, ${title}` : title;
}

/** Lists of the member's own posts that GameBanana's settings do not mention. The member's posts under other pages are in the Messages menu. */
const isUploads = (key: string) => key.startsWith('submissions/') && key !== 'submissions/posts';

/** The item a page belongs to, if it is one of the member's own pages. An item we do not know has no name. */
export function placeOfPage(url: URL, memberId: number | null): KnownItem | null {
  if (!memberId || !url.pathname.endsWith(`/${memberId}`)) return null;
  const key = itemKey(url.pathname);
  const known = ITEMS.find((item) => item.key === key);
  if (known) return known;
  const place = isUploads(key) ? 'uploads' : key.startsWith('settings/') ? 'other' : null;
  return place && { key, place, group: '', name: '', desc: '' };
}
