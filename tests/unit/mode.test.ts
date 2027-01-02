import { beforeEach, expect, test } from 'vitest';
import { decideMode, fallBackOnce, leaveOriginal, originalHref, parseView, showOriginal, type View, viewHref, withoutOriginal } from '../../src/mode';

const SITE = 'https://gamebanana.com';
const url = (path: string) => new URL(path, SITE);

beforeEach(() => sessionStorage.clear());

test.each([
  ['/?bgbui=settings', { name: 'settings', section: 'account' }],
  ['/?bgbui=settings/privacy', { name: 'settings', section: 'privacy' }],
  ['/?bgbui=settings/other', { name: 'settings', section: 'other' }],
  ['/?bgbui=settings/nonsense', { name: 'settings', section: 'account' }],
  ['/members/settings/1000001', { name: 'settings', section: 'account' }],
  ['/?bgbui=all', { name: 'all' }],
  ['/', { name: 'home' }],
  ['/?ref=somewhere', { name: 'home' }],
  ['/games', { name: 'games' }],
  ['/games/', { name: 'games' }],
  ['/games?_sSort=Generic_Newest', { name: 'games' }],
  ['/games/6498', { name: 'game', id: 6498, tab: 'Mod' }],
  ['/mods/games/6498', { name: 'game', id: 6498, tab: 'Mod' }],
  ['/tuts/games/6498', { name: 'game', id: 6498, tab: 'Tutorial' }],
  ['/games/start/6498', { name: 'game', id: 6498, tab: 'start' }],
  ['/games/rules/6498', { name: 'game', id: 6498, tab: 'start' }],
  ['/games/featured/6498', { name: 'game', id: 6498, tab: 'featured' }],
  ['/games/discussions/6498', { name: 'game', id: 6498, tab: 'replies' }],
  ['/collections/games/6498', { name: 'game', id: 6498, tab: 'Collection' }],
  ['/?bgbui=game/6498/about', { name: 'game', id: 6498, tab: 'about' }],
  ['/mods/cats/3330', { name: 'category', model: 'Mod', id: 3330 }],
  ['/sounds/cats/3542?_sSort=Generic_MostLiked', { name: 'category', model: 'Sound', id: 3542 }],
  ['/mods', { name: 'section', model: 'Mod' }],
  ['/tuts', { name: 'section', model: 'Tutorial' }],
  ['/mods/featured', { name: 'featured', model: 'Mod' }],
  ['/search?_sSearchString=sonic', { name: 'search' }],
  ['/search', { name: 'search' }],
  ['/?bgbui=community', { name: 'community', tab: 'spotlight' }],
  ['/discussions', { name: 'community', tab: 'replies' }],
  ['/polls', { name: 'community', tab: 'Poll' }],
  ['/questions', { name: 'community', tab: 'Question' }],
  ['/studios', { name: 'community', tab: 'Studio' }],
  ['/mods/123', { name: 'post', model: 'Mod', id: 123, tab: 'overview' }],
  ['/mods/123?ref=somewhere', { name: 'post', model: 'Mod', id: 123, tab: 'overview' }],
  ['/tuts/7/', { name: 'post', model: 'Tutorial', id: 7, tab: 'overview' }],
  ['/polls/5435', { name: 'post', model: 'Poll', id: 5435, tab: 'overview' }],
  ['/clubs/5?bgbui=submissions', { name: 'guild', model: 'Club', id: 5, tab: 'overview', part: '' }],
  ['/studios/5/', { name: 'guild', model: 'Studio', id: 5, tab: 'overview', part: '' }],
  ['/add/', { name: 'start', game: 0 }],
  ['/add?gameid=nonsense', { name: 'start', game: 0 }],
  ['/add?gameid=0', { name: 'start', game: 0 }],
  ['/mods/add', { name: 'start', game: 0 }],
  ['/mods/add?gameid=nonsense', { name: 'start', game: 0 }],
  ['/mods/add?gameid=7', { name: 'add', model: 'Mod', game: 7, draft: '' }],
  ['/mods/add/?gameid=7#Requirements', { name: 'add', model: 'Mod', game: 7, draft: '' }],
  ['/mods/add?gameid=7&draft=k3f9x2ab#text', { name: 'add', model: 'Mod', game: 7, draft: 'k3f9x2ab' }],
  ['/mods/add?gameid=7&draft=k3f9x2a', { name: 'add', model: 'Mod', game: 7, draft: '' }],
  ['/mods/add?gameid=7&draft=k3f9/2ab', { name: 'add', model: 'Mod', game: 7, draft: '' }],
  ['/mods/add?gameid=7&draft=k3f9x2ab0', { name: 'add', model: 'Mod', game: 7, draft: '' }],
])('%s is our view', (path, view) => expect(parseView(url(path))).toEqual(view));

