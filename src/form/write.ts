import { plainText } from '../nav/html';
import { addressOf } from './address';
import type { FormCopy, FormField, FormPart } from './copy';
import { hasName, licenseOf } from './licenses';
import type { Need, NeedState, Person, PostValues } from './values';

// Puts what someone filled in in the copy of GameBanana's form. A part without a value stays exactly as the form has it.

export interface Uploaded {
  /** What GameBanana gave for each picture, by our id. */
  pictures: Map<string, { ticket: string }>;
  files: Map<string, { row: string; receipt: string }>;
}

/** Something filled in cannot be sent. Has a reason for people by the id of each part of GameBanana it is about. */
export class NoPlace extends Error {
  constructor(readonly parts: Record<string, string>) {
    super(Object.values(parts).join(' '));
  }
}
export const GONE = 'GameBanana has no place for this on its form right now.';
export const CHOOSE_AGAIN = 'Choose again, because this one is no longer there.';

type Entries = [string, string][];
/** What to send, a reason why that is not possible, or nothing to leave the part as it is. */
type Result = Entries | string | null;
type Given<T> = Pick<Map<string, T>, 'get'>;
interface Input { values: PostValues; texts: { license: string }; done: { pictures: Given<{ ticket: string }>; files: Given<{ row: string; receipt: string }> } }
/** A part with a place of its own in our values. Its fields go by what comes after the name of the part. */
interface Known {
  /** The fields that have to be there. */
  fields: string[];
  write(part: FormPart, input: Input): Result;
}

const NOT_CHOSEN = '< select >';
/** GameBanana's two lists for a requirement, in its order. */
export const LEVELS: Need['level'][] = ['Required', 'Recommended'];
export const STATES: NeedState[] = ['Installed', 'Uninstalled', 'Present', 'Absent', 'Enabled', 'Disabled', 'On', 'Off', 'True', 'False'];
const PERSON = ['[author_userids][]', '[author_names][]', '[author_offsite_urls][]', '[author_roles][]'];
const NEED = ['[_aDescriptions][]', '[_aUrls][]', '[_aActions][]', '[_aActionRecommendations][]'];
const RIGHTS = [1, 2, 3, 4, 5, 6, 7].map((i) => `[_aOptions][${i}]`);
const AREAS = ['art', 'code', 'audio', 'concept', 'profile'] as const;

/** The part with other values in some of its fields. */
function withValues(part: FormPart, values: Record<string, string | undefined>): Entries {
  const names = new Set(part.fields.map((one) => one.name));
  return [...names].flatMap((name): Entries => {
    const value = values[name.slice(part.name.length)];
    return value === undefined ? part.sends.filter(([sent]) => sent === name) : [[name, value]];
  });
}

/** One row of a list, with its fields in the order of the form. */
function row(part: FormPart, values: Record<string, string>): Entries {
  const place = ([name]: [string, string]) => part.fields.findIndex((one) => one.name === name);
  return Object.entries(values).map(([ending, value]): [string, string] => [part.name + ending, value]).sort((a, b) => place(a) - place(b));
}
const rows = (part: FormPart, list: Record<string, string>[]) => (list.length ? list.flatMap((one) => row(part, one)) : null);

const isChoice = (field: FormField) => field.options.length > 0 || !['text', 'hidden'].includes(field.kind);

/** What was ticked, in the order of the form. A field to type in keeps our order. */
function inOrder(part: FormPart, ending: string, values: string[]): string[] {
  const field = part.fields.find((one) => one.name === part.name + ending);
  if (!field || !isChoice(field)) return values;
  const place = (value: string) => field.options.findIndex(([one]) => one === value);
  return [...new Set(values)].sort((a, b) => place(a) - place(b));
}

const filledIn = (list: string[]) => list.map((one) => one.trim()).filter(Boolean);

const html = (of: (values: PostValues) => string): Known => ({ fields: [''], write: (part, { values }) => (of(values) ? withValues(part, { '': of(values) }) : null) });
const line = (of: (values: PostValues) => string) => html((values) => of(values).trim());
const list = (of: (values: PostValues) => string[]): Known => ({ fields: ['[]'], write: (part, { values }) => rows(part, inOrder(part, '[]', filledIn(of(values))).map((one) => ({ '[]': one }))) });

/** With `https://` in front when that is missing. What is no address goes as it is. */
const linkOf = (url: string): string => addressOf(url) || url.trim();

