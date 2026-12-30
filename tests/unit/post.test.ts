import { afterEach, expect, test, vi } from 'vitest';
import { bare, file, fullMod, installer, maker } from '../fixtures/posts';
import { toLook } from '../../src/api/look';
import { toMember } from '../../src/api/people';
import { gateOf, loadContents, loadInstall, loadPost, loadRights, toPost } from '../../src/api/post';
import { json, stubFetch } from './fetch';

afterEach(() => vi.unstubAllGlobals());

const read = (more: object = {}, model = 'Mod') => toPost(fullMod(1, more), model);

test('a mod with everything', () => {
  const post = read();
  expect(post).toMatchObject({
    key: 'Mod1',
    name: 'Green Hill & Friends',
    version: '1.2',
    game: { id: 1, name: 'Sonic Frontiers' },
    categories: [{ id: 10, name: 'Skins' }, { id: 20, name: 'Sonic' }],
    downloads: 12345,
    likes: 440,
    by: { id: 7, name: 'Maker 7', title: 'Speedster', subscribers: 192 },
    donate: [{ name: 'Ko-fi', url: 'https://ko-fi.com/someone' }, { name: 'Paypal', url: '', value: 'maker' }],
    studio: { name: 'Hill Studio' },
    tags: [{ name: 'Blender', term: 'Blender' }, { name: 'fast', term: 'fast' }],
    ai: ['Code/Logic: minor'],
    about: 'Run through the hill',
    mirrors: [{ name: 'github.com', about: 'Mirror' }],
    archived: [{ id: 9 }],
    needs: [{ name: 'Hedge', note: 'Installed' }, { name: 'Other thing', url: 'https://example.com/x' }],
    wishes: [],
  });
  expect(post.featured.map((f) => f.name)).toEqual(["Today's Pick", 'Best of Yesterday']);
  expect(post.media.map((m) => [m.kind, m.large])).toEqual([
    ['youtube', 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg'],
    ['picture', 'http://localhost:47200/pictures/shot-1.jpg'],
    ['picture', 'http://localhost:47200/pictures/shot-2.jpg'],
    ['picture', 'http://localhost:47200/pictures/shot-3.jpg'],
  ]);
  expect(post.credits.map((g) => [g.name, g.people.length])).toEqual([['Key Authors', 2], ['Helpers', 6]]);
  expect(post.credits[1]!.people[0]).toMatchObject({ name: 'Helper 1', role: 'Tester', url: 'https://example.com/helper' });
});

test('a file', () => {
  const [first, , third] = read().files!;
  expect(first).toMatchObject({
    id: 1,
    name: 'file_1.zip',
    clean: true,
    warnings: [{ text: 'May contain programs', files: ['a/setup.exe', 'a/tool.dll'] }],
    installers: [{ alias: 'Hedge', name: 'Hedge Mod Manager', url: 'hedge:http://localhost:47200/mmdl/1', remote: false }, { alias: 'Tails', remote: true }],
  });
  expect(third).toMatchObject({ warnings: [], installers: [], version: '' });
});

test('files that cannot be downloaded or installed as given', () => {
  const [f] = read({
    _aFiles: [
      file(1, {
        _sDownloadUrl: 'javascript:alert(1)',
        _sAvResult: 'infected',
        _aAnalysisWarnings: { unknown_kind: ['x'], nested_archive: true },
        _aModManagerIntegrations: [
          installer('A', 1, { _sDownloadUrl: ' javascript:alert(1)' }),
          installer('B', 1, { _bIsDisabled: true, _sDisableReason: 'Too large' }),
          installer('C', 1, { _sDownloadUrl: 'data:text/html,x' }),
          installer('D', 1, { _sDownloadUrl: undefined }),
        ],
      }),
    ],
  }).files!;
  expect(f).toMatchObject({ url: '', clean: false, warnings: [{ text: 'Contains other archives', files: [] }] });
  expect(f!.installers).toMatchObject([{ alias: 'B', off: 'Too large' }]);
});

test('a post with almost nothing', () => {
  const post = toPost(bare(4), 'Thread');
  expect(post).toMatchObject({ name: 'Bare 4', url: 'https://gamebanana.com/threads/4', by: null, game: null, categories: [], files: null, archived: [], media: [], credits: [], text: '', ai: undefined, comments: 0, commentsMode: 'open' });
  expect(gateOf(post)).toBeNull();
});

test.each([
  [{ _bIsTrashed: true, _tsDateAdded: undefined }, 'trashed'],
  [{ _bIsTrashed: true }, null],
  [{ _bIsWithheld: true, _aWithholdNotice: { _sType: 'hardhold' } }, 'withheld'],
  [{ _bIsWithheld: true, _aWithholdNotice: { _sType: 'hardhold' }, _bAccessorIsSubmitter: true }, null],
  [{ _bIsWithheld: true, _aWithholdNotice: { _sType: 'softhold' } }, null],
  [{ _bIsPrivate: true, _tsDateAdded: undefined }, 'private'],
  [{ _bIsPrivate: true }, null],
  [{ _sInitialVisibility: 'hide' }, 'hidden'],
  [{ _sInitialVisibility: 'hide', _bAccessorIsSubmitter: true }, null],
  [{ _sInitialVisibility: 'warn' }, 'warned'],
  [{ _sInitialVisibility: 'something new' }, 'warned'],
  [{ _bIsPrivate: true, _tsDateAdded: undefined, _bIsTrashed: true }, 'trashed'],
  [{ _bIsWithheld: true, _aWithholdNotice: { _sType: 'hardhold' }, _sInitialVisibility: 'warn' }, 'withheld'],
])('%o is closed as %s', (more, gate) => expect(gateOf(read(more))).toBe(gate));

test('a closed post keeps its pictures out of reach', () => {
  expect(read({ _sInitialVisibility: 'hide' }).media).toEqual([]);
  expect(read({ _sInitialVisibility: 'hide', _bAccessorIsSubmitter: true }).media).toHaveLength(4);
});

test('withheld, with the broken rules', () => {
  const post = read({ _bIsWithheld: true, _aWithholdNotice: { _sType: 'softhold', _tsDateWithheld: 5, _aRulesViolated: [{ _sCode: 'R.38: Paywall', _sText: '<p>No</p>', _sFixInstructions: '<p>Add a mirror</p>' }] } });
  expect(post.withheld).toEqual({
    at: 5,
    hard: false,
    by: null,
    notes: '',
    review: null,
    rules: [{ name: 'R.38: Paywall', text: '<p>No</p>', fix: '<p>Add a mirror</p>', fixed: false }],
  });
});

test('how a review of a withheld post goes', () => {
  const review = (more: object) => read({ _bIsWithheld: true, _aWithholdNotice: { _sType: 'softhold', ...more } }).withheld?.review;
  expect(review({ _bIsInReview: true, _bHasFailedReview: true })).toBe('waiting');
  expect(review({ _bIsInReview: false, _bHasFailedReview: true })).toBe('failed');
});

test('plain requirements are wishes', () => {
  expect(toPost({ ...bare(1), _aRequirements: ['a finished mod', ''] }, 'Request')).toMatchObject({ needs: [], wishes: ['a finished mod'] });
  expect(toPost({ ...bare(1), _aRequirements: [['Unsafe', 'javascript:alert(1)'], [], null, ['', 'https://a.b/c']] }, 'Mod').needs).toEqual([
    { name: 'Unsafe', url: '', note: '', kind: '' },
    { name: 'https://a.b/c', url: 'https://a.b/c', note: '', kind: '' },
  ]);
});

test('videos of other sites', () => {
  const kinds = (media: unknown) => toPost({ ...bare(1), _aEmbeddedMedia: media }, 'Mod').media.map((m) => [m.kind, m.play]);
  expect(kinds(['https://youtu.be/abcdefghijk?t=5', 'https://giphy.com/gifs/some-thing-BICHngvT5nRdUDJNUB', 'https://evil.example/x', 'nonsense'])).toEqual([
    ['youtube', 'https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1'],
    ['giphy', 'https://giphy.com/embed/BICHngvT5nRdUDJNUB'],
    ['link', 'https://evil.example/x'],
  ]);
  expect(kinds(null)).toEqual([]);
});

test('kinds of posts', () => {
  expect(toPost({ ...bare(1), _aPreviewContent: { audio: { _sUrl: 'https://a.b/c.mp3' } } }, 'Sound').sound).toBe('https://a.b/c.mp3');
  expect(toPost({ ...bare(1), _sRawCode: 'a\r\nb', _sLanguage: 'lua', _nScriptSize: 4 }, 'Script').script).toEqual({ code: 'a\r\nb', language: 'lua', size: 4 });
  expect(toPost({ ...bare(1), _aScores: { _fOverall: 9, _aCriteria: { Graphics: '8.7' } }, _aPros: ['Good\r', ''], _aCons: ['Bad'] }, 'Review').review).toEqual({
    overall: 9,
    scores: [{ name: 'Graphics', score: 8.7 }],
    good: ['Good'],
    bad: ['Bad'],
  });
  const poll = toPost({ ...bare(1), _aResults: [{ _iChoice: 0, _sChoice: 'Yes', _nVotes: 3 }, { _iChoice: 1, _sChoice: 'No', _nVotes: 1 }], _bAccessorHasVoted: true, _aAccessorVote: { _iChoice: 1, _bIsAnonymous: true }, _nVoteCount: 4 }, 'Poll').vote;
  expect(poll).toEqual({ choices: [{ value: 0, name: 'Yes', votes: 3 }, { value: 1, name: 'No', votes: 1 }], ended: false, mine: { choice: 1, anonymous: true } });
  const idea = toPost({ ...bare(1), _aRatingsSummary: { _aRatingsBreakdown: { '0': { _nCount: 5, _sTitle: 'Undecided' }, '2': { _nCount: 9, _sTitle: 'Loved' }, '-2': { _nCount: 1, _sTitle: 'Greatly Disliked' } } } }, 'Idea').vote;
  expect(idea).toEqual({
    choices: [
      { value: 2, name: 'Love it', votes: 9 },
      { value: 1, name: 'Like it', votes: 0 },
      { value: 0, name: 'Undecided', votes: 5 },
      { value: -1, name: 'Dislike it', votes: 0 },
      { value: -2, name: 'Greatly dislike it', votes: 1 },
    ],
    ended: false,
    mine: null,
  });
  expect(toPost({ ...bare(1), _nTotalPointBounty: 160, _nTotalPointBountyAwarded: 60, _nBountyContributions: 3, _nBountyAwards: 2, _nEntryCount: 19 }, 'Jam').bounty).toMatchObject({ total: 160, left: 100, contributions: 3, awards: 2 });
});

test('missing or odd fields do not break a post', () => {
  const odd = Object.fromEntries(Object.keys(fullMod(1)).map((key) => [key, null]));
  expect(toPost({ ...odd, _idRow: 1, _sName: 'Odd', _tsDateAdded: 1 }, 'Mod')).toMatchObject({ name: 'Odd', files: null });
  const wrong = Object.fromEntries(Object.keys(fullMod(1)).map((key) => [key, 'text']));
  expect(toPost({ ...wrong, _idRow: 1, _sName: 'Wrong' }, 'Mod')).toMatchObject({ name: 'Wrong' });
  expect(() => toPost({}, 'Mod')).toThrow();
});

test('members', () => {
  expect(toMember(maker(3, { _sUpicUrl: 'https://a.b/u.png', _sHovatarUrl: 'https://a.b/h.png', _sHdAvatarUrl: 'https://a.b/hd.png', _sUserTitle: 'King' }))).toEqual({
    id: 3, name: 'Maker 3', url: 'http://localhost:47200/members/3', avatar: 'https://a.b/hd.png', hoverAvatar: 'https://a.b/h.png', namePicture: 'https://a.b/u.png', title: 'King', signature: '',
  });
  expect(toMember(null)).toBeNull();
  expect(toMember({ _sName: '' })).toBeNull();
});

test('the look of a title', () => {
  const full = { _sFont: 'MS Sans Serif', _sTextColor: '#0033FF', _sTextHoverColor: '#fff', _sBorderStyle: 'Drop Glow', _sBorderColor: '#000000', _sBorderHoverColor: '#111111' };
  expect(toLook(full)).toEqual({ font: 'MS Sans Serif', color: '#0033FF', hover: '#fff', border: 'Drop Glow', borderColor: '#000000', borderHover: '#111111' });
  expect(toLook({ _sFont: "x';background:url(//evil)", _sTextColor: 'red;position:fixed', _sBorderStyle: 'none' })).toBeNull();
  expect(toLook({ _sFont: 'default', _sTextColor: '#abc' })).toEqual({ font: '', color: '#abc', hover: '', border: '', borderColor: '', borderHover: '' });
  expect(toLook(undefined)).toBeNull();
});

test('what belongs to a post is asked for where GameBanana keeps it', async () => {
  const fetch = stubFetch({
    'Mod/1/ProfilePage': json(fullMod(1)),
    'Mod/1/Config': json({ _aAccess: { Like_Add: true, Thank_Add: false }, _bAccessorIsSubmitter: false }),
    'Mod/1/DownloadPage': json({ _sSubmitterInstructions: '<p>Unpack it</p>', _aSupportedModManagers: { Hedge: { _sInstallerName: 'Hedge Mod Manager', _sInstallerUrl: 'https://a.b/1' } } }),
    'File/2': json({ _aArchiveFileTree: { 0: 'readme.txt', art: { 0: 'a.png', inner: ['b.png'] }, list: ['c'] } }),
  });
  expect((await loadPost('Mod', 1)).name).toBe('Green Hill & Friends');
  expect(await loadRights('Mod', 1)).toEqual({ Like_Add: true, Thank_Add: false });
  expect(await loadInstall('Mod', 1)).toEqual({ text: '<p>Unpack it</p>', managers: [{ name: 'Hedge Mod Manager', url: 'https://a.b/1' }] });
  expect(await loadContents(2)).toEqual({
    files: ['readme.txt'],
    folders: [{ name: 'art', files: ['a.png'], folders: [{ name: 'inner', files: ['b.png'], folders: [] }] }, { name: 'list', files: ['c'], folders: [] }],
  });
  expect(fetch).toHaveBeenCalledTimes(4);
});