test.each([
  '/apps/123',
  '/add/1',
  '/add?bgbui=original',
  '/add?gameid=1&bgbui=original',
  '/mods/add?bgbui=original',
  '/mods/add?gameid=7&bgbui=original',
  '/mods/add/1',
  '/sounds/add',
  '/sounds/add?gameid=1',
  '/games/add',
  '/games/abc',
  '/games/6498/extra',
  '/games/cattree/6498',
  '/members',
  '/members/games/6498',
  '/members/public/online',
  '/members/account/login',
  '/members/5?bgbui=original',
  '/members/submissions/posts/5',
  '/members/submissions/updates/5',
  '/members/submissions/contributions/5',
  '/members/submissions/collections/5',
  '/members/submissions/studios/5',
  '/members/submissions/contests/5',
  '/members/submissions/modcats/5',
  '/members/submissions/mods',
  '/members/stats/overview/5',
  '/members/logs/pointslog/5',
  '/members/apps/5',
  '/members/admin/tickets/5',
  '/members/lists/toString/5',
  '/members/toString/5',
  '/members/5/extra',
  '/toString/games/6498',
  '/toString',
  '/mods/cats/',
  '/mods/123/extra',
  '/mods/edit/123',
  '/mods/updates/123?bgbui=original',
  '/requests/123?bgbui=original#BoostBountyFormModule',
  '/mods/embeddables/123',
  '/mods/toString/123',
  '/mods/updates/abc',
  '/mods/updates',
  '/posts/123',
  '/contests/123',
  '/studios/5?bgbui=original',
  '/studios/add',
  '/studios/edit/5',
  '/studios/admin/tickets/5',
  '/studios/settings/identity/5',
  '/studios/submissions/collections/5',
  '/studios/submissions/5',
  '/studios/members/abc',
  '/studios/toString/5',
  '/studios/logs/toString',
  '/studios/5/extra',
  '/clubs/open-positions/5',
  '/clubs/featured/5',
  '/clubs/submissions/mods/5',
  '/clubs/ranks',
  '/clubs/logs/awards',
  '/collections/123',
  '/collections/likes/123',
  '/members/settings/identity/1000001',
  '/?bgbui=nonsense',
  '/?bgbui=toString',
  '/?bgbui=game/abc/about',
  '/#ccpa-optout',
  'https://discord.gg/',
  'https://example.com/games/6498',
])('%s is not ours', (path) => expect(parseView(url(path))).toBeNull());

