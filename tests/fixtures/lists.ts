// Made-up answers for everything that depends on what is asked for: lists, games and categories.

const SITE = 'http://localhost:17200';
const NOW = Math.floor(Date.now() / 1000);
const DAY = 86_400;
const PER_PAGE = 15;
/** How long every list is. */
export const TOTAL = 40;

const SLUGS: Record<string, string> = {
  Tutorial: 'tuts', Question: 'questions', Request: 'requests', Wip: 'wips', News: 'news', Member: 'members', Game: 'games',
  Studio: 'studios', Club: 'clubs', Collection: 'collections', Wiki: 'wikis',
};
const slug = (model: string) => SLUGS[model] ?? `${model.toLowerCase()}s`;
const NAMES: Record<number, string> = { 1: 'Sonic Frontiers', 2: 'Half-Life 2', 3: 'Celeste', 11: 'Genshin Impact', 12: 'Minecraft', 404: '' };

export const picture = (name: string): string => `${SITE}/pictures/${name}.png`;
const game = (id: number) => ({ _idRow: id, _sName: NAMES[id] ?? `Game ${id}`, _sProfileUrl: `${SITE}/games/${id}`, _sIconUrl: picture(`icon-${id}`) });
const member = (id: number) => ({
  _idRow: id,
  _sName: `Maker ${id}`,
  _sProfileUrl: `${SITE}/members/${id}`,
  _sAvatarUrl: picture(`avatar-${id}`),
  // Number 2 bought a look for the titles of their posts.
  ...(id === 2 && { _aSubjectShaper: { _sFont: 'Courier New', _sTextColor: '#ff8800', _sTextHoverColor: '#00ff88', _sBorderStyle: 'Stroke', _sBorderColor: '#000000' } }),
});

/** One entry of a list. Number 3 of every section is sensitive, 5 has no picture. */
export function record(model: string, id: number, more: object = {}): any {
  const shot = id !== 5 && {
    _sBaseUrl: `${SITE}/pictures`,
    _sFile: `${model}-${id}-full.png`,
    _sFile220: `${model}-${id}-220.png`,
    _sFile530: `${model}-${id}-530.png`,
    ...(id === 3 && { _sFile220Sfw: `${model}-${id}-sfw.png` }),
  };
  return {
    _idRow: id,
    _sModelName: model,
    _sSingularTitle: model === 'Wip' ? 'WiP' : model,
    _sName: id === 12 ? `${model} 12, but blue` : `${model} ${id}`,
    _sProfileUrl: `${SITE}/${slug(model)}/${id}`,
    _tsDateAdded: NOW - id * DAY,
    _tsDateUpdated: id % 2 ? NOW - 3600 * id : 0,
    _aPreviewContent: {
      ...(shot && { screenshot: shot }),
      ...(model === 'Sound' && { audio: { _sUrl: `${SITE}/sounds/${id}.wav` } }),
      ...(['Studio', 'Club', 'Game'].includes(model) && { identity: { _sBannerUrl: picture(`banner-${model}-${id}`) } }),
    },
    _aSubmitter: member(id),
    _aGame: game(id % 2 ? 1 : 11),
    _aRootCategory: { _sName: 'Skins' },
    _sInitialVisibility: id === 3 ? 'warn' : 'show',
    _nLikeCount: id * 10,
    _nViewCount: id * 1000,
    _nPostCount: id,
    _bWasFeatured: id === 1,
    ...more,
  };
}

const about = (total: number, page: number, size: number) => ({ _nRecordCount: total, _nPerpage: size, _bIsComplete: page * size >= total });

function list(models: string[], query: URLSearchParams, name: string | RegExp = '', more: object = {}) {
  const page = Number(query.get('_nPage') ?? 1);
  const all = Array.from({ length: TOTAL }, (_, i) => record(models[i % models.length]!, i + 1, more)).filter((r) =>
    typeof name === 'string' ? r._sName.toLowerCase().includes(name.toLowerCase()) : name.test(r._sName),
  );
  return { _aMetadata: about(all.length, page, PER_PAGE), _aRecords: all.slice((page - 1) * PER_PAGE, page * PER_PAGE) };
}

const SORTS = [
  ['Generic_Newest', 'Newest'],
  ['Generic_Oldest', 'Oldest'],
  ['Generic_LatestUpdated', 'Latest Updated'],
  ['Generic_MostLiked', 'Most Liked'],
  ['Generic_MostViewed', 'Most Viewed'],
];
const config = {
  _aSorts: SORTS.map(([_sAlias, _sTitle]) => ({ _sAlias, _sTitle })),
  _aFilters: [
    { _sType: 'hidden', _sAlias: 'Generic_Submitter' },
    { _sType: 'name', _sTitle: 'Name', _sAlias: 'Generic_Name' },
    { _sType: 'bool', _sTitle: 'Was featured', _sAlias: 'Generic_WasFeatured' },
    {
      _sType: 'select',
      _sTitle: 'Content ratings',
      _sAlias: 'Generic_ContentRatings',
      _aOptions: [
        { _sAlias: 'any', _sTitle: 'Any' },
        { _sAlias: '-', _sTitle: 'Unrated' },
        { _sAlias: 'cu', _sTitle: 'Crude or Profane' },
      ],
    },
  ],
};

