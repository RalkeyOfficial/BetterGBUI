// A mod that was filled in, and everything GameBanana has to get for it. Written out by hand, so nothing of ours checks itself.
import type { PostValues } from '../../src/form/values.ts';
import type { Uploaded } from '../../src/form/write.ts';
import { nameOf } from './forms.ts';

type Entries = [string, string][];
const SELECT = '< select >';
const rows = (id: string, list: Entries): Entries => list.map(([ending, value]) => [nameOf(id) + ending, value]);

/** What a browser sends for the form as it opens. The token at the end differs each time. */
const AS_IT_OPENS: [id: string, entries: Entries][] = [
  ['', [['_%made-up', 'made-up-secret']]],
  ['Name', [['', '']]],
  ['Category', [['', '19567'], ['_chld', '0']]],
  ['Article', [['', '']]],
  ['Description', [['', '']]],
  ['CommentInstructions', [['', '']]],
  ['ContentRatings', []],
  ['Ported', [['', '']]],
  ['WhoIsTheCreator', [['', '']]],
  ['SubmissionAuthors', ['Key Authors', 'Original Authors', 'Contributors', 'Special Thanks'].flatMap((name, i): Entries => [
    [`[${i + 1}][group_name]`, name], [`[${i + 1}][author_userids][]`, ''], [`[${i + 1}][author_names][]`, ''], [`[${i + 1}][author_offsite_urls][]`, ''], [`[${i + 1}][author_roles][]`, ''],
  ])],
  ['Studio', [['', '0']]],
  ['ContributingStudios', []],
  ['License', [['', '']]],
  ['LicenseChecklist', [['[_aOptions][1]', 'ask'], ['[_aOptions][2]', 'ask'], ['[_aOptions][3]', 'ask'], ['[_aOptions][4]', 'ask'], ['[_aOptions][5]', 'ask'], ['[_aOptions][6]', 'no'], ['[_aOptions][7]', 'ask']]],
  ['Screenshots', [['', '[]']]],
  ['Files', [['', '[]']]],
  ['EmbeddedMedia', [['[]', '']]],
  ['AlternateFileSources', [['[_aUrls][]', ''], ['[_aDescriptions][]', '']]],
  ['Tags', []],
  ['InstallationInstructions', [['', '']]],
  ['Requirements', [['[_aDescriptions][]', ''], ['[_aUrls][]', ''], ['[_aActions][]', SELECT], ['[_aActionRecommendations][]', SELECT]]],
  ['AiUsage', []],
  ['Contest', [['', '0']]],
  ['Version', [['', '']]],
  ['Jam', [['', '0']]],
  ['DevNotes', [['', '']]],
  ['Wip', [['', '0']]],
  ['Project', [['', '0']]],
  ['Status', [['', '0']]],
  ['DonateToggle', [['', 'false']]],
  ['DonateRipeToggle', [['', 'true']]],
  ['TableOfContentsToggle', [['', 'false']]],
  ['IssuesToggle', [['', 'true']]],
  ['CommentsMode', [['', 'open']]],
  ['PaidContent', [['', 'free']]],
  ['OCMMSupport', []],
];
/** Everything but the token, when these parts were filled in. */
export const sentWith = (parts: Record<string, Entries>): Entries => AS_IT_OPENS.flatMap(([id, entries]) => (id ? rows(id, parts[id] ?? entries) : entries));
const json = (...fields: Entries) => fields.map(([name, value]) => ({ name, value }));

export const UPLOADS = {
  pictures: [['a', { ticket: 'ticket-a' }], ['b', { ticket: 'ticket-b' }]] as [string, { ticket: string }][],
  files: [['f', { row: '71', receipt: 'receipt-f' }]] as [string, { row: string; receipt: string }][],
};
export const uploaded = (): Uploaded => ({ pictures: new Map(UPLOADS.pictures), files: new Map(UPLOADS.files) });

