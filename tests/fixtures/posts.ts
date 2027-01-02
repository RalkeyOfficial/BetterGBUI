// Made-up posts, in the shape of GameBanana's `ProfilePage`.
import { nameOf } from './forms.ts';
import { record } from './lists.ts';

const SITE = 'http://localhost:17200';
const NOW = Math.floor(Date.now() / 1000);
const DAY = 86_400;
const picture = (name: string) => `${SITE}/pictures/${name}.png`;

export const ME = 1000001;
export const maker = (id: number, more: object = {}): any => ({
  _idRow: id,
  _sName: `Maker ${id}`,
  _sProfileUrl: `${SITE}/members/${id}`,
  _sAvatarUrl: picture(`avatar-${id}`),
  _sUserTitle: 'Bananite',
  _sHonoraryTitle: '',
  _sSigUrl: '',
  ...more,
});

export const file = (id: number, more: object = {}): any => ({
  _idRow: id,
  _sFile: `file_${id}.zip`,
  _nFilesize: 1_500_000 * id,
  _tsDateAdded: NOW - id * DAY,
  _nDownloadCount: 1000 + id,
  _sDownloadUrl: `${SITE}/dl/${id}`,
  _sMd5Checksum: `0123456789abcdef0123456789abcd${String(id).padStart(2, '0')}`,
  _sAnalysisResult: 'ok',
  _sAnalysisResultVerbose: 'File passed preliminary analysis',
  _sAvResult: 'clean',
  _bHasContents: true,
  ...more,
});
export const installer = (name: string, id: number, more: object = {}): any => ({
  _sModManagerAlias: name,
  _sInstallerName: `${name} Mod Manager`,
  _sIconUrl: picture(`manager-${name}`),
  _sDownloadUrl: `${name.toLowerCase()}:${SITE}/mmdl/${id}`,
  ...more,
});
const shot = (n: number) => ({ _sBaseUrl: `${SITE}/pictures`, _sFile: `shot-${n}.jpg`, _sFile220: `shot-${n}-220.webp`, _sFile530: `shot-${n}-530.webp`, _sCaption: n === 1 ? 'The first level' : '' });

/** The least GameBanana gives of a post that can be opened. */
export const bare = (id: number, more: object = {}): any => ({ _idRow: id, _sName: `Bare ${id}`, _bIsPrivate: false, _tsDateAdded: NOW - DAY, ...more });

