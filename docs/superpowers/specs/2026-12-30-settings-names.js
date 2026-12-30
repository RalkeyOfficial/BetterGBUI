// [GameBanana's name, new name, description]
const PLACES = {
  account: { title: 'Account and security', icon: 'lock', settings: true, groups: [['', [
    ['Identity', 'Name, email and avatar', 'Your username, email address, avatar and signature image'],
    ['Login', 'Login method and alerts', 'How you log in, and when to warn you about a new login'],
    ['Change Password', 'Password', 'Choose a new password'],
    ['2FA', 'Two-factor authentication', 'Ask for a code when you log in'],
    ['Trusted Devices', 'Signed-in devices', 'See where you are logged in and remove devices'],
    ['Email Log', 'Emails sent to you', 'Every email GameBanana has sent you'],
    ['Apps', 'Installed apps', 'GameBanana apps on your account'],
    ['Ripe', 'Ripe membership', 'Your own and gifted subscriptions'],
    ['Exchange', 'Game keys', 'Keys you bought, sold or have for sale'],
    ['Scrubber', 'Delete account', 'Delete your membership and erase your personal data'],
  ]]] },
  privacy: { title: 'Privacy and content', icon: 'eye', settings: true, groups: [['', [
    ['Content Filtering', 'Sensitive content', 'Show, warn about or hide each kind of sensitive content'],
    ['Visibility', 'Online status and location', 'What other members can see about you'],
    ['Blocker', 'Blocked members', 'Members who cannot contact you'],
  ]]] },
  appearance: { title: 'Site appearance', icon: 'palette', settings: true, groups: [['', [
    ['NavOptions', 'Layout and navigation', 'Page width, menus and how lists load'],
    ['Subscribed Games Order', 'Order of your games', 'Drag your games into the order you want'],
    ['Translation', 'Translation language', 'The language submissions are translated into'],
    ['Browsing Uberstyle', 'Custom site style', 'Your own CSS while you browse'],
    ['Shortcuts', 'Personal shortcuts', 'Your own links in the menu'],
  ]]] },
  profile: { title: 'Your profile', icon: 'user', settings: true, groups: [['Shown on your profile', [
    ['Bio', 'About you', 'Short facts about yourself'],
    ['Contacts', 'Contact details', 'Ways to reach you'],
    ['PC Specs', 'PC specs', 'Your PC parts and other hardware'],
    ['Gaming Devices', 'Gaming devices', 'What you play on'],
    ['Software Kit', 'Software you use', 'The programs you make things with'],
    ['Communities', 'Communities', 'Your communities on other sites'],
    ['Staff Profile', 'Staff blurb', 'Text shown on the staff page'],
  ]], ['Layout and style', [
    ['Profile WYSIWYG Editor', 'Profile layout', 'Drag the parts of your profile into place'],
    ['Profile Template', 'Profile HTML', 'Write your own profile HTML'],
    ['Uberstyle', 'Custom profile style', 'Your own CSS on your profile'],
    ['Online Status', 'Online and offline text', 'The label next to your name'],
    ['SubjectShaper', 'Submission title style', 'Font and colours of links to your submissions'],
    ['Cooltip', 'Profile hover card', 'The card shown when someone points at your avatar'],
    ['CubeAtar', '3D avatar cube', 'Turn your avatar into a spinning cube'],
    ['Unlocks', 'Unlock extras with points', 'Spend points on more profile features'],
  ]]] },
  creating: { title: 'Creating', icon: 'pencil', settings: true, groups: [['', [
    ['Donation Methods', 'Ways to donate', 'Shown on your profile and submissions'],
    ['Default License', 'Default license', 'The license new submissions start with'],
    ['GSA', 'Announcement on all your submissions', 'One message shown on everything you made'],
  ]]] },
  activity: { title: 'My activity', icon: 'activity', groups: [['Following and installing', [
    ['Subscriptions', 'Subscriptions', 'Games, members and submissions you follow'],
    ['Remote Installs', 'Queued installs', '1-click installs waiting for your mod manager'],
  ]], ['Submissions', [
    ['Liked Submissions', 'Liked', 'Submissions you liked'],
    ['Thanked Submissions', 'Thanked', 'Submissions you thanked'],
    ['Featured Submissions', 'Featured', 'Submissions featured'],
  ]], ['Community', [
    ['Solved Questions', 'Solved questions', 'Questions you solved'],
    ['Voted Polls', 'Polls', 'Polls you voted on'],
    ['Rated Ideas', 'Ideas', 'Ideas you rated'],
    ['Contributed Bounties', 'Bounties you added to', 'Bounties you contributed to'],
    ['Awarded Bounties', 'Bounties you received', 'Bounties awarded to you'],
    ['Participated Contests', 'Contests', 'Contests you entered'],
  ]], ['Points and medals', [
    ['Overview', 'Account stats', 'All your numbers in one place'],
    ['Points', 'Points stats', 'Where your points come from'],
    ['Points Log', 'Points history', 'Points gained and lost'],
    ['Stamps Log', 'Stamps history', 'Stamps sent and received'],
    ['Medal Gallery', 'Medals', 'Medals you received'],
    ['Medal Progress', 'Medal progress', 'How close you are to the next ones'],
  ]]] },
  people: { title: 'People', icon: 'users', groups: [['', [
    ['Buddies', 'Buddies', 'Your buddies and open requests'],
    ['Subscribers', 'Subscribers', 'Members who follow you'],
    ['Studios', 'Studios', 'Studios you belong to'],
    ['Clubs', 'Clubs', 'Clubs you belong to'],
  ]]] },
  status: { title: 'Account status', icon: 'status', groups: [['', [
    ['Withholds', 'Withheld submissions', 'Submissions taken offline until you fix something', 1],
    ['Freezes', 'Freezes', 'Freezes you received', 0],
    ['Gags', 'Gags', 'Gags you received', 0],
    ['Bleeps', 'Bleeps', 'Bleeps you received', 0],
    ['Support Tickets', 'Support tickets', 'Tickets you sent to staff'],
    ['GM Apps', 'Game manager applications', 'Applications you sent in'],
  ]]] },
  uploads: { title: 'My uploads', icon: 'uploads', groups: [['', [
    ['Sublog', 'All your submissions', 'Everything you uploaded, of every type'],
  ]]] },
  bell: { title: 'Notifications', icon: 'bell', hidden: true, groups: [['', [
    ['Reminders', 'Reminders', 'Things that need your attention'],
  ]]] },
  menu: { title: 'Avatar menu', icon: 'user', hidden: true, groups: [['', [
    ['Logout', 'Log out', 'At the bottom of the avatar menu'],
  ]]] },
};

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const ITEMS = Object.entries(PLACES).flatMap(([place, p]) => p.groups.flatMap(([, list]) =>
  list.map(([old, name, desc, count]) => ({ place, old, name, desc, count, id: slug(old) }))));