// Skins (10) holds Sonic (20) and Tails (21), Sonic holds Classic (30) and an empty one (31).
const CATEGORIES: Record<number, { name: string; count: number; inside: number[] }> = {
  10: { name: 'Skins', count: 25, inside: [20, 21] },
  11: { name: 'Maps', count: 9, inside: [] },
  20: { name: 'Sonic', count: 12, inside: [30, 31] },
  21: { name: 'Tails', count: 3, inside: [] },
  30: { name: 'Classic Sonic', count: 4, inside: [] },
  31: { name: 'Empty', count: 0, inside: [] },
};
const category = (id: number, model = 'Mod') => ({
  _idRow: id,
  _sName: CATEGORIES[id]!.name,
  _nItemCount: CATEGORIES[id]!.count,
  _nCategoryCount: CATEGORIES[id]!.inside.length,
  _sUrl: `${SITE}/${slug(model)}/cats/${id}`,
  _sIconUrl: '',
});
const within = (ids: number[], query: URLSearchParams) =>
  ids
    .map((id) => category(id))
    .filter((c) => c._nItemCount || query.get('_bShowEmpty') === 'true')
    .sort((a, b) => (query.get('_sSort') === 'count' ? b._nItemCount - a._nItemCount : a._sName.localeCompare(b._sName)));

// As on GameBanana, mods and collections are not in here.
const SECTIONS = ['Question', 'Request', 'Sound', 'Tutorial', 'Wip', 'Thread', 'Blog'];

export const gamePage = (id: number, more: object = {}): any => ({
  ...game(id),
  _sAbbreviation: 'SF',
  _aPreviewContent: { identity: { _sBannerUrl: picture(`game-${id}`), _sIconUrl: picture(`icon-${id}`) } },
  _sHomepage: 'https://example.com/sonic',
  _dsReleaseDate: '2022-11-08',
  _nSubscriberCount: 1234,
  _bAccessorIsSubscribed: false,
  _sWelcomeMessage: 'Welcome to the hedgehog!<script>document.title="broken"</script>',
  _aModInstallers: [{ _sInstallerName: 'HedgeModManager', _sInstallerUrl: `${SITE}/tools/1`, _sIconUrl: '' }],
  _aManagers: [{ _sLevel: 'senior', _aMember: member(7) }],
  _aSections: SECTIONS.map((model, i) => ({ _sModelName: model, _sPluralTitle: `${model}s`, _nItemCount: (i + 1) * 100, _nCategoryCount: 0 })),
  _aModRootCategories: [category(10), category(11)],
  ...more,
});

const PERIODS = ['today', 'week', 'month', '3month', '6month', 'year', 'alltime'];
const best = PERIODS.flatMap((period, p) => [1, 2, 3].map((n) => record('Mod', 100 + p * 3 + n, { _sPeriod: period, _sDescription: `Best number ${n}` })));
const picks = ['today', 'yesterday', '3day', 'week', 'month', 'alltime'].flatMap((period, p) =>
  [1, 2].map((n) => record('Mod', 200 + p * 2 + n, { _sPeriod: period, _aGame: game(n === 1 ? 11 : 12) })),
);
const spotlight = {
  _aContent: ['Question', 'Blog', 'Idea', 'Thread', 'Question', 'Blog', 'Idea', 'Thread', 'News', 'Poll'].map((model, i) => record(model, 300 + i)).concat(record('Jam', 310, { _sInitialVisibility: undefined })),
  _aStudios: [record('Studio', 50, { _sInitialVisibility: undefined, _sModelName: undefined, _sSingularTitle: undefined, _sType: 'New' })],
  _aClubs: [record('Club', 60, { _sInitialVisibility: undefined, _sModelName: undefined, _sSingularTitle: undefined, _sType: 'Active' })],
};
const set = (from: number) =>
  Array.from({ length: 6 }, (_, i) => ({ ...game(from + i), _sBannerUrl: picture(`game-${from + i}`), _aModCounts: { Mod: (i + 1) * 100 } }));

const discussions = (query: URLSearchParams) => {
  const page = Number(query.get('_nPage') ?? 1);
  return {
    _aMetadata: about(25, page, 10),
    _aRecords: Array.from({ length: page > 2 ? 5 : 10 }, (_, i) => {
      const id = (page - 1) * 10 + i + 1;
      return {
        _aPost: { _idRow: id, _tsDateAdded: NOW - id * 60, _sText: `<p>Reply ${id} &amp; more</p>`, _aPoster: member(id) },
        _aSubmission: record(query.get('_sModelName') ?? 'Mod', id),
      };
    }),
  };
};

