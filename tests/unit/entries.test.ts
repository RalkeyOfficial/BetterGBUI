import { expect, test } from 'vitest';
import { toEntry, toReply } from '../../src/api/entries';

const SITE = 'https://gamebanana.com';
const PICTURES = 'https://images.gamebanana.com/img/ss/mods';
const screenshot = { _sBaseUrl: PICTURES, _sFile220: 'a_220.webp', _sFile530: 'a_530.webp', _sFile: 'a.jpg' };
const record = (more: object = {}) => ({
  _idRow: 5,
  _sModelName: 'Mod',
  _sName: 'Tom &amp; <b>Jerry</b>',
  _sProfileUrl: `${SITE}/mods/5`,
  _sInitialVisibility: 'show',
  ...more,
});

test('a full record', () => {
  const entry = toEntry(
    record({
      _aPreviewContent: { screenshot },
      _aSubmitter: { _sName: 'Sam', _sProfileUrl: `${SITE}/members/9`, _sAvatarUrl: 'https://images.gamebanana.com/a.png' },
      _aGame: { _idRow: 7, _sName: 'Game', _sProfileUrl: `${SITE}/games/7`, _sIconUrl: 'https://images.gamebanana.com/i.png' },
      _aRootCategory: { _sName: 'Skins' },
      _aSubCategory: { _sName: ' Mario ' },
      _nLikeCount: 3,
      _nViewCount: 40,
      _nPostCount: 2,
      _tsDateAdded: 100,
      _tsDateUpdated: 200,
      _bWasFeatured: true,
    }),
  )!;
  expect(entry).toMatchObject({
    key: 'Mod5',
    kind: 'Mod',
    name: 'Tom & Jerry',
    by: 'Sam',
    game: { id: 7, name: 'Game' },
    category: 'Mario',
    covered: false,
    picture: `${PICTURES}/a_530.webp`,
    large: `${PICTURES}/a.jpg`,
    likes: 3,
    views: 40,
    posts: 2,
    added: 100,
    updated: 200,
    featured: true,
  });
});

test('everything but the name and address may be missing', () => {
  expect(toEntry(record())).toMatchObject({
    by: '', byUrl: '', avatar: '', game: null, category: '', picture: null, large: null, blurred: null, audio: null,
    likes: 0, views: 0, posts: 0, added: 0, updated: 0, state: '', progress: null, bounty: 0, items: null, featured: false,
  });
  expect(JSON.stringify(toEntry(record()))).not.toMatch(/undefined|NaN/);
});

test.each([null, 'text', {}, { _idRow: 5 }, record({ _sProfileUrl: 'javascript:alert(1)' }), record({ _idRow: 'x' })])(
  'something that is no entry is left out: %j',
  (value) => expect(toEntry(value)).toBeNull(),
);

test.each([
  ['show', false],
  ['warn', true],
  ['hide', true],
  // GameBanana leaves it out for some, and shows those.
  [undefined, false],
])('visibility %s', (_sInitialVisibility, covered) => {
  const entry = toEntry(record({ _sInitialVisibility, _aPreviewContent: { screenshot: { ...screenshot, _sFile220Sfw: 'sfw.webp' } } }))!;
  expect(entry.covered).toBe(covered);
  expect(entry.blurred).toBe(`${PICTURES}/sfw.webp`);
});

test('pictures come in different sizes', () => {
  const pictures = (shot: object) => {
    const { picture, large } = toEntry(record({ _aPreviewContent: { screenshot: { _sBaseUrl: PICTURES, ...shot } } }))!;
    return [picture, large];
  };
  expect(pictures({ _sFile220: 's' })).toEqual([`${PICTURES}/s`, `${PICTURES}/s`]);
  expect(pictures({ _sFile: 'o' })).toEqual([`${PICTURES}/o`, `${PICTURES}/o`]);
  expect(pictures({})).toEqual([null, null]);
});

