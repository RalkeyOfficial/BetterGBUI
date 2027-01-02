import type { listUnfinished, Unfinished } from '../../form/unfinished';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import { longAgo } from '../format';

/** What someone can add to a game, by its model, with what it is for. */
export const GROUPS: { title: string; kinds: [model: string, about: string][] }[] = [
  {
    title: 'To download',
    kinds: [
      ['Mod', 'Changes how the game looks, sounds or plays'],
      ['Tool', 'A program for modding or for the game'],
      ['Sound', 'Sound effects and voices'],
      ['Script', 'Settings, macros and commands'],
      ['Spray', 'Pictures to spray in a game'],
    ],
  },
  {
    title: 'While you make it',
    kinds: [
      ['Wip', 'Something you are still making'],
      ['Concept', 'Sketches and drawings'],
      ['Project', 'A folder for your development work'],
      ['Request', 'Ask others to make something'],
      ['Contest', 'Let others compete'],
      ['Jam', 'Let others make something before a deadline'],
    ],
  },
  {
    title: 'To talk and teach',
    kinds: [
      ['Tutorial', 'Teach something about modding or the game'],
      ['Question', 'Get help'],
      ['Thread', 'Start a discussion'],
      ['Blog', 'Anything you want to write about'],
      ['Article', 'A longer text with its own layout'],
      ['News', 'About the game or the site'],
      ['Poll', 'Ask people to choose'],
      ['Event', 'Something on a date'],
      ['Ware', 'Something you sell'],
    ],
  },
];

/** What belongs to no game. */
export const NO_GAME = ['App', 'Bug', 'Club', 'Game', 'Idea', 'Model', 'Review', 'Studio', 'StatusUpdate', 'Wiki'];

/** What a new category can be for, with GameBanana's address for its form. Without one, the address is not known. */
export const CATEGORIES: [name: string, slug?: string][] = [
  ['Mod', 'modcats'],
  ['Sound', 'soundcats'],
  ['Spray', 'spraycats'],
  ['Tool', 'toolcats'],
  ['Script', 'scriptcats'],
  ['Tutorial', 'tutcats'],
  ['WiP', 'wipcats'],
  ['Concept', 'conceptcats'],
  ['Request'],
  ['Contest', 'contestcats'],
  ['Article'],
  ['Blog', 'blogcats'],
  ['News'],
  ['Poll'],
  ['Question', 'questioncats'],
  ['Forum'],
  ['Event', 'eventcats'],
  ['Ware', 'warecats'],
  ['Model'],
  ['Wiki'],
  ['Generator'],
];

/** The steps of the form, in their order. */
export const STEP_NAMES = ['Files', 'Installing', 'Pictures', 'Text', 'Credits', 'License', 'Settings', 'Check'] as const;

/** The form for a new post. The game is 0 for what belongs to none. */
export const formHref = (model: string, game: number): string => gb(`/${sectionOf(model).slug}/add${game ? `?gameid=${game}` : ''}`);

/** The form for a new category, or GameBanana's own page with all of them. */
export const categoryHref = (slug: string | undefined, game: number): string => gb(slug ? `/${slug}/add?gameid=${game}` : `/add?gameid=${game}&bgbui=original`);

export type Draft = Awaited<ReturnType<typeof listUnfinished>>[number];
/** What an unfinished post is called in a list, and where it was left. */
export const titleOf = ({ model, values }: Unfinished): string => values.title.trim() || `A ${sectionOf(model).one.toLowerCase()} without a title yet`;
export function aboutOf({ at, sent, post: { model, game, step } }: Draft): string {
  const what = `${sectionOf(model).one}${game.name && ` for ${game.name}`}.`;
  if (sent) return `${what} It was on its way ${longAgo(at)}, without an answer.`;
  return `${what} You stopped ${longAgo(at)}${STEP_NAMES[step] ? ` at ${STEP_NAMES[step]}` : ''}.`;
}