test.each([
  [{ name: 'home' }, '/'],
  [{ name: 'games' }, '/games'],
  [{ name: 'game', id: 7, tab: 'Mod' }, '/games/7'],
  [{ name: 'game', id: 7, tab: 'Wip' }, '/wips/games/7'],
  [{ name: 'game', id: 7, tab: 'start' }, '/games/start/7'],
  [{ name: 'game', id: 7, tab: 'featured' }, '/games/featured/7'],
  [{ name: 'game', id: 7, tab: 'replies' }, '/games/discussions/7'],
  [{ name: 'game', id: 7, tab: 'Collection' }, '/collections/games/7'],
  [{ name: 'game', id: 7, tab: 'about' }, '/?bgbui=game/7/about'],
  [{ name: 'category', model: 'Mod', id: 9 }, '/mods/cats/9'],
  [{ name: 'section', model: 'Tool' }, '/tools'],
  [{ name: 'featured', model: 'Sound' }, '/sounds/featured'],
  [{ name: 'search' }, '/search'],
  [{ name: 'community', tab: 'spotlight' }, '/?bgbui=community'],
  [{ name: 'community', tab: 'replies' }, '/discussions'],
  [{ name: 'community', tab: 'Club' }, '/clubs'],
  [{ name: 'post', model: 'Script', id: 9, tab: 'overview' }, '/scripts/9'],
  [{ name: 'post', model: 'Mod', id: 9, tab: 'files' }, '/mods/download/9'],
  [{ name: 'post', model: 'Mod', id: 9, tab: 'updates' }, '/mods/updates/9'],
  [{ name: 'post', model: 'Mod', id: 9, tab: 'issues' }, '/mods/issues/9'],
  [{ name: 'post', model: 'Mod', id: 9, tab: 'todos' }, '/mods/todos/9'],
  [{ name: 'post', model: 'Mod', id: 9, tab: 'license' }, '/mods/license/9'],
  [{ name: 'post', model: 'Mod', id: 9, tab: 'likes' }, '/mods/likes/9'],
  [{ name: 'post', model: 'Mod', id: 9, tab: 'subscribers' }, '/mods/subscribers/9'],
  [{ name: 'post', model: 'Mod', id: 9, tab: 'collections' }, '/mods/collections/9'],
  [{ name: 'post', model: 'Mod', id: 9, tab: 'thankers' }, '/mods/thankers/9'],
  [{ name: 'member', id: 5, tab: 'overview', part: '' }, '/members/5'],
  [{ name: 'member', id: 5, tab: 'submissions', part: '' }, '/members/submissions/sublog/5'],
  [{ name: 'member', id: 5, tab: 'submissions', part: 'Tutorial' }, '/members/submissions/tuts/5'],
  [{ name: 'member', id: 5, tab: 'featured', part: '' }, '/members/featured/5'],
  [{ name: 'member', id: 5, tab: 'discussions', part: '' }, '/members/discussions/5'],
  [{ name: 'member', id: 5, tab: 'network', part: 'buddies' }, '/members/network/buddies/5'],
  [{ name: 'member', id: 5, tab: 'network', part: 'clubs' }, '/members/network/clubs/5'],
  [{ name: 'member', id: 5, tab: 'medals', part: 'medals' }, '/members/stats/medals/5'],
  [{ name: 'member', id: 5, tab: 'medals', part: 'medalprogress' }, '/members/stats/medalprogress/5'],
  [{ name: 'member', id: 5, tab: 'lists', part: 'likes' }, '/members/lists/likes/5'],
  [{ name: 'member', id: 5, tab: 'lists', part: 'votedpolls' }, '/members/lists/votedpolls/5'],
  [{ name: 'guild', model: 'Studio', id: 5, tab: 'overview', part: '' }, '/studios/5'],
  [{ name: 'guild', model: 'Club', id: 5, tab: 'overview', part: '' }, '/clubs/5'],
  [{ name: 'guild', model: 'Studio', id: 5, tab: 'overview', part: '', join: true }, '/studios/join/5'],
  [{ name: 'guild', model: 'Club', id: 5, tab: 'overview', part: '', join: true }, '/clubs/join/5'],
  [{ name: 'guild', model: 'Studio', id: 5, tab: 'members', part: '' }, '/studios/members/5'],
  [{ name: 'guild', model: 'Club', id: 5, tab: 'rules', part: '' }, '/clubs/rules/5'],
  [{ name: 'guild', model: 'Studio', id: 5, tab: 'open', part: '' }, '/studios/open-positions/5'],
  [{ name: 'guild', model: 'Studio', id: 5, tab: 'featured', part: '' }, '/studios/featured/5'],
  [{ name: 'guild', model: 'Studio', id: 5, tab: 'manage', part: '' }, '/studios/settings/5'],
  [{ name: 'guild', model: 'Club', id: 5, tab: 'manage', part: '' }, '/clubs/settings/5'],
  [{ name: 'guild', model: 'Studio', id: 5, tab: 'submissions', part: '' }, '/studios/5?bgbui=submissions'],
  [{ name: 'guild', model: 'Studio', id: 5, tab: 'submissions', part: 'Tutorial' }, '/studios/submissions/tuts/5'],
  [{ name: 'community', tab: 'Studio', list: 'ranks' }, '/studios/ranks'],
  [{ name: 'community', tab: 'Studio', list: 'awards' }, '/studios/logs/awards'],
  [{ name: 'community', tab: 'Studio', list: 'open' }, '/studios/all-open-positions'],
  [{ name: 'start', game: 0 }, '/add'],
  [{ name: 'start', game: 7 }, '/add?gameid=7'],
] as [View, string][])('%o has an address of its own', (view, path) => {
  expect(viewHref(view)).toBe(SITE + path);
  expect(parseView(url(path))).toEqual(view);
});

