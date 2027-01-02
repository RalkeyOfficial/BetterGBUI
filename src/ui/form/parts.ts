import type { FormCopy } from '../../form/copy';
import { isMe, others, whoElse } from '../../form/credits';
import { licenseOf } from '../../form/licenses';
import { type AiLevel, type Area, emptyValues, type PostValues } from '../../form/values';
import { CHOOSE_AGAIN, creditsIn, GONE, halfCredits, halfLicense, halfNeeds, MEDIA, needsIn, refusal } from '../../form/write';
import { plainText } from '../../nav/html';
import { hasLink } from './needs';

// What the parts of a new post are called and for, what is missing, and what would make the post better.

export type PartKey =
  | 'files' | 'version' | 'alt'
  | 'reqs' | 'install' | 'oneclick'
  | 'pics' | 'media'
  | 'title' | 'category' | 'subtitle' | 'body' | 'ratings' | 'tags' | 'notes'
  | 'authors' | 'port' | 'ai' | 'studio' | 'helpers'
  | 'license' | 'paid'
  | 'comments' | 'asks' | 'issues' | 'donations' | 'ripe' | 'toc' | 'jam' | 'contest' | 'wip' | 'project' | 'locked';

export interface PartInfo {
  /** The ids of GameBanana's parts behind it. */
  ids: string[];
  title: string;
  about: string;
  /** For what GameBanana requires: what is missing, such as "a title". */
  need?: string;
  /** Whether someone filled it in or chose something. */
  filled(values: PostValues, copy: FormCopy | null): boolean;
  /** What is filled in halfway, so that it cannot be sent, or empty. `stopped` has all reasons. */
  stops?(values: PostValues): string;
  /** What would make it better for the post of this account, or empty. */
  advice?(values: PostValues, account: number): string;
  /** In one line, for a closed part and for Check. Also says what it is without an answer, and is empty when that is nothing. */
  shown(values: PostValues, copy: FormCopy | null): string;
}

/** What the buttons above a long text put in it. */
export const STARTS: Record<'body' | 'install', [title: string, html: string][]> = {
  body: [
    ['What it does', '<h2>What it does</h2><p><br></p>'],
    ['What is in it', '<h2>What is in it</h2><ul><li><br></li></ul>'],
    ['Good to know', '<h2>Good to know</h2><p><br></p>'],
    ['Known problems', '<h2>Known problems</h2><ul><li><br></li></ul>'],
  ],
  install: [
    ['With a mod manager', '<h2>With a mod manager</h2><ol><li>Press the install button next to the file here on GameBanana.</li><li>Turn the mod on in [your mod manager].</li><li>Start the game.</li></ol>'],
    ['By hand', '<h2>By hand</h2><ol><li>Download the file and unpack it.</li><li>Put the folder in [the Mods folder].</li><li>Start the game, or press [F10] when it is already running.</li></ol>'],
    ['Removing it', '<h2>Removing it</h2><ol><li>Delete the folder from [the Mods folder].</li></ol>'],
  ],
};
const OUR_HEADINGS = Object.values(STARTS).flat().map(([title]) => title);

interface Read {
  text: string;
  /** How many letters it has without the headings we offer. */
  letters: number;
  /** Has a text of its own, or something to look at. */
  isFilled: boolean;
}
function read(html: string): Read {
  const text = plainText(html);
  const page = new DOMParser().parseFromString(html, 'text/html');
  const ours = [...page.querySelectorAll('h2')].map((one) => one.textContent.trim()).filter((one) => OUR_HEADINGS.includes(one));
  const letters = Math.max(0, text.length - ours.reduce((sum, one) => sum + one.length + 1, 0));
  return { text, letters, isFilled: letters > 0 || page.querySelector(MEDIA) !== null };
}
/** Remembers the last text, because all of this is asked again at every key that is typed. */
function reader(): (html: string) => Read {
  let known = '';
  let found: Read = { text: '', letters: 0, isFilled: false };
  return (html) => {
    if (html !== known) [known, found] = [html, read(html)];
    return found;
  };
}
const inBody = reader();
const inInstall = reader();
const inLicense = reader();
const inAsks = reader();
const inNotes = reader();

