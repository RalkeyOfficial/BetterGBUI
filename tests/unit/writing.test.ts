import { afterEach, expect, test, vi } from 'vitest';
import { commentOf } from '../fixtures/posts';
import { toComment } from '../../src/api/comments';
import * as writing from '../../src/api/writing';
import { json, stubFetch } from './fetch';

afterEach(() => vi.unstubAllGlobals());

/** What was sent, as in `POST Post/7 {"a":1}`. */
async function sent<T>(answers: Record<string, unknown>, act: () => Promise<T>): Promise<[string[], T]> {
  const fetch = stubFetch(Object.fromEntries(Object.entries(answers).map(([path, answer]) => [path, json(answer)])));
  const result = await act();
  return [fetch.mock.calls.map(([url, init]) => [init?.method ?? 'GET', url.split('/apiv13/')[1], init?.body].filter(Boolean).join(' ')), result];
}
const said = { text: '<p>Hi <a href="/members/5" data-type="mention" data-id="5">@Five</a></p>', pictures: [{ file: 'a.png', url: 'https://x.example/a.png', raw: { _sFile: 'a.png' } }] };
const BODY = '"_sText":"<p>Hi <a href=\\"/members/5\\" data-type=\\"mention\\" data-id=\\"5\\">@Five</a></p>","_aImages":[{"_sFile":"a.png"}],"_aImageFiles":["a.png"],"_aMentionedMemberRowIds":["5"]';

test('a comment and a reply go with their pictures and who they mention', async () => {
  const [calls, comment] = await sent({ 'Mod/7/Post/Add': { _aPost: commentOf(9) } }, () => writing.addComment('Mod', 7, said));
  expect(calls).toEqual([`POST Mod/7/Post/Add {${BODY}}`]);
  expect(comment).toMatchObject({ key: 9, by: { name: 'Maker 9' } });
  expect((await sent({ 'Post/9': { _aPost: commentOf(10) } }, () => writing.addReply(9, said)))[0]).toEqual([`POST Post/9 {${BODY}}`]);
});

test('an edit sends the whole comment back, and keeps what the answer leaves out', async () => {
  const comment = toComment(commentOf(9, { _nReplyCount: 2, _sText: 'old' }))!;
  const [calls, edited] = await sent({ 'Post/9': { _aPost: { _sText: '<p>new</p>', _tsDateModified: 5 } } }, () => writing.editComment(comment, said));
  expect(calls[0]).toMatch(/^PATCH Post\/9 \{"_idRow":9,/);
  expect(calls[0]).toContain(BODY.slice(0, 30));
  expect(edited).toMatchObject({ key: 9, text: '<p>new</p>', edited: true, replies: 2, by: { name: 'Maker 9' } });
});

test('removing one\'s own comment, and taking that back', async () => {
  const comment = toComment(commentOf(9))!;
  const trashed = { _nStatus: '3', _aTrashNotice: { _bIsTrashedByOwner: true } };
  const [calls, gone] = await sent({ 'Post/9': { _aPost: trashed } }, () => writing.removeComment(comment));
  expect(calls[0]).toMatch(/^DELETE Post\/9 \{"action":"trash","post":\{"_idRow":9,/);
  expect(gone).toMatchObject({ gone: true });
  expect((await sent({ 'Post/9/Untrash': { _aPost: { _nStatus: '0' } } }, () => writing.restoreComment(comment)))[1]).toMatchObject({ gone: false });
});

test('a removal without anything left to show still counts', async () => {
  const [, gone] = await sent({ 'Post/9': { _aPost: { _nStatus: '3' } } }, () => writing.removeComment(toComment(commentOf(9))!));
  expect(gone).toMatchObject({ key: 9, gone: true, text: '' });
});

test('stamps', async () => {
  const all = [{ _idRow: 1, _sTitle: 'Agree', _sCategory: 'positive' }, { _idRow: 2, _sTitle: 'Cookie', _sCategory: 'positive', _sUnlockName: 'cookie' }, { _idRow: 3, _sTitle: 'Fail', _sCategory: 'negative', _sUnlockName: 'fail' }];
  const [, stamps] = await sent({ 'Util/Config/Stamps': all, 'Post/9/AccessorStamps': ['1'] }, () => writing.loadStamps(9, ['cookie']));
  expect(stamps).toEqual([
    { id: '1', name: 'Agree', category: 'positive', locked: false, on: true },
    { id: '2', name: 'Cookie', category: 'positive', locked: false, on: false },
    { id: '3', name: 'Fail', category: 'negative', locked: true, on: false },
  ]);
  expect(await sent({ 'Post/9/Stamp': { _aStamps: [{ _sTitle: 'Agree', _sCategory: 'positive', _nCount: 1 }] } }, () => writing.saveStamps(9, ['1', '2']))).toEqual([
    ['PATCH Post/9/Stamp {"_aStampIds":["1","2"]}'],
    [{ name: 'Agree', category: 'positive', count: 1 }],
  ]);
});

test.each([
  ['pin', true, 'PATCH Post/9/Pin'], ['pin', false, 'DELETE Post/9/Pin'],
  ['answer', true, 'PATCH Post/9/TopAnswer'], ['answer', false, 'DELETE Post/9/TopAnswer'],
  ['example', true, 'PATCH Post/9/Exemplify'], ['example', false, 'PATCH Post/9/Unexemplify'],
] as const)('mark %s %s', async (mark, on, call) => {
  const path = call.split(' ')[1]!;
  const [calls, comment] = await sent({ [path]: { _aPost: { _iPinLevel: on ? 3 : 0 } } }, () => writing.setMark(toComment(commentOf(9))!, mark, on));
  expect(calls).toEqual([call]);
  expect(comment.mark).toBe(on ? 'pinned' : '');
});

test('a picture goes as a file', async () => {
  const fetch = stubFetch({ 'Post/ImageUpload': json({ _sFile: 'b.png', _sBaseUrl: 'https://images.gamebanana.com/img/ss/posts' }) });
  const picture = await writing.uploadPicture(new File(['x'], 'mine.png', { type: 'image/png' }));
  expect(picture).toMatchObject({ file: 'b.png', url: 'https://images.gamebanana.com/img/ss/posts/b.png', raw: { _sFile: 'b.png' } });
  const init = fetch.mock.calls[0]![1]!;
  expect([init.method, (init.body as FormData).get('image')]).toEqual(['POST', expect.any(File)]);
  expect(init.headers).toBeUndefined();
});

test('members to mention', async () => {
  const [calls, found] = await sent({ 'DirectMessage/RecipientSearch': { _aRecords: [{ _idRow: 5, _sName: 'Five &amp; co' }, {}] } }, () => writing.findMembers('fi ve'));
  expect(calls).toEqual(['GET DirectMessage/RecipientSearch?_sUsername=fi+ve&_bMinimalResponse=true']);
  expect(found).toEqual([{ id: 5, name: 'Five & co' }]);
});