/** A mod with everything a mod can have. */
export const fullMod = (id: number, more: object = {}): any => ({
  _idRow: id,
  _sName: 'Green Hill &amp; Friends',
  _sProfileUrl: `${SITE}/mods/${id}`,
  _bIsPrivate: false,
  _bIsTrashed: false,
  _bIsWithheld: false,
  _bAccessorIsSubmitter: false,
  _sInitialVisibility: 'show',
  _sCommentsMode: 'open',
  _tsDateAdded: NOW - 40 * DAY,
  _tsDateUpdated: NOW - 5 * DAY,
  _tsDateModified: NOW - 2 * DAY,
  _sVersion: '1.2',
  _nDownloadCount: 12_345,
  _nViewCount: 67_890,
  _nPostCount: 23,
  _nLikeCount: 440,
  _nSubscriberCount: 34,
  _nThanksCount: 5,
  _nUpdatesCount: 7,
  _bHasUpdates: true,
  _nAllTodosCount: 3,
  _bHasTodos: true,
  _aFeaturings: { today: { _sTitle: "Today's Pick", _tsDate: NOW - 30 * DAY }, yesterday: { _sTitle: 'Best of Yesterday', _tsDate: NOW - 29 * DAY } },
  _aEmbeddedMedia: ['https://www.youtube.com/watch?v=abcdefghijk'],
  _aPreviewContent: { screenshots: [shot(1), shot(2), shot(3)] },
  _aFiles: [
    file(1, {
      _sVersion: '1.2',
      _sDescription: 'The main file',
      _aAnalysisWarnings: { contains_exe: ['a/setup.exe', 'a/tool.dll'] },
      _aModManagerIntegrations: [installer('Hedge', 1), installer('Tails', 1, { _bSupportsRemoteInstall: true })],
    }),
    file(2, { _aModManagerIntegrations: [installer('Hedge', 2)] }),
    file(3),
    file(4),
    file(5),
  ],
  _aArchivedFiles: [file(9)],
  _aAlternateFileSources: [{ url: 'https://github.com/someone/something', description: 'Mirror' }],
  _aRequirements: [['Hedge', `${SITE}/tools/1`, 'Installed'], ['Other thing', 'https://example.com/x']],
  _aGame: { _idRow: 1, _sName: 'Sonic Frontiers', _sProfileUrl: `${SITE}/games/1`, _sIconUrl: picture('icon-1') },
  _aSuperCategory: { _idRow: 10, _sName: 'Skins', _sProfileUrl: `${SITE}/mods/cats/10` },
  _aCategory: { _idRow: 20, _sName: 'Sonic', _sProfileUrl: `${SITE}/mods/cats/20` },
  _aSubmitter: maker(7, {
    _sHonoraryTitle: 'Speedster',
    _nSubscriberCount: 192,
    _aDonationMethods: [{ _sTitle: 'Ko-fi', _sValue: 'https://ko-fi.com/someone', _bIsUrl: true }, { _sTitle: 'Paypal', _sValue: 'maker', _bIsUrl: false }],
  }),
  _aStudio: { _idRow: 3, _sName: 'Hill Studio', _sProfileUrl: `${SITE}/studios/3`, _sBannerUrl: picture('banner-studio') },
  _aCredits: [
    { _sGroupName: 'Key Authors', _aAuthors: [maker(7, { _sRole: 'Maker' }), maker(8)] },
    { _sGroupName: 'Helpers', _aAuthors: Array.from({ length: 6 }, (_, i) => ({ _sName: `Helper ${i + 1}`, _sRole: 'Tester', ...(i === 0 && { _sUrl: 'https://example.com/helper' }) })) },
  ],
  _aTags: [{ _sTitle: 'Software Used', _sValue: 'Blender' }, { _sValue: 'fast' }],
  _aMetadata: { _aConfig: { _aAiUsage: { _aAreas: { art: 'Art/Visuals', code: 'Code/Logic' }, _aLevels: { na: 'N/A', no: 'None', mi: 'Minor' } } } },
  _aAiUsage: { art: 'no', code: 'mi' },
  _sLicense: '<a rel="license" href="http://creativecommons.org/licenses/by-nc-nd/4.0/"><img src="https://i.creativecommons.org/l/88x31.png"></a>',
  _aLicenseChecklist: { yes: ['Download this mod'], ask: ['Share it elsewhere'], no: ['Sell it'] },
  _sDescription: 'Run through the hill',
  _bGenerateTableOfContents: true,
  _sText: `<h1>Overview</h1><p>First part.</p><h1>Install</h1><p>Second part.</p>${'<p>A line of text that goes on for a while.</p>'.repeat(60)}<h1>Questions</h1><p id="end">The last part.</p>`,
  _sLang: 'en',
  _aEmbeddables: { _sEmbeddableImageBaseUrl: `${SITE}/mods/embeddables/${id}` },
  ...more,
});

const tile = (model: string, slug: string, id: number) => ({
  _idRow: id,
  _sModelName: model,
  _sName: `${model} ${id}`,
  _sProfileUrl: `${SITE}/${slug}/${id}`,
  _tsDateAdded: NOW - id * DAY,
  _aPreviewContent: { screenshot: { _sBaseUrl: `${SITE}/pictures`, _sFile: `${model}-${id}.png` } },
  _aSubmitter: maker(id),
  _sInitialVisibility: 'show',
});
/** One page of a made-up list. */
export const pageOf = (total: number, make: (n: number) => object, size = 15) => (query: URLSearchParams) => {
  const page = Number(query.get('_nPage') ?? 1);
  const from = (page - 1) * size;
  return { body: { _aMetadata: { _nRecordCount: total, _nPerpage: size, _bIsComplete: from + size >= total }, _aRecords: Array.from({ length: Math.max(0, Math.min(size, total - from)) }, (_, i) => make(from + i + 1)) } };
};
export const entriesOf = (total: number) => pageOf(total, (n) => tile('Mod', 'mods', n));
export const prizesOf = (total: number) =>
  pageOf(total, (n) => ({ _nAmount: 1000 - n, _sReason: `Place ${n}`, _tsDateAdded: NOW - n, _aRecipient: maker(n), _aEntries: [tile('Mod', 'mods', n)] }));
export const giversOf = (total: number) => pageOf(total, (n) => ({ _nAmount: 100 * n, _tsDateAdded: NOW - n, ...(n !== 2 && { _aContributor: maker(n) }) }));
export const votesOf = (total: number) => pageOf(total, (n) => ({ _iChoice: n % 2, _tsDateAdded: NOW - n * 60, ...(n !== 2 && { _aVoter: maker(n) }) }), 10);