const MOST = 46;
const cut = (text: string) => (text.length > MOST ? `${text.slice(0, MOST).replace(/\p{Cs}$/u, '').trim()}...` : text);
const showText = ({ text, isFilled }: Read) => cut(text) || (isFilled ? 'A picture or video' : '');
const many = (count: number, name: string) => (count ? `${count} ${name}${count === 1 ? '' : 's'}` : '');
const few = (names: string[]) => `${names.slice(0, 2).join(' and ')}${names.length > 2 ? ` and ${names.length - 2} more` : ''}`;
const namesIn = (list: string[]) => list.map((one) => one.trim()).filter(Boolean);
const partOf = (copy: FormCopy | null, id: string) => copy?.parts.find((one) => one.id === id);
/** What the form offers here, with what GameBanana calls it. */
function optionsOf(copy: FormCopy | null, id: string, ending: string): Map<string, string> {
  const part = partOf(copy, id);
  return new Map(part?.fields.find((one) => one.name === part.name + ending)?.options);
}
/** What these choices are called, or null when one of them is not in the form. */
function labelsOf(copy: FormCopy | null, id: string, ending: string, chosen: string[]): string[] | null {
  const options = optionsOf(copy, id, ending);
  const labels = chosen.map((one) => options.get(one));
  return labels.every((one) => one !== undefined) ? labels : null;
}

/** What is set now: the choice of the user, or else what the form has. */
const valueOf = (id: string, { plain }: PostValues, copy: FormCopy | null) => plain[id] ?? partOf(copy, id)?.fields[0]?.value ?? '';
type Plain = Pick<PartInfo, 'ids' | 'filled' | 'shown'>;
type Choice = [value: string, label: string];
/** What a part starts as, and its choices. */
interface Choices {
  first: string;
  choices: Choice[];
}
const ON_OFF: Choice[] = [['true', 'Enabled'], ['false', 'Disabled']];
/** The value of "none" in a list to choose from. */
const NONE = '0';
const orNone = (label: string): Choices => ({ first: NONE, choices: [[NONE, label]] });
/** What is known of the parts with one choice until the form is there, by GameBanana's id. */
export const KNOWN_CHOICES: Record<string, Choices> = {
  Studio: orNone('No studio'),
  PaidContent: { first: 'free', choices: [['free', 'Free'], ['freemium', 'Freemium'], ['paid', 'Paid']] },
  CommentsMode: { first: 'open', choices: [['open', 'Open'], ['buddies', 'Buddies'], ['creator', 'Authors'], ['locked', 'Locked'], ['hidden', 'Hidden']] },
  IssuesToggle: { first: 'true', choices: ON_OFF },
  DonateToggle: { first: 'false', choices: ON_OFF },
  DonateRipeToggle: { first: 'true', choices: ON_OFF },
  TableOfContentsToggle: { first: 'false', choices: ON_OFF },
  Jam: orNone('Not for a Jam'),
  Contest: orNone('Not for a contest'),
  Wip: orNone('No WiP'),
  Project: orNone('No project'),
};
/** The ratings of GameBanana until the form is there. */
export const KNOWN_RATINGS: Choice[] = [
  ['cp', 'Crude or Profane'], ['st', 'Sexual Themes'], ['sc', 'Sexual Content'], ['bg', 'Blood and Gore'], ['au', 'Alcohol Use'],
  ['tu', 'Tobacco Use'], ['du', 'Drug Use'], ['ps', 'Flashing Lights & Patterns'], ['sa', 'Skimpy Attire'], ['lp', 'Lewd Angles & Poses'],
  ['pn', 'Partial Nudity'], ['nu', 'Full Nudity'], ['iv', 'Intense Violence'], ['ft', 'Fetishistic'], ['rp', 'Rating Pending'],
];
/** A part with one choice. */
function choice(id: string): Plain {
  const { first, choices } = KNOWN_CHOICES[id]!;
  return {
    ids: [id],
    filled: ({ plain }) => id in plain,
    shown(values, copy) {
      const now = copy ? valueOf(id, values, copy) : (values.plain[id] ?? first);
      const label = (copy ? partOf(copy, id)?.fields[0]?.options : choices)?.find(([value]) => value === now)?.[1];
      return label ?? (copy ? now && 'Choose again' : 'Chosen');
    },
  };
}

