import { gb } from '../origin';
import type { IconName } from '../ui/icons';
import type { NavLink } from './links';

export interface Section {
  model: string;
  /** The part of the address, as in `/mods/games/1`. */
  slug: string;
  name: string;
  /** What one of them is called. */
  one: string;
  icon: IconName;
  /** Shown as lines of text, because its pictures say nothing. */
  lines?: boolean;
  /** Its list is a tab of our Community page. */
  community?: boolean;
  /** Each of its entries has a page that is not built like that of a mod, and stays GameBanana's. */
  own?: boolean;
}

const section = (model: string, slug: string, name: string, one: string, icon: IconName, more: Partial<Section> = {}): Section => ({
  model,
  slug,
  name,
  one,
  icon,
  ...more,
});
const lines = { lines: true };
const community = { community: true };
const own = { own: true };

// GameBanana's data feed often gives only the model name of a section. This is our own order.
const LIST: Section[] = [
  section('Mod', 'mods', 'Mods', 'Mod', 'puzzle'),
  section('Wip', 'wips', 'WiPs', 'WiP', 'traffic-cone'),
  section('Sound', 'sounds', 'Sounds', 'Sound', 'music', lines),
  section('Spray', 'sprays', 'Sprays', 'Spray', 'spray-can'),
  section('Tool', 'tools', 'Tools', 'Tool', 'wrench'),
  section('Script', 'scripts', 'Scripts', 'Script', 'file-code'),
  section('Tutorial', 'tuts', 'Tutorials', 'Tutorial', 'pencil'),
  section('Question', 'questions', 'Questions', 'Question', 'circle-help', { ...lines, ...community }),
  section('Request', 'requests', 'Requests', 'Request', 'gift', community),
  section('Thread', 'threads', 'Threads', 'Thread', 'messages-square', { ...lines, ...community }),
  section('News', 'news', 'News', 'News', 'newspaper', { ...lines, ...community }),
  section('Article', 'articles', 'Articles', 'Article', 'file-text', lines),
  section('Blog', 'blogs', 'Blogs', 'Blog', 'rss', { ...lines, ...community }),
  section('Concept', 'concepts', 'Concepts', 'Concept', 'palette'),
  section('Project', 'projects', 'Projects', 'Project', 'briefcase'),
  section('Contest', 'contests', 'Contests', 'Contest', 'trophy', own),
  section('Event', 'events', 'Events', 'Event', 'calendar'),
  section('Jam', 'jams', 'Jams', 'Jam', 'zap', community),
  section('Poll', 'polls', 'Polls', 'Poll', 'vote', { ...lines, ...community }),
  section('Ware', 'wares', 'Wares', 'Ware', 'package'),
  section('Wiki', 'wikis', 'Wikis', 'Wiki', 'book-open', { ...lines, ...community }),
  section('Idea', 'ideas', 'Ideas', 'Idea', 'lightbulb', { ...lines, ...community }),
  section('Initiative', 'initiatives', 'Initiatives', 'Initiative', 'target', { ...lines, ...community }),
  section('Studio', 'studios', 'Studios', 'Studio', 'star', { ...community, ...own }),
  section('Club', 'clubs', 'Clubs', 'Club', 'users', { ...community, ...own }),
  section('Model', 'models', 'Models', 'Model', 'box'),
  section('Review', 'reviews', 'Reviews', 'Review', 'clipboard-check', lines),
  section('Collection', 'collections', 'Collections', 'Collection', 'library', own),
];

// Not lists of ours, but their entries turn up in search and in the feed.
const ELSEWHERE: Section[] = [
  section('Game', 'games', 'Games', 'Game', 'gamepad-2'),
  section('Member', 'members', 'Members', 'Member', 'user'),
  section('Bug', 'bugs', 'Bugs', 'Bug', 'bug'),
  section('App', 'apps', 'Apps', 'App', 'layout-grid'),
  section('Generator', 'generators', 'Generators', 'Generator', 'cog'),
  section('StatusUpdate', 'statusupdates', 'Status updates', 'Status update', 'megaphone'),
];

const byModel = new Map([...LIST, ...ELSEWHERE].map((s) => [s.model, s]));
const fromSlug = new Map(LIST.map((s) => [s.slug, s]));

export const bySlug = (slug: string): Section | undefined => fromSlug.get(slug);

/** Any section, also one GameBanana adds later, which then goes by its model name. */
export const sectionOf = (model: string): Section =>
  byModel.get(model) ?? section(model, `${model.toLowerCase()}s`, `${model}s`, model, 'folder');

export const isKnown = (model: string): boolean => byModel.has(model);

const NOT_IN_GAMES = ['Idea', 'Initiative', 'Studio', 'Club', 'Model', 'Review', 'Collection'];

/** Links to the sections a game has. Sections we do not know are left out. */
export function gameSections(gameId: number, models: string[]): NavLink[] {
  return LIST.filter((s) => models.includes(s.model) && !NOT_IN_GAMES.includes(s.model)).map(({ name, slug }) => ({
    name,
    href: gb(`/${slug}/games/${gameId}`),
  }));
}