/** Whether anything is filled in in a row of the credits. */
export const hasPerson = ({ name, role, url, member }: Person): boolean => member > 0 || [name, role, url].some((one) => one.trim());
/** The headings with someone in them, and their people. */
export const creditsIn = ({ credits }: PostValues) =>
  credits
    .map(({ name, people }) => ({ name: name.trim(), people: people.filter(hasPerson).map((one) => ({ ...one, name: one.name.trim(), role: one.role.trim(), url: one.url.trim() })) }))
    .filter((one) => one.people.length);
/** Why credits that are filled in halfway cannot be sent, or empty. */
export function halfCredits(values: PostValues): string {
  const groups = creditsIn(values);
  const nameless = groups.flatMap(({ people }) => people).filter(({ name }) => !name);
  return [
    ...(groups.every((one) => one.name) ? [] : ['Give every heading a name.']),
    ...(nameless.every(({ me }) => me) ? [] : ['Give everyone in the credits a name.']),
    ...(nameless.some(({ me }) => me) ? ['Your own name was not loaded yet. Open Credits and try again.'] : []),
    ...(values.credits.some(({ pasted }) => pasted?.trim()) ? ['Add the list you pasted, or close it.'] : []),
  ].join(' ');
}

function writeCredits(part: FormPart, { values }: Input): Result {
  return halfCredits(values) || rows(part, creditsIn(values).flatMap(({ name, people }, i) => [
    { [`[${i + 1}][group_name]`]: name },
    ...people.map((one) => {
      const fields = [one.member ? String(one.member) : '', one.name, one.member ? '' : linkOf(one.url), one.role];
      return Object.fromEntries(PERSON.map((ending, at) => [`[${i + 1}]${ending}`, fields[at]!]));
    }),
  ]));
}

/** The choices of a new row are filled in by themselves, so only what was typed counts. */
export const needsIn = ({ requirements }: PostValues) => requirements.map((one) => ({ ...one, name: one.name.trim(), url: one.url.trim() })).filter((one) => one.name || one.url);
/** The same for the requirements. */
export const halfNeeds = (values: PostValues): string => (values.needs !== 'no' && needsIn(values).some((one) => !one.name) ? 'Give every requirement a name.' : '');

function writeNeeds(part: FormPart, { values }: Input): Result {
  if (values.needs === 'no') return null;
  /** GameBanana counts its choices from 1. */
  const choice = (choices: string[], chosen: string) => (chosen ? String(choices.indexOf(chosen) + 1) : NOT_CHOSEN);
  return halfNeeds(values) || rows(part, needsIn(values).map((one) => {
    const fields = [one.name, linkOf(one.url), choice(LEVELS, one.level), choice(STATES, one.kind === 'other' ? '' : one.state)];
    return Object.fromEntries(NEED.map((ending, at) => [ending, fields[at]!]));
  }));
}

/** What is something to see without any text. */
export const MEDIA = 'img, iframe, video, audio, embed, object';
const hasText = (html: string) => plainText(html) !== '' || new DOMParser().parseFromString(html, 'text/html').querySelector(MEDIA) !== null;
/** The last text of one's own, because this is asked at every key that is typed. */
let lastOwn = { html: '', isFilled: false };
function hasOwn({ license: { own } }: PostValues): boolean {
  if (own !== lastOwn.html) lastOwn = { html: own, isFilled: hasText(own) };
  return lastOwn.isFilled;
}
/** The same for the license. */
export function halfLicense(values: PostValues): string {
  const { id, name } = values.license;
  if (id === 'own' && !hasOwn(values)) return 'Write or paste the text of your license.';
  return hasName(id) && !name.trim() ? 'Fill in the name in the license.' : '';
}

/** The text of the license, or nothing when there is none. */
function textOf({ values, texts }: Input): string {
  const { license } = values;
  if (!license.id) return '';
  if (license.id === 'own') return hasOwn(values) ? license.own : '';
  // GameBanana would fill in another license.
  if (!texts.license) throw new Error(`The text of the license ${license.id} is missing.`);
  return texts.license;
}

function writeLicense(part: FormPart, input: Input): Result {
  const text = textOf(input);
  return halfLicense(input.values) || (text ? withValues(part, { '': text }) : null);
}