const LOCKS: Record<string, string> = { PortfolioImage: 'Portfolio', PortfolioToggle: 'Portfolio', AnalyticsToggle: 'Analytics', DownloadLogMode: 'Download Log' };
const lockedIn = (copy: FormCopy) => copy.parts.filter((one) => one.locked);

function adviseFiles({ files }: PostValues): string {
  const bare = files.filter(({ about }) => !about.trim()).map(({ name }) => name);
  if (files.length < 2 || !bare.length) return '';
  return `Say what is in ${bare.length === files.length ? 'each file' : few(bare)}, so people know which one to take.`;
}

function adviseCredits(values: PostValues, account: number): string {
  if (values.who && !values.others && !others(values, account).length) return 'Say whether anything in it is made by someone else.';
  if (values.who && values.others === 'yes' && !whoElse(values, account).credited) return 'Add what others made, with their name.';
  const bare = creditsIn(values).flatMap((one) => one.people).filter((one) => !one.role && !isMe(one, account)).map((one) => one.name);
  return bare.length ? `Say what ${few(bare)} made.` : '';
}

function adviseNeeds(values: PostValues): string {
  if (!values.needs) return 'Say whether people need something else first. Otherwise they only find out when it does not work.';
  if (values.needs === 'no') return '';
  const needs = needsIn(values);
  const bare = needs.filter((one) => !one.url && hasLink(one));
  if (!needs.length) return 'Add what people need.';
  return bare.length ? `Add a link for ${bare.map((one) => one.name).join(' and ')}, so people can find it.` : '';
}

/** In capitals, and with more letters from A to Z than anything else. */
const isLoud = (title: string) => title.length > 7 && title === title.toUpperCase() && (title.match(/[A-Z]/g)?.length ?? 0) * 2 > title.replace(/\s/g, '').length;
function adviseTitle({ title }: PostValues): string {
  // "1.5x" and "1.5 x" are a size.
  if (/\bv?\d+\.\d+(?!\d*(?:[x×]|\s[x×](?![a-z])))/i.test(title)) return 'Leave the version out of the title. It has its own place, and there it changes with every update.';
  if (isLoud(title)) return 'A title in capitals is hard to read in a list.';
  return /[[({]?\b(update|updated|new|wip)\b[\])}]/i.test(title) ? 'Leave words such as "Update" out. GameBanana already shows when it was updated.' : '';
}

function adviseInstall({ install }: PostValues): string {
  const { text, isFilled } = inInstall(install);
  if (!isFilled) return 'Say how to install it, also for someone who never installed a mod.';
  const gaps = new Set(text.match(/\[[^[\]]+\]/g));
  return gaps.size ? `Fill in the parts between brackets: ${[...gaps].join(', ')}.` : '';
}

/** What GameBanana asks about AI for. */
export const AREAS: [Area, string][] = [['art', 'Art/Visuals'], ['code', 'Code/Logic'], ['audio', 'Audio'], ['concept', 'Concept/Planning/Design'], ['profile', 'Submission Elements']];
const USED: Partial<Record<AiLevel, string>> = { mi: 'Minor', mo: 'Moderate', ma: 'Major' };
const saidAi = ({ ai }: PostValues) => AREAS.every(([area]) => ai[area]);
function showAi(values: PostValues): string {
  if (!saidAi(values)) return '';
  const used = AREAS.flatMap(([area, title]) => (USED[values.ai[area]!] ? [`${title}: ${USED[values.ai[area]!]}`] : []));
  return used.join(', ') || 'No AI';
}

function showOneClick({ oneclick: { mode, managers } }: PostValues, copy: FormCopy | null): string {
  if (mode !== 'enable_specific') return { '': 'Not chosen', enable_all: 'All', disable_all: 'None' }[mode];
  return labelsOf(copy, 'OCMMSupport', '[managers][]', managers)?.join(', ') ?? many(managers.length, 'mod manager');
}

const leastPictures = (copy: FormCopy | null) => copy?.pictures?.least ?? 2;

