import { afterEach, expect, test, vi } from 'vitest';
import { record } from '../fixtures/lists';
import { bare, fullMod, maker } from '../fixtures/posts';
import { toPost } from '../../src/api/post';
import { collectionList, issueList, moreAround, personList, prizeList, todoList, toTodo, toUpdate, updateList, voteList } from '../../src/api/postLists';
import { json, stubFetch } from './fetch';

afterEach(() => vi.unstubAllGlobals());

const answer = (records: unknown[], total = records.length) => json({ _aMetadata: { _nRecordCount: total, _bIsComplete: total === records.length }, _aRecords: records });

test('updates', async () => {
  const fetch = stubFetch({
    'Mod/1/Updates': answer([
      { _idRow: 5, _sName: 'Big one', _sVersion: '2.0', _tsDateAdded: 9, _sText: '<p>Hi</p>', _aChangeLog: [{ text: 'Fixed it', cat: 'Bugfix' }, { text: 'More', cat: '-' }, { text: '' }], _aFiles: [{ _sFile: 'a.zip' }] },
      { _idRow: 4 },
      { _sText: 'no number' },
    ], 12),
  });
  expect(await updateList('Mod', 1)(2)).toMatchObject({
    total: 12,
    items: [
      { key: 5, name: 'Big one', version: '2.0', at: 9, text: '<p>Hi</p>', changes: [{ kind: 'Bugfix', text: 'Fixed it' }, { kind: '', text: 'More' }], files: ['a.zip'] },
      { key: 4, name: '', version: '', changes: [], files: [] },
    ],
  });
  expect(String(fetch.mock.calls[0]![0])).toMatch(/_nPage=2/);
});

test('todos and issues', async () => {
  stubFetch({
    'Mod/1/Todos': answer([{ _idRow: 1, _sText: 'Add &amp; test', _sPriority: 'High', _nCompletion: 40, _bIsComplete: false }]),
    'Mod/1/Issues': answer([{ _idRow: 3, _sText: '<p>It broke</p>', _sState: 'open', _bIsSticky: true, _tsDateAdded: 5, _aSubmitter: { _idRow: 0, _sName: 'someone@example.com' }, _aAccess: { Issue_Edit: true } }]),
  });
  expect((await todoList('Mod', 1)(1)).items).toEqual([
    { key: 1, text: 'Add & test', priority: 'High', level: 2, percent: 40, done: false, deadline: '', color: '', sticky: false, mayEdit: false, mayTrash: false, raw: expect.any(Object) },
  ]);
  const [issue] = (await issueList('Mod', 1)(1)).items;
  // GameBanana gives the email address of who reported an issue before there were members.
  expect(issue).toMatchObject({ key: 3, text: '<p>It broke</p>', open: true, by: 'someone', at: 5, mayEdit: true, raw: expect.any(Object) });
  expect(JSON.stringify(issue)).not.toContain('example.com');
});

test('what may be changed of an update or a todo, and what a todo was given', () => {
  const update = { _idRow: 5, _aAccess: { Update_Edit: true, Update_Trash: false }, _sMore: 'kept' };
  expect(toUpdate(update)).toMatchObject({ mayEdit: true, mayTrash: false, raw: update });
  expect(toUpdate({ _idRow: 5, _aAccess: { Update_Trash: true } })).toMatchObject({ mayEdit: false, mayTrash: true });

  const todo = { _idRow: 3, _nPriority: '3', _dsDeadline: '2027-01-31', _sColor: '#00b8e6', _bIsSticky: true, _aAccess: { Todo_Edit: true, Todo_Trash: false } };
  expect(toTodo(todo)).toMatchObject({ level: 3, deadline: '2027-01-31', color: '#00b8e6', sticky: true, mayEdit: true, mayTrash: false, raw: todo });
  expect(toTodo({ _idRow: 3, _nPriority: 1, _dsDeadline: 'soon', _sColor: 'red;x:y', _aAccess: { Todo_Trash: true } })).toMatchObject({ level: 1, deadline: '', color: '', mayEdit: false, mayTrash: true });
  expect(toTodo({ _sText: 'no number' })).toBeNull();
});