export const updatesOf = (total: number, more: object = {}) =>
  pageOf(total, (n) => ({
    _idRow: n, _sName: `Update ${n}`, _sVersion: `1.${n}`, _tsDateAdded: NOW - n * DAY, _sText: `<p>Notes of ${n}</p>`,
    _aChangeLog: [{ cat: 'Bugfix', text: `Fixed ${n}` }, { cat: '-', text: 'Something else' }],
    _aFiles: [{ _idRow: n, _sFile: `update_${n}.zip` }], _aFileRowIds: [n], _bIsSignificant: true,
    _aAccess: { Update_Edit: false, Update_Trash: false }, ...more,
  }), 5);
export const todosOf = (open: number, done: number, more: object = {}) => (query: URLSearchParams) => {
  const only = query.get('_bIsComplete');
  const all = Array.from({ length: open + done }, (_, i) => ({ _idRow: i + 1, _sText: `Todo ${i + 1}`, _sPriority: i ? 'Normal' : 'Urgent', _nPriority: i ? '2' : '3', _nCompletion: i === 1 ? 40 : 0, _bIsComplete: i >= open, _aAccess: { Todo_Edit: false, Todo_Trash: false }, ...more })).filter((t) => only === null || String(t._bIsComplete) === only);
  return pageOf(all.length, (n) => all[n - 1]!, 30)(query);
};
export const issuesOf = (total: number, more: object = {}) =>
  pageOf(total, (n) => ({ _idRow: n, _sText: `<p>Issue ${n}</p>`, _sState: n % 3 ? 'open' : 'closed', _tsDateAdded: NOW - n * DAY, _aSubmitter: { _sName: 'someone@example.com' }, ...more }), 10);
export const peopleOf = (total: number, key: '_aSubmitter' | '_aSubscriber' = '_aSubmitter') => pageOf(total, (n) => ({ _tsDateAdded: NOW - n * DAY, _nAmount: n * 5, [key]: maker(n) }));
export const collectionsOf = (total: number) => pageOf(total, (n) => (n % 2 ? tile('Collection', 'collections', n) : { _bIsPrivate: true }));

export const commentOf = (n: number, more: object = {}): any => ({
  _idRow: n, _nStatus: '0', _tsDateAdded: NOW - n * DAY, _tsDateModified: 0, _nReplyCount: 0, _iPinLevel: 0, _nStampScore: 0,
  _sText: `<p>Comment ${n}</p>`, _sLang: 'en', _aPoster: maker(n), _bFollowLinks: false,
  _aAccess: { Post_Reply: true, Post_Stamp: true, Post_Edit: false, Post_Trash: false, Post_Pin: false },
  ...more,
});
const SPECIAL: Record<number, object> = {
  1: {
    _iPinLevel: 3, _aLabels: ['Submitter'], _nReplyCount: 2,
    _aPoster: maker(7, { _sUpicUrl: picture('name-7'), _sSigUrl: picture('signature-7'), _sUserTitle: 'Fast' }),
    _aStamps: [{ _sTitle: 'Agree', _sCategory: 'positive', _nCount: 3 }, { _sTitle: 'Rude', _sCategory: 'negative', _nCount: 1 }],
  },
  2: { _sLang: 'es', _sText: '<p>Hola a todos</p>', _tsDateModified: NOW, _aPoster: maker(2, { _sUserTitle: 'Night owl' }) },
  3: { _nStatus: '3', _aPoster: undefined, _sText: '[trashed]', _nReplyCount: 1 },
  4: { _nStatus: '3', _aPoster: undefined, _sText: '[trashed]' },
  5: { _sText: '<p>Comment 5</p><ul><li>A point</li></ul>', _aPreviewContent: { screenshots: [{ _sBaseUrl: `${SITE}/pictures`, _sFile: 'shown.png', _sFile220: 'shown-220.webp' }] } },
};
export const commentsOf = (total: number) => (query: URLSearchParams) =>
  pageOf(total, (n) => (query.get('_sSort') === 'newest' ? commentOf(total + 1 - n) : commentOf(n, SPECIAL[n])))(query);
/** Every reply to comment 1 has one more below it. */
const repliesTo = (id: number) => pageOf(id === 1 ? 22 : 1, (n) => commentOf(id * 100 + n, { _sText: `<p>Reply ${id * 100 + n}</p>`, _nReplyCount: id === 1 && n === 1 ? 1 : 0 }), 20);

const STAMPS = [
  { _idRow: 1, _sTitle: 'Agree', _sCategory: 'positive' },
  { _idRow: 2, _sTitle: 'Rude', _sCategory: 'negative' },
  { _idRow: 3, _sTitle: 'Cookie', _sCategory: 'positive', _sUnlockName: 'cookie_stamp' },
];