export const PARTS: Record<PartKey, PartInfo> = {
  files: {
    ids: ['Files'], title: 'Files', about: 'What people download. The first one is the main download.', need: 'a file',
    filled: ({ files }) => files.length > 0,
    advice: adviseFiles,
    shown: ({ files }) => many(files.length, 'file'),
  },
  version: {
    ids: ['Version'], title: 'Version', about: 'The version of the whole mod. It shows at the top of your post.',
    filled: ({ version }) => version.trim() !== '',
    advice: ({ version }) => (version.trim() ? '' : 'Without a version, people cannot see whether theirs is out of date.'),
    shown: ({ version }) => version.trim(),
  },
  alt: {
    ids: ['AlternateFileSources'], title: 'Alternate File Sources', about: 'Other places to get it, such as GitHub or the Steam Workshop. They show below your files.',
    filled: ({ alt }) => alt.some((one) => one.url.trim()),
    shown: ({ alt }) => many(namesIn(alt.map((one) => one.url)).length, 'link'),
  },
  reqs: {
    ids: ['Requirements'], title: 'Requirements', about: 'Does it need anything besides the game? It shows below your files.',
    filled: (values) => values.needs === 'no' || needsIn(values).length > 0,
    stops: halfNeeds,
    advice: adviseNeeds,
    shown: ({ needs, requirements }) => (needs === 'no' ? 'Only the game' : cut(namesIn(requirements.map((one) => one.name)).join(', '))),
  },
  install: {
    ids: ['InstallationInstructions'], title: 'Installation Instructions', about: 'How to install it, step by step. It shows next to your files.',
    filled: ({ install }) => inInstall(install).isFilled,
    advice: adviseInstall,
    shown: ({ install }) => showText(inInstall(install)),
  },
  oneclick: {
    ids: ['OCMMSupport'], title: '1-Click Support', about: 'Which mod managers get an install button next to your files.',
    filled: ({ oneclick }) => oneclick.mode !== '',
    shown: (values, copy) => showOneClick(values, copy) || 'None yet',
  },
  pics: {
    ids: ['Screenshots'], title: 'Screenshots', about: 'The first one is the picture people see in lists.', need: 'pictures',
    filled: ({ pictures }, copy) => pictures.length >= leastPictures(copy),
    shown: ({ pictures }) => many(pictures.length, 'picture'),
  },
  media: {
    ids: ['EmbeddedMedia'], title: 'Video, GIFs & 3D Models', about: 'Links to YouTube, Vimeo, GIPHY, Tenor, p3d, Sketchfab or ArtStation. They show with your pictures. Link back to your mod below a YouTube video and GameBanana gives you 20 points.',
    filled: ({ media }) => namesIn(media).length > 0,
    shown: ({ media }) => many(namesIn(media).length, 'link'),
  },
  title: {
    ids: ['Name'], title: 'Mod Title', about: 'The name people see in lists and search.', need: 'a title',
    filled: ({ title }) => title.trim() !== '',
    advice: adviseTitle,
    shown: ({ title }) => title.trim(),
  },
  category: {
    ids: ['Category'], title: 'Category', about: 'Where people find it when they browse. Go as deep as fits.', need: 'a category',
    filled: ({ category }) => category > 0,
    // The form does not know its name.
    shown: ({ category }) => (category ? 'Chosen' : ''),
  },
  subtitle: {
    ids: ['Description'], title: 'Subtitle', about: 'One line under the title. If your mod gets featured, the homepage shows it too.',
    filled: ({ subtitle }) => subtitle.trim() !== '',
    advice: ({ subtitle }) => (subtitle.trim() ? '' : 'One line that says what it is, for people who only see the top of your post.'),
    shown: ({ subtitle }) => cut(subtitle.trim()),
  },
  body: {
    ids: ['Article'], title: 'Body', about: 'The main text of your post: what it does, what is in it, and what people should know first.', need: 'a text',
    filled: ({ body }) => inBody(body).isFilled,
    advice: ({ body }) => (inBody(body).letters < 100 ? 'This is short. Say what it does, what is in it, and what people should know first.' : ''),
    shown: ({ body }) => showText(inBody(body)),
  },
  ratings: {
    ids: ['ContentRatings'], title: 'Content Ratings', about: 'Tick what is in your mod or its pictures. People use this to hide what they do not want to see.',
    filled: ({ ratings, unrated }) => unrated || ratings.length > 0,
    advice: ({ ratings, unrated }) => (ratings.length || unrated ? '' : 'Say whether any of these are in it. A post with the wrong rating can be reported or withheld.'),
    shown: ({ ratings, unrated }, copy) => (unrated ? 'None of these' : (labelsOf(copy, 'ContentRatings', '[]', ratings)?.join(', ') ?? many(ratings.length, 'rating')) || 'None'),
  },
  tags: {
    ids: ['Tags'], title: 'Tags', about: 'Words people can click to find mods like yours.',
    filled: ({ tags }) => namesIn(tags).length > 0,
    shown: ({ tags }) => cut(namesIn(tags).join(', ')),
  },
  notes: {
    ids: ['DevNotes'], title: 'DevNotes', about: 'How you made it: programs, ideas, plans, known bugs. It is a separate part below the details.',
    filled: ({ notes }) => inNotes(notes).isFilled,
    shown: ({ notes }) => showText(inNotes(notes)),
  },
  authors: {
    ids: ['SubmissionAuthors', 'WhoIsTheCreator'], title: 'Authors', about: 'The credits on your post, for people and for things you used. They show in this order, below these headings.', need: 'who made it',
    filled: (values) => values.who !== '' && creditsIn(values).length > 0,
    stops: halfCredits,
    advice: adviseCredits,
    shown: (values) => cut(namesIn(creditsIn(values).flatMap((one) => one.people.map((person) => person.name))).join(', ')),
  },
  port: {
    ids: ['Ported'], title: 'Is this a port?', about: 'A port has parts that come out of another game.', need: 'whether it is a port',
    filled: ({ port }) => port !== '',
    shown: ({ port }) => ({ '': '', yes: 'Yes', no: 'No' })[port],
  },
  ai: {
    ids: ['AiUsage'], title: 'AI Usage', about: 'Whether AI was used, and for what. It shows with the details of your post.', need: 'AI use',
    filled: saidAi,
    shown: showAi,
  },
  studio: { title: 'Studio', about: 'Posts it in the name of a studio you are in, so it also shows on the page of that studio.', ...choice('Studio') },
  helpers: {
    ids: ['ContributingStudios'], title: 'Contributing Studios', about: 'Other studios that helped you make it.',
    filled: ({ helpers }) => helpers.length > 0,
    shown: ({ helpers }, copy) => cut(labelsOf(copy, 'ContributingStudios', '[]', helpers)?.join(', ') ?? many(helpers.length, 'studio')) || 'None',
  },
  license: {
    ids: ['License', 'LicenseChecklist'], title: 'License', about: 'What others may do with your work. Choose one and the text and the checklist are filled in for you.',
    filled: ({ license: { id } }) => id !== '',
    stops: halfLicense,
    advice: ({ license: { id } }) => (id ? '' : 'Without your own choice it gets CC BY-NC-ND 4.0: others may share it with your name on it, but not change it or sell it.'),
    shown: ({ license: { id, own } }) => (id === 'own' ? cut(inLicense(own).text) || 'Your own text' : (licenseOf(id)?.name ?? 'CC BY-NC-ND 4.0')),
  },
  paid: { title: 'Paid Content', about: 'Whether people have to pay for all or part of it.', ...choice('PaidContent') },
  comments: { title: 'Comments Mode', about: 'Who can write below your post.', ...choice('CommentsMode') },
  asks: {
    ids: ['CommentInstructions'], title: 'Comment Instructions', about: 'A note above the comment box, for example what you want feedback on.',
    filled: ({ asks }) => inAsks(asks).isFilled,
    shown: ({ asks }) => showText(inAsks(asks)),
  },
  issues: { title: 'Issues', about: 'A place where people report problems.', ...choice('IssuesToggle') },
  donations: { title: 'Donations', about: 'A way for people to give you money.', ...choice('DonateToggle') },
  ripe: { title: 'Donate Ripe Promo', about: 'A small button that says "Get me Ripe".', ...choice('DonateRipeToggle') },
  toc: { title: 'Table Of Contents', about: 'Handy for a long text with headings.', ...choice('TableOfContentsToggle') },
  jam: { title: 'Jam', about: 'Enters your mod in a Jam, a small contest on GameBanana with prizes.', ...choice('Jam') },
  contest: { title: 'Contest', about: 'Enters your mod in a contest you take part in.', ...choice('Contest') },
  wip: { title: 'WiP', about: 'Links it to the WiP you posted while making it.', ...choice('Wip') },
  project: { title: 'Project', about: 'Puts it in one of your projects.', ...choice('Project') },
  locked: {
    ids: Object.keys(LOCKS), title: 'Needs an unlock', about: 'These cost points, or come with Ripe.',
    filled: () => false,
    shown: (_, copy) => [...new Set(copy ? lockedIn(copy).map((one) => LOCKS[one.id] ?? one.title) : Object.values(LOCKS))].join(', '),
  },
};