test.each([
  [{ name: 'add', model: 'Mod', game: 7, draft: '' }, '/mods/add?gameid=7'],
  [{ name: 'add', model: 'Mod', game: 7, draft: 'k3f9x2ab' }, '/mods/add?gameid=7&draft=k3f9x2ab'],
] as [View, string][])('%o has the address of its form', (view, path) => expect(viewHref(view)).toBe(SITE + path));

test('view addresses are readable', () => {
  expect(viewHref({ name: 'settings', section: 'privacy' })).toBe(`${SITE}/?bgbui=settings/privacy`);
  expect(viewHref({ name: 'people' })).toBe(`${SITE}/?bgbui=people`);
});

test('original lasts until it is left', () => {
  showOriginal(sessionStorage);
  expect(decideMode(url('/mods'), sessionStorage)).toEqual({ kind: 'original', failed: false });
  expect(decideMode(url('/?bgbui=settings'), sessionStorage)).toEqual({ kind: 'original', failed: false });
  leaveOriginal(sessionStorage);
  expect(decideMode(url('/apps/123'), sessionStorage)).toEqual({ kind: 'framed' });
});

test('a fallback counts for one load of one page', () => {
  fallBackOnce(`${SITE}/members/settings/1000001`, sessionStorage);
  expect(decideMode(url('/apps/123'), sessionStorage)).toEqual({ kind: 'framed' });
  expect(decideMode(url('/members/settings/1000001'), sessionStorage)).toEqual({ kind: 'original', failed: true });
  expect(decideMode(url('/members/settings/1000001'), sessionStorage).kind).toBe('replaced');
});

test('storage that is blocked counts as no flags', () => {
  const blocked = { getItem: () => { throw new Error('denied'); } } as unknown as Storage;
  expect(decideMode(url('/apps/123'), blocked)).toEqual({ kind: 'framed' });
});

test('each view has an original', () => {
  const member = { id: 1000001 };
  const guest = { id: null };
  expect(originalHref(url('/?bgbui=people'), member)).toBe(`${SITE}/members/settings/1000001`);
  expect(originalHref(url('/?bgbui=all'), member)).toBe(`${SITE}/`);
  expect(originalHref(url('/?bgbui=settings'), guest)).toBe(`${SITE}/members/account/login`);
  expect(originalHref(url('/?bgbui=settings'), null)).toBe(`${SITE}/`);
  expect(originalHref(url('/members/settings/1000001'), null)).toBe(`${SITE}/members/settings/1000001`);
  expect(originalHref(url('/apps/123'), null)).toBe(`${SITE}/apps/123`);
  expect(originalHref(url('/mods/updates/7'), member)).toBe(`${SITE}/mods/updates/7`);
  expect(originalHref(url('/games/7?_sSort=x'), member)).toBe(`${SITE}/games/7?_sSort=x`);
  expect(originalHref(url('/'), member)).toBe(`${SITE}/`);
  expect(originalHref(url('/?bgbui=community'), member)).toBe(`${SITE}/`);
  expect(originalHref(url('/?bgbui=game/7/about'), member)).toBe(`${SITE}/games/7`);
  expect(originalHref(url('/add?gameid=7'), member)).toBe(`${SITE}/add?gameid=7`);
  expect(originalHref(url('/mods/add?gameid=7&draft=k3f9x2ab'), member)).toBe(`${SITE}/mods/add?gameid=7&draft=k3f9x2ab&bgbui=original`);
  // What GameBanana refuses comes back at this address, and has to stay its own page.
  expect(decideMode(url('/mods/add?gameid=7&bgbui=original'), sessionStorage)).toEqual({ kind: 'framed' });
});

test('the address of ours is the one without the word for the original, and the rest as it was', () => {
  const to = (path: string) => withoutOriginal(SITE + path).slice(SITE.length);
  expect(to('/mods/add?gameid=7&draft=k3f9x2ab&bgbui=original#text')).toBe('/mods/add?gameid=7&draft=k3f9x2ab#text');
  expect(to('/members/5?bgbui=original')).toBe('/members/5');
  expect(to('/search?bgbui=original&q=a%20b&x')).toBe('/search?q=a%20b&x');
  expect(to('/?bgbui=settings')).toBe('/?bgbui=settings');
  expect(to('/mods?q=a%20b')).toBe('/mods?q=a%20b');
});