function writeChecklist(part: FormPart, input: Input): Result {
  if (!textOf(input)) return null;
  const { id, rights } = input.values.license;
  const answers = licenseOf(id)?.rights ?? [];
  const ticked = part.fields.find((one) => one.name === `${part.name}[_bIsEnabled]`)?.options[0]?.[0];
  if (ticked === undefined) return GONE;
  return withValues(part, { '[_bIsEnabled]': ticked, ...Object.fromEntries(RIGHTS.map((ending, i) => [ending, rights[i] || answers[i]])) });
}

/** What GameBanana gave for an upload. Leaving one out would post something else than what is on screen. */
function given<T>(uploads: Given<T>, { id, name }: { id: string; name: string }): T {
  const found = uploads.get(id);
  if (!found) throw new Error(`${name} was not uploaded.`);
  return found;
}
const fieldsOf = (values: Record<string, string>) => Object.entries(values).map(([name, value]) => ({ name, value }));

function writeOneClick(part: FormPart, { values: { oneclick: { mode, managers } } }: Input): Result {
  if (!mode) return null;
  const chosen = withValues(part, { '[mode]': mode });
  if (mode !== 'enable_specific') return chosen;
  // The list is only there when the game has managers.
  const name = `${part.name}[managers][]`;
  if (!part.fields.some((one) => one.name === name)) return GONE;
  return [...chosen.filter(([sent]) => sent !== name), ...inOrder(part, '[managers][]', managers).map((one): [string, string] => [name, one])];
}

const KNOWN: Record<string, Known> = {
  Name: line((values) => values.title),
  Category: { fields: ['', '_chld'], write: (part, { values }) => (values.category ? withValues(part, { _chld: String(values.category) }) : null) },
  Article: html((values) => values.body),
  Description: line((values) => values.subtitle),
  CommentInstructions: html((values) => values.asks),
  ContentRatings: list((values) => values.ratings),
  Ported: line(({ port }) => port && String(port === 'yes')),
  WhoIsTheCreator: line(({ who }) => who && String(who !== 'them')),
  SubmissionAuthors: { fields: ['[1][group_name]', ...PERSON.map((ending) => `[1]${ending}`)], write: writeCredits },
  ContributingStudios: list((values) => values.helpers),
  License: { fields: [''], write: writeLicense },
  LicenseChecklist: { fields: ['[_bIsEnabled]', ...RIGHTS], write: writeChecklist },
  Screenshots: {
    fields: [''],
    write: (part, { values: { pictures }, done }) => (pictures.length
      ? withValues(part, { '': JSON.stringify(pictures.flatMap((one) => fieldsOf({ _sCaption: one.caption.trim(), _sTicketId: given(done.pictures, one).ticket }))) })
      : null),
  },
  Files: {
    fields: [''],
    write: (part, { values: { files }, done }) => (files.length
      ? withValues(part, { '': JSON.stringify(files.map((one) => {
          const { row, receipt } = given(done.files, one);
          return fieldsOf({ _sDescription: one.about.trim(), _sVersion: one.version.trim(), _idFileRow: row, _sUploadReceiptId: receipt });
        })) })
      : null),
  },
  EmbeddedMedia: list((values) => values.media.map(linkOf)),
  AlternateFileSources: {
    fields: ['[_aUrls][]', '[_aDescriptions][]'],
    write: (part, { values }) => rows(part, values.alt.map((one) => ({ '[_aUrls][]': linkOf(one.url), '[_aDescriptions][]': one.name.trim() })).filter((one) => Object.values(one).some(Boolean))),
  },
  // Its field is only there once there is a tag.
  Tags: { ...list((values) => values.tags), fields: [] },
  InstallationInstructions: html((values) => values.install),
  Requirements: { fields: NEED, write: writeNeeds },
  AiUsage: { fields: AREAS.map((area) => `[${area}]`), write: (part, { values: { ai } }) => (AREAS.some((area) => ai[area]) ? withValues(part, Object.fromEntries(AREAS.map((area) => [`[${area}]`, ai[area]]))) : null) },
  Version: line((values) => values.version),
  DevNotes: html((values) => values.notes),
  OCMMSupport: { fields: ['[mode]'], write: writeOneClick },
};

const SETTINGS = ['Studio', 'Contest', 'Jam', 'Wip', 'Project', 'Status', 'DonateToggle', 'DonateRipeToggle', 'TableOfContentsToggle', 'IssuesToggle', 'CommentsMode', 'PaidContent'];