export const STEPS: { title: string; about: string; parts: PartKey[] }[] = [
  { title: 'Files', about: '', parts: ['files', 'version', 'alt'] },
  { title: 'Installing', about: 'What people need to get it working the first time.', parts: ['reqs', 'install', 'oneclick'] },
  { title: 'Pictures', about: 'Show the mod in the game first. From close by, from a distance, and next to how it was before.', parts: ['pics', 'media'] },
  { title: 'Text', about: '', parts: ['title', 'category', 'subtitle', 'body', 'ratings', 'tags', 'notes'] },
  { title: 'Credits', about: '', parts: ['authors', 'port', 'ai', 'studio', 'helpers'] },
  { title: 'License', about: '', parts: ['license', 'paid'] },
  { title: 'Settings', about: 'All of this can stay as it is.', parts: ['comments', 'asks', 'issues', 'donations', 'ripe', 'toc', 'jam', 'contest', 'wip', 'project', 'locked'] },
  { title: 'Check', about: 'This is how your post will look. Click anything to change it.', parts: [] },
];
const ORDER = STEPS.flatMap((one) => one.parts);
const LISTS: PartKey[] = ['studio', 'jam', 'contest', 'wip', 'project'];
const CHOICES: PartKey[] = [...LISTS, 'paid', 'comments', 'issues', 'donations', 'ripe', 'toc'];