/** Only what GameBanana needs. */
export const LEAST: PostValues = {
  title: 'Green Hill & <Friends> 試作', category: 20, way: [], subtitle: '', version: '',
  body: '<p>One</p>\n<p>Two + "three" = 5%</p>', asks: '', notes: '', install: '',
  ratings: [], unrated: true,
  port: 'no', who: 'me', others: 'no',
  credits: [{ id: 'h', name: 'Key Authors', people: [{ id: 'p', name: 'Sam', role: '', url: '', member: 1000001, me: true }] }],
  helpers: [],
  license: { id: '', name: '', own: '', rights: ['', '', '', '', '', '', ''] },
  pictures: [{ id: 'b', name: 'b.png', caption: '' }, { id: 'a', name: 'a.png', caption: 'The "first" one' }],
  files: [{ id: 'f', name: 'f.zip', size: 5, about: 'Main', version: '1.0' }],
  media: [], alt: [], tags: [], library: [], typedTag: '',
  needs: 'no', requirements: [],
  ai: { art: 'no', code: 'mi', audio: 'na', concept: 'mo', profile: 'ma' },
  oneclick: { mode: '', managers: [] },
  plain: {},
};
const LEAST_PARTS: Record<string, Entries> = {
  Name: [['', 'Green Hill & <Friends> 試作']],
  Category: [['', '19567'], ['_chld', '20']],
  Article: [['', '<p>One</p>\r\n<p>Two + "three" = 5%</p>']],
  Ported: [['', 'false']],
  WhoIsTheCreator: [['', 'true']],
  SubmissionAuthors: [['[1][group_name]', 'Key Authors'], ['[1][author_userids][]', '1000001'], ['[1][author_names][]', 'Sam'], ['[1][author_offsite_urls][]', ''], ['[1][author_roles][]', '']],
  Screenshots: [['', JSON.stringify(json(['_sCaption', ''], ['_sTicketId', 'ticket-b'], ['_sCaption', 'The "first" one'], ['_sTicketId', 'ticket-a']))]],
  Files: [['', JSON.stringify([json(['_sDescription', 'Main'], ['_sVersion', '1.0'], ['_idFileRow', '71'], ['_sUploadReceiptId', 'receipt-f'])])]],
  AiUsage: [['[art]', 'no'], ['[code]', 'mi'], ['[audio]', 'na'], ['[concept]', 'mo'], ['[profile]', 'ma']],
};
export const LEAST_SENT = sentWith(LEAST_PARTS);

/** With something in every part, and a license of one's own of which no question was answered. */
export const FULL_FORM: PostValues = {
  ...LEAST,
  subtitle: 'Run through the hill', version: '1.0', asks: '<p>Ask</p>', notes: '<p>Notes</p>', install: '<p>Unzip</p>\r\n<p>Play</p>',
  ratings: ['ps', 'cp'], unrated: false, others: 'yes',
  credits: [
    { id: 'h', name: 'Key Authors', people: [{ id: 'p', name: 'Sam', role: 'Models', url: '', member: 1000001, me: true }] },
    { id: 'i', name: 'Helpers', people: [{ id: 'q', name: 'Ann', role: '', url: 'https://ann.example/a?b=1&c=2', member: 0, me: false }] },
  ],
  helpers: ['12'],
  license: { id: 'own', name: '', own: '<p>Be nice</p>', rights: ['', '', '', '', '', '', ''] },
  media: ['https://www.youtube.com/watch?v=abcdefghijk'],
  alt: [{ url: 'https://a.example/mod.zip', name: 'Mirror' }],
  tags: ['Made with: Blender', 'cute'],
  needs: 'yes',
  requirements: [{ id: 'n', kind: 'mod', name: 'Loader', url: 'https://a.example/loader', level: 'Required', state: 'Installed' }, { id: 'o', kind: 'other', name: '16 GB', url: '', level: '', state: '' }],
  oneclick: { mode: 'disable_all', managers: [] },
  plain: { Jam: '22', Status: '2', CommentsMode: 'buddies' },
};
export const FULL_SENT = sentWith({
  ...LEAST_PARTS,
  Description: [['', 'Run through the hill']],
  CommentInstructions: [['', '<p>Ask</p>']],
  ContentRatings: [['[]', 'cp'], ['[]', 'ps']],
  SubmissionAuthors: [
    ['[1][group_name]', 'Key Authors'], ['[1][author_userids][]', '1000001'], ['[1][author_names][]', 'Sam'], ['[1][author_offsite_urls][]', ''], ['[1][author_roles][]', 'Models'],
    ['[2][group_name]', 'Helpers'], ['[2][author_userids][]', ''], ['[2][author_names][]', 'Ann'], ['[2][author_offsite_urls][]', 'https://ann.example/a?b=1&c=2'], ['[2][author_roles][]', ''],
  ],
  ContributingStudios: [['[]', '12']],
  License: [['', '<p>Be nice</p>']],
  LicenseChecklist: [['[_bIsEnabled]', 'true'], ...AS_IT_OPENS.find(([id]) => id === 'LicenseChecklist')![1]],
  EmbeddedMedia: [['[]', 'https://www.youtube.com/watch?v=abcdefghijk']],
  AlternateFileSources: [['[_aUrls][]', 'https://a.example/mod.zip'], ['[_aDescriptions][]', 'Mirror']],
  Tags: [['[]', 'Made with: Blender'], ['[]', 'cute']],
  InstallationInstructions: [['', '<p>Unzip</p>\r\n<p>Play</p>']],
  Requirements: [
    ['[_aDescriptions][]', 'Loader'], ['[_aUrls][]', 'https://a.example/loader'], ['[_aActions][]', '1'], ['[_aActionRecommendations][]', '1'],
    ['[_aDescriptions][]', '16 GB'], ['[_aUrls][]', ''], ['[_aActions][]', SELECT], ['[_aActionRecommendations][]', SELECT],
  ],
  Version: [['', '1.0']],
  Jam: [['', '22']],
  DevNotes: [['', '<p>Notes</p>']],
  Status: [['', '2']],
  CommentsMode: [['', 'buddies']],
  OCMMSupport: [['[mode]', 'disable_all']],
});