test('sections have their own facts', () => {
  expect(toEntry(record({ _sModelName: 'Wip', _sSingularTitle: 'WiP', _sDevelopmentState: 'On Hold', _iCompletionPercentage: 40 }))).toMatchObject({
    kind: 'WiP', state: 'On Hold', progress: 40,
  });
  expect(toEntry(record({ _sModelName: 'Request', _sResolution: 'Open', _nBounty: '150' }))).toMatchObject({ state: 'Open', bounty: 150 });
  expect(toEntry(record({ _sModelName: 'Question', _sState: 'Solved' }))!.state).toBe('Solved');
  expect(toEntry(record({ _sModelName: 'Collection', _nItemCount: 3 }))!.items).toBe(3);
  expect(toEntry(record({ _sModelName: 'Sound', _aPreviewContent: { audio: { _sUrl: 'https://files.gamebanana.com/a.ogg' } } }))!.audio)
    .toBe('https://files.gamebanana.com/a.ogg');
});

test('the game is read from its address when it has no id', () => {
  expect(toEntry(record({ _aGame: { _sName: 'G', _sProfileUrl: `${SITE}/games/24145` } }))!.game!.id).toBe(24145);
  expect(toEntry(record({ _aGame: { _idRow: '6498', _sName: 'G', _sProfileUrl: `${SITE}/games/6498` } }))!.game!.id).toBe(6498);
  expect(toEntry(record({ _aGame: { _sName: 'G' } }))!.game).toBeNull();
});

test('games, studios and clubs show their banner and icon', () => {
  const identity = { _sBannerUrl: 'https://optimg.gamebanana.com/b.png', _sIconUrl: 'https://images.gamebanana.com/i.png' };
  expect(toEntry({ ...record({ _aPreviewContent: { identity } }), _sModelName: undefined }, 'Studio')).toMatchObject({
    model: 'Studio', banner: identity._sBannerUrl, icon: identity._sIconUrl,
  });
});

test('a latest reply', () => {
  const reply = toReply({
    _aSubmission: record(),
    _aPost: { _idRow: 8, _tsDateAdded: 50, _sText: '<p>Nice <b>work</b></p><script>x</script>', _aPoster: { _sName: 'Kim' } },
  })!;
  expect(reply).toMatchObject({ key: 8, who: 'Kim', said: 'Nice work', at: 50, avatar: '' });
  expect(reply.entry.id).toBe(5);
  expect(toReply({ _aPost: {} })).toBeNull();
});

test.each(['static/img/defaults/guild.png', 'img/banners/games/_.gif'])("GameBanana's stand-in %s counts as no picture", (path) => {
  const standIn = `https://images.gamebanana.com/${path}`;
  const entry = toEntry(record({ _aSubmitter: { _sName: 'Sam', _sAvatarUrl: standIn }, _aPreviewContent: { identity: { _sBannerUrl: standIn, _sIconUrl: standIn } } }))!;
  expect(entry).toMatchObject({ avatar: '', banner: '', icon: '' });
});

test('so does the one of a whole section', () => {
  const screenshot = { _sBaseUrl: 'https://images.gamebanana.com/static/img/DefaultEmbeddables', _sFile: 'Poll.jpg', _sFile220: 'Poll_220.jpg' };
  expect(toEntry(record({ _aPreviewContent: { screenshot } }))!).toMatchObject({ picture: null, large: null });
});

test.each([
  ['<K.Samuels', '<K.Samuels'],
  ['<K.Samuels>', '<K.Samuels>'],
  ['I <3 mods & maps', 'I <3 mods & maps'],
  ['a < b &amp; c', 'a < b & c'],
  ['<Sam &amp; Max', '<Sam & Max'],
  ['Tom &amp; <b>Jerry</b>', 'Tom & Jerry'],
])('the name %s is shown whole', (given, shown) => {
  expect(toEntry(record({ _sName: given }))!.name).toBe(shown);
});

test('what something was featured as, the best first', () => {
  const featurings = [{ _sFeatureGroup: '3day', _sTitle: 'Best of the Banana' }, { _sFeatureGroup: 'yesterday', _sTitle: 'Best of Yesterday' }, { _sTitle: '' }];
  expect(toEntry(record({ _aFeaturings: featurings }))!.awards).toEqual(['Best of the Banana', 'Best of Yesterday']);
  expect(toEntry(record())!.awards).toEqual([]);
});