/** The lists of which several can be chosen. */
const SEVERAL: Partial<Record<PartKey, { ending: string; chosen(values: PostValues): string[]; keep(values: PostValues, left: string[]): Partial<PostValues> }>> = {
  ratings: { ending: '[]', chosen: ({ ratings }) => ratings, keep: (_, ratings) => ({ ratings }) },
  helpers: { ending: '[]', chosen: ({ helpers }) => helpers, keep: (_, helpers) => ({ helpers }) },
  oneclick: { ending: '[managers][]', chosen: ({ oneclick }) => oneclick.managers, keep: ({ oneclick }, managers) => ({ oneclick: { ...oneclick, managers } }) },
};
/** Those that are still on offer, and how many are not. Null for other parts. */
function leftOf(part: PartKey, values: PostValues, copy: FormCopy): { left: string[]; gone: number } | null {
  const several = SEVERAL[part];
  if (!several) return null;
  const options = optionsOf(copy, PARTS[part].ids[0]!, several.ending);
  const chosen = several.chosen(values);
  const left = chosen.filter((one) => !one.trim() || options.has(one.trim()));
  return { left, gone: chosen.length - left.length };
}

/** Why this part cannot be sent as it is now, in a sentence, or empty. The same as what `write` refuses. */
export function stopped(part: PartKey, values: PostValues, copy: FormCopy | null): string {
  const half = PARTS[part].stops?.(values);
  if (half || !copy) return half ?? '';
  const why = PARTS[part].ids.map((id) => refusal(copy, values, id)).find(Boolean) ?? '';
  const gone = why === CHOOSE_AGAIN && leftOf(part, values, copy)?.gone;
  return gone ? `${gone === 1 ? 'One of these is' : `${gone} of these are`} no longer there.` : why;
}