const LISTS: Record<string, (query: URLSearchParams) => { body: unknown }> = {
  Updates: updatesOf(7), Todos: todosOf(2, 1), Issues: issuesOf(12), Likes: peopleOf(20), Subscribers: peopleOf(3, '_aSubscriber'), Thanks: peopleOf(2), Collections: collectionsOf(5), Posts: commentsOf(23),
  Files: () => ({ body: [file(1, { _sVersion: '1.2', _bIsArchived: false }), file(9, { _bIsArchived: true })] }),
};

/** The mod with everything. All other numbers below 1000 give a bare post. */
export const FULL = 700;
const KINDS = ['Mod', 'Sound', 'Script', 'Wip', 'Tool', 'Tutorial', 'Question', 'Request', 'Review', 'Poll', 'Idea', 'Thread', 'Blog', 'News', 'Jam', 'Project', 'Spray', 'Model', 'Concept', 'Bug', 'Event', 'Wiki'];

/** The answer to a request about one post, or nothing when it is about something else. */
export function answerPost(path: string, query: URLSearchParams, method: string): unknown {
  const [model, number, part] = path.split('/') as [string, string?, string?];
  const id = Number(number);
  if (model === 'Post' && part === 'Translation') return { _sText: '<p>Hello everyone</p>' };
  if (path === 'Util/Config/Stamps') return STAMPS;
  if (path === 'DirectMessage/RecipientSearch') return { _aRecords: [maker(5), maker(55)].filter((m) => m._sName.toLowerCase().includes(query.get('_sUsername')!.toLowerCase())) };
  if (method !== 'GET' || !id) return;
  if (model === 'Post' && part === 'AccessorStamps') return ['1'];
  if (model === 'Post' && part === 'Posts') return repliesTo(id)(query).body;
  if (model === 'Post' && part === 'Stamps') return [{ _sTitle: 'Agree', _sCategory: 'positive', _nCount: 3, _aStampers: [2, 3, 4].map((n) => `<a href="${SITE}/members/${n}">Maker ${n}</a>`) }];
  if (id >= 1000) return;
  if (model === 'File' && !part) return { _aArchiveFileTree: { 0: 'readme.txt', mods: { 0: 'skin.pac', textures: ['fur.dds'] } } };
  if (!KINDS.includes(model) || id === 404) return;
  if (id === FULL && LISTS[part!]) return LISTS[part!]!(query).body;
  if (part === 'Posts') return commentsOf(0)(query).body;
  if (part === 'ProfilePage') return model === 'Mod' && id === FULL ? fullMod(id) : bare(id, { _sName: `${model} ${id}` });
  if (part === 'Config') return { _aAccess: { Like_Add: true, Like_Trash: true, Thank_Add: true, Post_Add: true } };
  if (part === 'DownloadPage')
    return { _sSubmitterInstructions: '<p>Put it in the mods folder.</p>', _aSupportedModManagers: { Hedge: { _sInstallerName: 'HedgeModManager', _sInstallerUrl: `${SITE}/tools/1` } } };
}

/** A mod that was posted with the made-up form. */
export interface Posted {
  id: number;
  game: number;
  /** In seconds. */
  at: number;
  entries: [string, string][];
}
/** GameBanana gives the titles in HTML. */
const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** The answer about a mod that was posted with the form, or about the latest posts of the visitor. Private ones are not in those. */
export function answerPosted(path: string, query: URLSearchParams, posted: Posted[]): unknown {
  const fact = (one: Posted, id: string) => one.entries.find(([name]) => name === nameOf(id))?.[1] ?? '';
  const isPrivate = (one: Posted) => fact(one, 'Status') === '2';
  const about = (one: Posted) => ({ _sName: escape(fact(one, 'Name')), _tsDateAdded: one.at, _tsDateUpdated: 0, _aSubmitter: maker(ME, { _sName: 'Sam' }), _aGame: { _idRow: one.game, _sName: `Game ${one.game}`, _sProfileUrl: `${SITE}/games/${one.game}` } });
  if (path === `Member/${ME}/SubFeed` || path === `Member/${ME}/Submissions/Sublog`) {
    const shown = posted.filter((one) => !isPrivate(one)).reverse();
    return pageOf(shown.length, (n) => record('Mod', shown[n - 1]!.id, about(shown[n - 1]!)))(query).body;
  }
  const [, number, part] = /^Mod\/(\d+)\/(\w+)$/.exec(path) ?? [];
  const one = posted.find(({ id }) => id === Number(number));
  if (!one) return undefined;
  if (part === 'ProfilePage') return bare(one.id, { ...about(one), _sProfileUrl: `${SITE}/mods/${one.id}`, _sText: fact(one, 'Article'), _bIsPrivate: isPrivate(one), _bAccessorIsSubmitter: true });
  return answerPost(`Mod/1/${part}`, query, 'GET');
}
