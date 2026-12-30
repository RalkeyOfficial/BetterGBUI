import { afterEach, expect, test, vi } from 'vitest';
import { commentOf, maker } from '../fixtures/posts';
import { commentList, loadStampers, replyList, translateComment } from '../../src/api/comments';
import { json, stubFetch } from './fetch';

afterEach(() => vi.unstubAllGlobals());

const answer = (records: unknown[]) => json({ _aMetadata: { _nRecordCount: 40, _bIsComplete: false }, _aRecords: records });
const first = async (more: object) => {
  stubFetch({ 'Mod/1/Posts': answer([commentOf(9, more)]) });
  return (await commentList('Mod', 1, 'popular')(1)).items[0];
};

test('a comment', async () => {
  const fetch = stubFetch({
    'Mod/1/Posts': answer([
      commentOf(9, {
        _tsDateAdded: 5, _tsDateModified: 8, _aLabels: ['Submitter'], _nReplyCount: 2, _sLang: 'es',
        _aStamps: [{ _sTitle: 'That&#039;s good', _sCategory: 'positive', _nCount: 3 }, { _sTitle: 'Odd', _sCategory: 'else', _nCount: 1 }],
        _aPreviewContent: { screenshots: [{ _sBaseUrl: 'https://images.gamebanana.com/img/ss/posts', _sFile: 'a.png', _sFile220: 'a_220.webp' }] },
        _aAccess: { Post_Reply: true, Post_Edit: false },
      }),
    ]),
  });
  const page = await commentList('Mod', 1, 'newest')(2);
  expect(page).toMatchObject({ total: 40, done: false });
  expect(page.items[0]).toMatchObject({
    key: 9, by: { name: 'Maker 9' }, at: 5, edited: true, mark: '', labels: ['Submitter'], replies: 2, language: 'es', gone: false,
    stamps: [{ name: "That's good", category: 'positive', count: 3 }, { name: 'Odd', category: 'neutral', count: 1 }],
    pictures: [{ small: 'https://images.gamebanana.com/img/ss/posts/a_220.webp', full: 'https://images.gamebanana.com/img/ss/posts/a.png' }],
    can: { Post_Reply: true, Post_Edit: false },
  });
  expect(String(fetch.mock.calls[0]![0])).toMatch(/Mod\/1\/Posts\?_nPage=2&_nPerpage=15&_sSort=newest$/);
});

test.each([[4, 'staff'], [3, 'pinned'], [2, 'answer'], [1, 'example'], ['3', 'pinned'], [0, '']])('pin level %s', async (level, mark) => {
  expect((await first({ _iPinLevel: level }))!.mark).toBe(mark);
});

test('a removed comment stays only when something hangs on it', async () => {
  const trashed = { _nStatus: '3', _aPoster: undefined, _sText: '[trashed]' };
  expect(await first(trashed)).toBeUndefined();
  expect(await first({ ...trashed, _nReplyCount: 2 })).toMatchObject({ gone: true, by: null, text: '', notice: null });
  const notice = { _aTrasher: maker(3), _bIsTrashedByOwner: false, _aRuleViolated: { _sId: 'spam', _sCode: 'S1' }, _sDetails: '<p>Ads</p>' };
  expect(await first({ _nStatus: 3, _aTrashNotice: notice })).toMatchObject({ gone: true, by: { name: 'Maker 9' }, text: '<p>Comment 9</p>', notice: { by: { name: 'Maker 3' }, rule: { id: 'spam', code: 'S1' }, why: '<p>Ads</p>' } });
});

test('replies, who placed stamps, and a translation', async () => {
  const fetch = stubFetch({
    'Post/9/Posts': answer([commentOf(10)]),
    'Post/9/Stamps': json([{ _sTitle: 'Agree', _sCategory: 'positive', _nCount: 2, _aStampers: ['<a href="https://gamebanana.com/members/1">One</a>', 7] }, null]),
    'Post/9/Translation': json({ _sText: '<p>Hello</p>' }),
  });
  expect((await replyList(9)(1)).items.map((c) => c.key)).toEqual([10]);
  expect(await loadStampers(9)).toEqual([{ name: 'Agree', category: 'positive', count: 2, people: ['<a href="https://gamebanana.com/members/1">One</a>'] }]);
  expect(await translateComment(9, 'en')).toBe('<p>Hello</p>');
  expect([fetch.mock.calls[2]![1]!.method, fetch.mock.calls[2]![1]!.body]).toEqual(['POST', '{"_sTargetLanguage":"en"}']);
});
