// What someone fills in for a post. It is plain data, so it can be kept as a draft.

/** Short, for an unfinished post and for everything in it. */
export const newId = (): string => crypto.randomUUID().slice(0, 8);

export interface Person {
  id: string;
  name: string;
  role: string;
  url: string;
  /** Their number when they are a member. */
  member: number;
  me: boolean;
}
export interface Heading {
  id: string;
  name: string;
  people: Person[];
  /** A list that was pasted and not added yet, which is ours. Not there when nobody is pasting. */
  pasted?: string;
}

export type NeedKind = 'mod' | 'file' | 'setting' | 'other';
export type NeedState = 'Installed' | 'Uninstalled' | 'Present' | 'Absent' | 'Enabled' | 'Disabled' | 'On' | 'Off' | 'True' | 'False';
export interface Need {
  id: string;
  kind: NeedKind;
  name: string;
  url: string;
  /** Whether the link came with a suggestion and was not changed since. Ours, and never sent. */
  given?: boolean;
  level: '' | 'Required' | 'Recommended';
  state: '' | NeedState;
}

/** One of the categories on the way to the chosen one. */
export interface Place { id: number; name: string; /** How many categories it has inside. */ inside: number }

/** With the name of the user's own file. The note says what was done to it, such as converting it. */
export interface Picture { id: string; name: string; caption: string; note?: string }
export interface PostFile { id: string; name: string; size: number; about: string; version: string }

export type Right = 'yes' | 'no' | 'ask' | 'only_if_same';
export type Area = 'art' | 'code' | 'audio' | 'concept' | 'profile';
export type AiLevel = 'na' | 'no' | 'mi' | 'mo' | 'ma';

/** The values that are a long text. */
export const LONG_TEXTS = ['body', 'notes', 'install', 'asks'] as const;
export type LongText = (typeof LONG_TEXTS)[number];

export interface PostValues {
  title: string;
  category: number;
  /** The categories it is in, from the top, and then itself. Ours, because the form only knows the number. */
  way: Place[];
  subtitle: string;
  version: string;
  /** HTML, as are the three below it. */
  body: string;
  asks: string;
  notes: string;
  install: string;
  ratings: string[];
  /** "None of these", which is ours. */
  unrated: boolean;
  port: '' | 'yes' | 'no';
  who: '' | 'me' | 'us' | 'them';
  /** Whether others made something in it, which is ours. */
  others: '' | 'yes' | 'no';
  credits: Heading[];
  /** The numbers of studios that helped. */
  helpers: string[];
  license: {
    id: string;
    /** Who it is from, as the text says it. */
    name: string;
    /** HTML, only for a text of one's own. */
    own: string;
    /** The seven answers of the checklist. */
    rights: (Right | '')[];
    /** Those with a text of one's own, kept while another license is chosen. Ours, and never sent. */
    ownRights?: (Right | '')[];
  };
  pictures: Picture[];
  files: PostFile[];
  media: string[];
  alt: { url: string; name: string }[];
  tags: string[];
  /** Those of the tags that came from the library of a category, which is ours. */
  library: string[];
  /** A tag someone is still typing. Ours, and never sent. */
  typedTag: string;
  needs: '' | 'yes' | 'no';
  requirements: Need[];
  ai: Partial<Record<Area, AiLevel>>;
  oneclick: { mode: '' | 'enable_all' | 'disable_all' | 'enable_specific'; managers: string[] };
  /** Settings, lists to choose one from and simple parts we do not know, by the id of their part. What is not in it stays as GameBanana has it. */
  plain: Record<string, string>;
}

export const emptyValues = (): PostValues => ({
  title: '', category: 0, way: [], subtitle: '', version: '',
  body: '', asks: '', notes: '', install: '',
  ratings: [], unrated: false,
  port: '', who: '', others: '', credits: [], helpers: [],
  license: { id: '', name: '', own: '', rights: ['', '', '', '', '', '', ''] },
  pictures: [], files: [], media: [], alt: [], tags: [], library: [], typedTag: '',
  needs: '', requirements: [],
  ai: {},
  oneclick: { mode: '', managers: [] },
  plain: {},
});