/** One list, one choice or one line of text. A text without a limit can be a long one, which has more to it than a line. */
function isSimple({ fields }: FormPart): boolean {
  const [field, ...more] = fields;
  if (!field || more.length) return false;
  return field.kind === 'text' ? field.max > 0 : field.options.length > 0 && ['select', 'radio', 'hidden'].includes(field.kind);
}
const isKnown = (part: FormPart) => part.id in KNOWN || (SETTINGS.includes(part.id) && isSimple(part));

function writePlain(part: FormPart, value: string): Result {
  if (!isSimple(part)) return value.trim() ? GONE : null;
  const { name, kind } = part.fields[0]!;
  return [[name, kind === 'text' ? value.trim() : value]];
}

const partOf = (copy: FormCopy, id: string) => copy.parts.find((one) => one.id === id);
/** Stands in for a part that is not there, to find out whether something was filled in for it. */
const missing = (id: string): FormPart => ({ id, title: '', about: '', required: false, locked: false, name: '', fields: [], sends: [] });

const hasFields = (part: FormPart, endings: string[]) => part.name !== '' && !part.locked && endings.every((ending) => part.fields.some((one) => one.name === part.name + ending));
/** Whether GameBanana's own page could send this too. */
const canBeSent = (part: FormPart) => ([name, value]: [string, string]) => {
  const field = part.fields.find((one) => one.name === name);
  return !field || !isChoice(field) || field.options.some(([one]) => one === value) || part.sends.some((one) => one[0] === name && one[1] === value);
};

/** What to send for one part, by GameBanana's id. */
function fill(copy: FormCopy, input: Input, id: string): Result {
  const part = partOf(copy, id) ?? missing(id);
  const known = KNOWN[id];
  const result = known ? known.write(part, input) : writePlain(part, input.values.plain[id]!);
  if (result === null || typeof result === 'string') return result;
  if (!hasFields(part, known?.fields ?? [])) return GONE;
  return result.every(canBeSent(part)) ? result : CHOOSE_AGAIN;
}

const ANY_UPLOAD = { pictures: { get: () => ({ ticket: '' }) }, files: { get: () => ({ row: '', receipt: '' }) } };
/** Why `write` would refuse this part, by GameBanana's id, or empty. Does not look at uploads. */
export function refusal(copy: FormCopy, values: PostValues, id: string): string {
  if (!(id in KNOWN) && !(id in values.plain)) return '';
  const result = fill(copy, { values, texts: { license: 'Any text' }, done: ANY_UPLOAD }, id);
  return typeof result === 'string' ? result : '';
}

/** Everything to send, in the order of the form. Throws `NoPlace` when something that was filled in cannot be in it. */
export function write(copy: FormCopy, values: PostValues, texts: { license: string }, done: Uploaded): [string, string][] {
  const input = { values, texts, done };
  const changed = new Map<string, Entries>();
  const reasons: Record<string, string> = {};
  for (const id of new Set([...Object.keys(KNOWN), ...Object.keys(values.plain)])) {
    const result = fill(copy, input, id);
    if (typeof result === 'string') reasons[id] = result;
    else if (result) changed.set(id, result);
  }
  if (Object.keys(reasons).length) throw new NoPlace(reasons);
  return copy.sends.flatMap(({ part, entries }) => changed.get(part ?? '') ?? entries);
}

/** Parts that the page must have and know, or that are required and unknown to us. Not empty means GameBanana's own form. */
export function strange(copy: FormCopy): string[] {
  const limits: Record<string, unknown> = { Screenshots: copy.pictures, Files: copy.files };
  return [
    ...Object.entries(KNOWN).filter(([id, { fields }]) => limits[id] === null || !hasFields(partOf(copy, id) ?? missing(id), fields)).map(([id]) => id),
    ...copy.parts.filter((one) => one.required && !isKnown(one)).map((one) => one.id),
  ];
}

/** Optional parts we do not know: those we can show, and those we can only name. */
export function unknown(copy: FormCopy): { simple: FormPart[]; other: FormPart[] } {
  const parts = copy.parts.filter((one) => !one.required && !one.locked && one.name && !isKnown(one));
  return { simple: parts.filter(isSimple), other: parts.filter((one) => !isSimple(one)) };
}