/** The values behind each of GameBanana's parts that is not in `plain`. */
const BEHIND: Record<string, (keyof PostValues)[]> = {
  Name: ['title'], Category: ['category', 'way'], Article: ['body'], Description: ['subtitle'], Version: ['version'],
  CommentInstructions: ['asks'], DevNotes: ['notes'], InstallationInstructions: ['install'],
  ContentRatings: ['ratings'], Ported: ['port'], WhoIsTheCreator: ['who'], SubmissionAuthors: ['credits'], ContributingStudios: ['helpers'],
  Screenshots: ['pictures'], Files: ['files'], EmbeddedMedia: ['media'], AlternateFileSources: ['alt'], Tags: ['tags', 'library'],
  Requirements: ['needs', 'requirements'], AiUsage: ['ai'], OCMMSupport: ['oneclick'], License: ['license'], LicenseChecklist: ['license'],
};
function emptied(id: string, { license }: PostValues): Partial<PostValues> {
  // Without a license its text is not sent, so a text of one's own can stay.
  if (id === 'License' || id === 'LicenseChecklist') return { license: { ...license, id: '' } };
  const empty = emptyValues();
  return Object.fromEntries((BEHIND[id] ?? []).map((key) => [key, empty[key]]));
}
/** What was filled in for the part that this id of GameBanana belongs to, as one text, to see whether it changed. */
export function answerOf(id: string, values: PostValues): string {
  const ids = Object.values(PARTS).find((one) => one.ids.includes(id))?.ids ?? [id];
  return JSON.stringify(ids.map((one) => [values.plain[one], BEHIND[one]?.map((key) => values[key])]));
}
/** The values without what GameBanana has no place for any more in this part. The same object when there is nothing to take out, such as for what is filled in halfway. */
export function withoutGone(part: PartKey, values: PostValues, copy: FormCopy | null): PostValues {
  if (!copy) return values;
  let now = values;
  for (const id of PARTS[part].ids) {
    const why = refusal(copy, now, id);
    if (!why) continue;
    const several = why === CHOOSE_AGAIN && leftOf(part, now, copy);
    if (id in now.plain) now = { ...now, plain: Object.fromEntries(Object.entries(now.plain).filter(([one]) => one !== id)) };
    else if (several && several.gone > 0) now = { ...now, ...SEVERAL[part]!.keep(now, several.left) };
    else if (why === GONE) now = { ...now, ...emptied(id, now) };
  }
  return now;
}

/** Whether to show this part. Until the form is there, a list to choose from and what is locked are not. */
export function isThere(part: PartKey, values: PostValues, copy: FormCopy | null): boolean {
  if (part === 'locked') return copy !== null && lockedIn(copy).length > 0;
  const isList = LISTS.includes(part);
  if (!copy) return !isList;
  const own = copy.parts.filter((one) => PARTS[part].ids.includes(one.id) && !one.locked);
  // What was filled in stays in sight, whether it can be sent or not.
  if (stopped(part, values, copy)) return true;
  if (!isList) return own.length > 0;
  if (own.length && (values.plain[own[0]!.id] ?? NONE) !== NONE) return true;
  if (part === 'studio' && values.who === 'them') return false;
  return own.some((one) => one.fields[0]?.options.some(([value]) => value !== NONE));
}

/** As GameBanana's form says, and what is known of it until that is there. */
export function isRequired(part: PartKey, copy: FormCopy | null): boolean {
  const { ids, need } = PARTS[part];
  return copy ? copy.parts.some((one) => one.required && ids.includes(one.id)) : need !== undefined;
}
const hasAnswer = (part: PartKey, values: PostValues, copy: FormCopy | null) => PARTS[part].filled(values, copy) || (CHOICES.includes(part) && valueOf(PARTS[part].ids[0]!, values, copy) !== '');

/** What is missing in a part, in a few words, such as "a title". */
export const needOf = (part: PartKey, copy: FormCopy | null): string => (part === 'pics' && many(leastPictures(copy), 'picture')) || PARTS[part].need || PARTS[part].title;

/** What keeps it from being posted, in the order of the steps: what is required and empty, and what is `stopped`. */
export const missing = (values: PostValues, copy: FormCopy | null): PartKey[] =>
  ORDER.filter((part) => isThere(part, values, copy) && ((isRequired(part, copy) && !hasAnswer(part, values, copy)) || stopped(part, values, copy)));

/** What would make it better for the post of this account, in the order of the steps. Without what was left out, and what is missing anyway. */
export function wanted(values: PostValues, skipped: string[], copy: FormCopy | null, account: number): { part: PartKey; why: string }[] {
  const left = new Set<string>([...skipped, ...missing(values, copy)]);
  return ORDER.flatMap((part) => {
    const why = !left.has(part) && isThere(part, values, copy) && PARTS[part].advice?.(values, account);
    return why ? [{ part, why }] : [];
  });
}