const search = (query: URLSearchParams) => {
  const model = query.get('_sModelName');
  const term = query.get('_sSearchString')!;
  const found = term === 'nothing' ? '~' : '';
  if (term.length < 2) return { _sErrorCode: 'INPUT_ERRORS' };
  const answer: any = list([model ?? 'Mod'], query, found, { _aGame: game(Number(query.get('_idGameRow') ?? 1)) });
  // GameBanana only counts per section when none is chosen.
  if (model) return answer;
  answer._aMetadata._aSectionMatchCounts = [
    { _sModelName: 'Mod', _sPluralTitle: 'Mods', _nMatchCount: 40 },
    { _sModelName: 'Game', _sPluralTitle: 'Games', _nMatchCount: 2 },
    { _sModelName: 'Member', _sPluralTitle: 'Members', _nMatchCount: 3 },
    { _sModelName: 'Poll', _sPluralTitle: 'Polls', _nMatchCount: 0 },
  ].filter(() => !found);
  return answer;
};

/** Like GameBanana's: the text ends at a comma, and an underscore is any character. */
function nameFilter(query: URLSearchParams): RegExp {
  const [match, text = ''] = (query.get('_aFilters[Generic_Name]') ?? '').split(',');
  const pattern = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (match === 'equals') return new RegExp(`^${pattern}$`, 'i');
  const any = pattern.replaceAll('_', '.');
  return new RegExp(`${match === 'starts_with' ? '^' : ''}${any}${match === 'ends_with' ? '$' : ''}`, 'i');
}

/** The answer to a request, or nothing when it is not about a list, a game or a category. */
export function answer(path: string, query: URLSearchParams, method: string): unknown {
  const [first, second, third] = path.split('/') as [string, string?, string?];
  if (method === 'POST' && first === 'Game' && path.endsWith('/Subscription/Add'))
    return { _bAccessorIsSubscribed: true, _idAccessorSubscriptionRow: 99, _nSubscriberCount: 1235 };
  if (method === 'DELETE' && first === 'Subscription') return { _bAccessorIsSubscribed: false, _nSubscriberCount: 1234 };
  if (method !== 'GET') return;
  if (path === 'Util/Homepage/Submissions') return list(['Mod', 'Request', 'Sound'], query);
  if (path === 'Util/Homepage/TopGames') return { Trending: set(11), Classics: set(21), New: set(31) };
  if (path === 'Util/Homepage/Features') return picks;
  if (path === 'Util/Homepage/CommunitySpotlight') return spotlight;
  if (path === 'Util/List/Featured') return list([query.get('_sModelName') ?? 'Mod'], query, '', { _bWasFeatured: true });
  if (path === 'Util/Generic/Discussions') return discussions(query);
  if (path === 'Util/Search/Results') return search(query);
  if (path === 'Util/Game/NameMatch') {
    const name = query.get('_sName')!.toLowerCase();
    return { _aRecords: [1, 2, 3, 11, 12].filter((id) => NAMES[id]!.toLowerCase().includes(name)).map(game) };
  }
  if (first === 'Game' && Number(second) !== 404 && NAMES[Number(second)] !== undefined) {
    const id = Number(second);
    if (third === 'ProfilePage') return gamePage(id);
    if (third === 'Subfeed') return list(query.get('_csvModelInclusions')?.split(',') ?? ['Mod', 'Request', 'Sound'], query, query.get('_sName') ?? '');
    if (third === 'TopSubs') return best;
    if (third === 'CommunitySpotlight') return { ...spotlight, _aContent: spotlight._aContent.slice(0, 6) };
    if (third === 'Rules') return [{ _idRow: 1, _sName: 'No stolen mods', _sText: '<p>Ask the maker first.</p>' }];
    if (third === 'GetStartedPage') return { _aEssentialSubmissions: [record('Tutorial', 1)] };
  }
  if (/Category$/.test(first) && third === 'ProfilePage' && CATEGORIES[Number(second)])
    return { _sName: CATEGORIES[Number(second)]!.name, _sText: '', _aGame: game(1) };
  if (second === 'ListFilterConfig') return config;
  if (second === 'Categories') {
    const parent = Number(query.get('_idCategoryRow'));
    return within(parent ? (CATEGORIES[parent]?.inside ?? []) : first === 'Mod' ? [10, 11] : [], query);
  }
  if (second === 'Index') return list([first], query, nameFilter(query));
}

/** The artwork that comes with the visitor's own data when it is asked for a game's address. */
export const artwork = (query: URLSearchParams): object => {
  const id = Number(/^\/games\/(\d+)$/.exec(query.get('_sUrl') ?? '')?.[1]);
  return id ? { _aGame: { ...game(id), _sBackgroundUrl: id === 2 ? '' : picture(`art-${id}`) } } : {};
};