test('issues that are turned off are an answer, anything else that goes wrong is not', async () => {
  const no = (code: string) => json({ _sErrorCode: code, _sErrorMessage: 'No' }, 400);
  stubFetch({ 'Mod/1/Issues': no('ISSUES_DISABLED'), 'Mod/2/Issues': no('OTHER') });
  expect(await issueList('Mod', 1)(1)).toEqual({ items: [], total: 0, done: true, off: true });
  await expect(issueList('Mod', 2)(1)).rejects.toMatchObject({ code: 'OTHER' });
});

test('people', async () => {
  stubFetch({
    'Mod/1/Likes': answer([{ _aSubmitter: maker(2), _tsDateAdded: 5 }, { _aSubmitter: maker(2), _tsDateAdded: 6 }, {}]),
    'Mod/1/Subscribers': answer([{ _idRow: 1, _aSubscriber: maker(3), _tsDateAdded: 5 }]),
    'Mod/1/Thanks': answer([{ _aSubmitter: maker(4), _nAmount: 50, _tsDateAdded: 5 }]),
    'Mod/1/Collections': answer([record('Collection', 7), { _bIsPrivate: true }, { _bIsPrivate: true }]),
  });
  expect((await personList('Mod', 1, 'likes')(1)).items.map((p) => [p.who!.name, p.at])).toEqual([['Maker 2', 5], ['Maker 2', 6]]);
  expect((await personList('Mod', 1, 'subscribers')(1)).items[0]).toMatchObject({ who: { name: 'Maker 3' } });
  expect((await personList('Mod', 1, 'thankers')(1)).items[0]).toMatchObject({ who: { name: 'Maker 4' }, points: 50 });
  expect((await collectionList('Mod', 1)(1)).items.map((c) => c.entry?.name ?? 'private')).toEqual(['Collection 7', 'private', 'private']);
});

test('votes, ratings and prizes', async () => {
  stubFetch({
    'Poll/1/Votes': answer([{ _iChoice: 1, _bIsAnonymous: false, _aVoter: maker(2) }, { _iChoice: 0, _bIsAnonymous: true }, { _iChoice: 0, _bIsAnonymous: true }]),
    'Idea/1/Ratings': answer([{ _iRating: -2, _aRater: maker(2), _tsDateAdded: 3 }]),
    'Jam/1/Bounty/Recipients': answer([{ _nAmount: 65535, _sReason: '1st', _tsDateAdded: 3, _aRecipient: maker(2), _aEntries: [record('Mod', 8)] }]),
  });
  expect((await voteList('Poll', 1)(1)).items.map((v) => [v.who?.name, v.choice])).toEqual([['Maker 2', 1], [undefined, 0], [undefined, 0]]);
  expect((await voteList('Idea', 1)(1)).items).toMatchObject([{ who: { name: 'Maker 2' }, choice: -2 }]);
  expect((await prizeList('Jam', 1)(1)).items).toMatchObject([{ who: { name: 'Maker 2' }, points: 65535, why: '1st', entries: [{ name: 'Mod 8' }] }]);
});

test('more around a post', async () => {
  const fetch = stubFetch({
    'Mod/Index': answer([record('Mod', 1), record('Mod', 2), record('Mod', 3)]),
    'Wip/Index': answer([record('Wip', 1)]),
  });
  const parts = moreAround(toPost(fullMod(1), 'Mod'));
  expect(parts.map((p) => [p.title, p.href, p.most])).toEqual([
    ['More from Maker 7', 'https://gamebanana.com/mods?_aFilters%5BGeneric_Submitter%5D=7', 4],
    ['WiPs from Maker 7', 'https://gamebanana.com/wips?_aFilters%5BGeneric_Submitter%5D=7', 2],
    ['More from Hill Studio', 'https://gamebanana.com/mods?_aFilters%5BGeneric_Studio%5D=3', 4],
    ['More in Sonic', 'http://localhost:17200/mods/cats/20', 4],
  ]);
  // Another post of the same member finds it known, so this one is still in it.
  expect((await parts[0]!.load()).map((e) => e.id)).toEqual([1, 2, 3]);
  expect(parts[0]!.key).toEqual(moreAround(toPost(fullMod(2), 'Mod'))[0]!.key);
  expect(String(fetch.mock.calls[0]![0])).toMatch(/Mod\/Index\?.*Generic_Submitter%5D=7/);
  expect(moreAround(toPost(bare(1), 'Mod'))).toEqual([]);
  expect(moreAround(toPost({ ...bare(1), _aSubmitter: maker(7) }, 'Wip'))).toHaveLength(1);
});
