import { plainText } from '../nav/html';
import type { FormCopy, FormPart } from './copy';
import { licenseOf } from './licenses';
import type { NeedState, Person, PostValues } from './values';

// Puts what someone filled in in the copy of GameBanana's form. A part without a value stays exactly as the form has it.

export interface Uploaded {
  /** What GameBanana gave for each picture, by our id. */
  pictures: Map<string, { ticket: string }>;
  files: Map<string, { row: string; receipt: string }>;
}

type Entries = [string, string][];
interface Input { values: PostValues; texts: { license: string }; done: Uploaded }
/** A part with a place of its own in our values. Its fields go by what comes after the name of the part. */
interface Known {
  /** The fields that have to be there. */
  fields: string[];
  /** Nothing leaves the part as it is. */
  write(part: FormPart, input: Input): Entries | null;
}

const NOT_CHOSEN = '< select >';
const LEVELS = ['Required', 'Recommended'];
const STATES: NeedState[] = ['Installed', 'Uninstalled', 'Present', 'Absent', 'Enabled', 'Disabled', 'On', 'Off', 'True', 'False'];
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

const filledIn = (list: string[]) => list.map((one) => one.trim()).filter(Boolean);

const html = (of: (values: PostValues) => string): Known => ({ fields: [''], write: (part, { values }) => (of(values) ? withValues(part, { '': of(values) }) : null) });
const line = (of: (values: PostValues) => string) => html((values) => of(values).trim());
const list = (of: (values: PostValues) => string[]): Known => ({ fields: ['[]'], write: (part, { values }) => rows(part, filledIn(of(values)).map((one) => ({ '[]': one }))) });

function writeCredits(part: FormPart, { values }: Input): Entries | null {
  const named = (people: Person[]) => people.filter((one) => one.name.trim());
  const groups = values.credits.filter((one) => named(one.people).length);
  return rows(part, groups.flatMap(({ name, people }, i) => [
    { [`[${i + 1}][group_name]`]: name.trim() },
    ...named(people).map((one) => {
      const fields = [one.member ? String(one.member) : '', one.name.trim(), one.member ? '' : one.url.trim(), one.role.trim()];
      return Object.fromEntries(PERSON.map((ending, at) => [`[${i + 1}]${ending}`, fields[at]!]));
    }),
  ]));
}

function writeNeeds(part: FormPart, { values }: Input): Entries | null {
  if (values.needs === 'no') return null;
  /** GameBanana counts its choices from 1. */
  const choice = (choices: string[], chosen: string) => (chosen ? String(choices.indexOf(chosen) + 1) : NOT_CHOSEN);
  return rows(part, values.requirements.filter((one) => one.name.trim()).map((one) => {
    const fields = [one.name.trim(), one.url.trim(), choice(LEVELS, one.level), choice(STATES, one.kind === 'other' ? '' : one.state)];
    return Object.fromEntries(NEED.map((ending, at) => [ending, fields[at]!]));
  }));
}

/** The text of the license, or nothing when none was chosen. */
function textOf({ values: { license }, texts }: Input): string {
  if (!license.id) return '';
  if (license.id === 'own') return plainText(license.own) && license.own;
  // GameBanana would fill in another license.
  if (!texts.license) throw new Error(`The text of the license ${license.id} is missing.`);
  return texts.license;
}

function writeChecklist(part: FormPart, input: Input): Entries | null {
  if (!textOf(input)) return null;
  const { id, rights } = input.values.license;
  const answers = licenseOf(id)?.rights ?? [];
  const box = part.fields.find((one) => one.name === `${part.name}[_bIsEnabled]`);
  return withValues(part, {
    '[_bIsEnabled]': box?.options[0]?.[0],
    ...Object.fromEntries(RIGHTS.map((ending, i) => [ending, rights[i] || answers[i]])),
  });
}

/** What GameBanana gave for an upload. Leaving one out would post something else than what is on screen. */
function given<T>(uploads: Map<string, T>, { id, name }: { id: string; name: string }): T {
  const found = uploads.get(id);
  if (!found) throw new Error(`${name} was not uploaded.`);
  return found;
}
const fieldsOf = (values: Record<string, string>) => Object.entries(values).map(([name, value]) => ({ name, value }));

/** The list of programs, which is only there when the game has any. */
const managersIn = (part: FormPart) => part.fields.find((one) => one.kind === 'check' || one.kind === 'many');

function writeOneClick(part: FormPart, { values: { oneclick: { mode, managers } } }: Input): Entries | null {
  if (!mode) return null;
  const chosen = withValues(part, { '[mode]': mode });
  if (mode !== 'enable_specific') return chosen;
  const field = managersIn(part);
  return field ? [...chosen.filter(([name]) => name !== field.name), ...managers.map((one): [string, string] => [field.name, one])] : null;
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
  License: { fields: [''], write: (part, input) => (textOf(input) ? withValues(part, { '': textOf(input) }) : null) },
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
  EmbeddedMedia: list((values) => values.media),
  AlternateFileSources: {
    fields: ['[_aUrls][]', '[_aDescriptions][]'],
    write: (part, { values }) => rows(part, values.alt.map((one) => ({ '[_aUrls][]': one.url.trim(), '[_aDescriptions][]': one.name.trim() })).filter((one) => Object.values(one).some(Boolean))),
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

function writePlain(part: FormPart, value: string | undefined): Entries | null {
  if (value === undefined || !isSimple(part)) return null;
  return withValues(part, { '': part.fields[0]!.kind === 'text' ? value.trim() : value });
}

/** Everything to send, in the order of the form. Throws when something would be left out without anyone knowing. */
export function write(copy: FormCopy, values: PostValues, texts: { license: string }, done: Uploaded): [string, string][] {
  const input = { values, texts, done };
  return copy.sends.flatMap(({ part: id, entries }) => {
    const part = copy.parts.find((one) => one.id === id);
    if (!part) return entries;
    const known = KNOWN[part.id];
    return (known ? known.write(part, input) : writePlain(part, values.plain[part.id])) ?? entries;
  });
}

/** Parts that the page must have and know, or that are required and unknown to us. Not empty means GameBanana's own form. */
export function strange(copy: FormCopy): string[] {
  const limits: Record<string, unknown> = { Screenshots: copy.pictures, Files: copy.files };
  const isGood = (id: string) => {
    const part = copy.parts.find((one) => one.id === id);
    return part?.name && limits[id] !== null && KNOWN[id]!.fields.every((ending) => part.fields.some((one) => one.name === part.name + ending));
  };
  return [
    ...Object.keys(KNOWN).filter((id) => !isGood(id)),
    ...copy.parts.filter((one) => one.required && !isKnown(one)).map((one) => one.id),
  ];
}

/** Optional parts we do not know: those we can show, and those we can only name. */
export function unknown(copy: FormCopy): { simple: FormPart[]; other: FormPart[] } {
  const parts = copy.parts.filter((one) => !one.required && !one.locked && one.name && !isKnown(one));
  return { simple: parts.filter(isSimple), other: parts.filter((one) => !isSimple(one)) };
}
