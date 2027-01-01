import { gb } from '../origin';

export interface NavLink {
  name: string;
  href: string;
  external?: boolean;
}

const here = (list: [name: string, path: string][]): NavLink[] => list.map(([name, path]) => ({ name, href: gb(path) }));
const outside = (list: [name: string, href: string][]): NavLink[] =>
  list.map(([name, href]) => ({ name, href, external: true }));

export const BROWSE: NavLink[] = here([
  ['Mods', '/mods'],
  ['Games', '/games'],
  ['Best of GameBanana', '/mods/featured'],
  ['Community', '/?bgbui=community'],
]);

export const ALL_PAGES: { title: string; links: NavLink[] }[] = [
  {
    title: 'Content',
    links: here([
      ['Mods', '/mods'],
      ['Games', '/games'],
      ['Best of GameBanana', '/mods/featured'],
      ['Apps', '/apps'],
      ['Generators', '/generators'],
      ['Models', '/models'],
      ['Reviews', '/reviews'],
      ['Add a submission', '/add'],
    ]),
  },
  {
    title: 'Community',
    links: here([
      ['Spotlight', '/?bgbui=community'],
      ['Latest replies', '/discussions'],
      ['Threads', '/threads'],
      ['Blogs', '/blogs'],
      ['Polls', '/polls'],
      ['Jams', '/jams'],
      ['News', '/news'],
      ['Questions', '/questions'],
      ['Requests', '/requests'],
      ['Ideas', '/ideas'],
      ['Wikis', '/wikis'],
      ['Clubs', '/clubs'],
      ['Studios', '/studios'],
      ['Studio ranks', '/studios/ranks'],
      ['Studio awards', '/studios/logs/awards'],
      ['Open positions', '/studios/all-open-positions'],
      ['Bugs', '/bugs'],
      ['Initiatives', '/initiatives'],
      ['Status updates', '/statusupdates'],
    ]),
  },
  {
    title: 'Members',
    links: here([
      ['All members', '/members'],
      ['Online now', '/members/public/online'],
      ['Honorary members', '/members/public/honorary'],
      ['Portfolios', '/members/public/portfolio'],
    ]),
  },
  {
    title: 'Leaderboards',
    links: here([
      ['Donors', '/members/public/leaderboards/donors'],
      ['Donees', '/members/public/leaderboards/donees'],
      ['Exemplifications', '/members/public/leaderboards/exemplifications'],
      ['Submitters', '/members/public/leaderboards/submitters'],
      ['Subscribers', '/members/public/leaderboards/subscribers'],
      ['Thankers', '/members/public/leaderboards/thankers'],
      ['Thanked', '/members/public/leaderboards/thanked'],
    ]),
  },
  {
    title: 'Activity logs',
    links: here([
      ['Awards', '/members/public/logs/awards'],
      ['Medals', '/medals'],
      ['Medal library', '/wikis/1950'],
      ['Medal perks', '/wikis/1997'],
      ['Points', '/members/public/logs/points'],
      ['Unlocks', '/members/public/logs/unlocks'],
    ]),
  },
  {
    title: 'GameBanana',
    links: [...here([['Ripe', '/ripe']]), ...outside([['Checkpoint', 'https://checkpoint.cc/']])],
  },
  {
    title: 'Help',
    links: here([
      ['About', '/wikis/1931'],
      ['FAQ', '/wikis/1890'],
      ['Contact', '/wikis/16'],
      ['Feedback', '/ideas/add'],
      ['Report a bug', '/bugs/add'],
    ]),
  },
  {
    title: 'Rules and policies',
    links: here([
      ['Site rules', '/rules'],
      ['Terms of service', '/wikis/334'],
      ['Privacy policy', '/wikis/1873'],
      ['DMCA policy', '/wikis/677'],
      ['Sexual harassment', '/wikis/2097'],
      ['Age restrictions', '/wikis/2036'],
      ['Do not sell my personal information', '/#ccpa-optout'],
    ]),
  },
  {
    title: 'Network',
    links: [
      ...here([
        ['BananaExchange', '/exchange'],
        ['Fileservers', '/fileservers'],
      ]),
      ...outside([
        ['gbAPI', 'https://www.postman.com/s0nought/workspace/gb-api-v12'],
        ['gbAPI (old)', 'https://api.gamebanana.com/'],
        ['genr8rs', 'https://genr8rs.com/'],
        ['banana.org', 'https://banana.org/'],
      ]),
    ],
  },
  {
    title: 'Follow GameBanana',
    links: outside([
      ['Discord', 'https://discord.gg/h5xJv9M'],
      ['Steam', 'https://steamcommunity.com/groups/gamebanana'],
      ['Bluesky', 'https://bsky.app/profile/gamebanana.bsky.social'],
      ['Twitter', 'https://twitter.com/gamebanana'],
      ['YouTube', 'https://youtube.com/user/gamebananasite'],
      ['Facebook', 'https://facebook.com/GameBanana'],
    ]),
  },
];
