import { afterEach, expect, test, vi } from 'vitest';
import { addTodo, addUpdate, editTodo, editUpdate, emptyUpdate, filesOf, formOf, formOfTodo, loadFileChoices, removeTodo, type TodoForm, toggleTodo } from '../../src/api/logs';
import { toTodo, toUpdate } from '../../src/api/postLists';
import { json, stubFetch } from './fetch';

afterEach(() => vi.unstubAllGlobals());

/** What was sent, each as its method, path and body, and what came back. */
async function sent<T>(answers: Record<string, unknown>, act: () => Promise<T>): Promise<[unknown[][], T]> {
  const fetch = stubFetch(Object.fromEntries(Object.entries(answers).map(([path, answer]) => [path, json(answer)])));
  const result = await act();
  return [fetch.mock.calls.map(([url, init]) => [init?.method ?? 'GET', url.split('/apiv13/')[1], ...(init?.body ? [JSON.parse(String(init.body))] : [])]), result];
}

/** An older update, with what our editor does not know and a file that is gone. */
const RECORD = {
  _idRow: 5,
  _sName: 'Big &amp; small',
  _sVersion: '2.0',
  _tsDateAdded: 9,
  _sText: '<p>Hi &nbsp;</p><iframe src="https://example.com/x"></iframe>',
  _aChangeLog: [{ text: 'Fixed &amp; done', cat: '-' }, { text: 'More', cat: 'Bugfix' }],
  _aFileRowIds: [1941225],
  _aFiles: [],
  _bIsSignificant: false,
  _aAccess: { Update_Edit: true, Update_Trash: true },
  _nUnknown: 3,
};

test('a new update only has what was filled in', async () => {
  expect((await sent({ 'Mod/7/Update': {} }, () => addUpdate('Mod', 7, emptyUpdate())))[0]).toEqual([['POST', 'Mod/7/Update', { _aChangeLog: [], _aFileRowIds: [], _bIsSignificant: true }]]);
  const form = { title: 'Big', version: '2.0', changes: [{ kind: 'Bugfix', text: 'Fixed' }, { kind: 'Tweak', text: ' ' }, { kind: '', text: 'More' }], text: '<p>Hi</p>', files: [3], significant: false };
  expect((await sent({ 'Mod/7/Update': {} }, () => addUpdate('Mod', 7, form)))[0]).toEqual([
    ['POST', 'Mod/7/Update', { _sName: 'Big', _sVersion: '2.0', _sText: '<p>Hi</p>', _aChangeLog: [{ cat: 'Bugfix', text: 'Fixed' }, { cat: '', text: 'More' }], _aFileRowIds: [3], _bIsSignificant: false }],
  ]);
});

test('the form of an update holds it as it was written', () => {
  const form = formOf(toUpdate(RECORD)!);
  expect(form).toEqual({
    title: 'Big &amp; small',
    version: '2.0',
    changes: [{ kind: '-', text: 'Fixed &amp; done' }, { kind: 'Bugfix', text: 'More' }],
    text: RECORD._sText,
    files: [1941225],
    significant: false,
  });
  // Changing the form leaves the update as it was.
  form.files.push(1);
  expect(RECORD._aFileRowIds).toEqual([1941225]);
  expect(formOf(toUpdate({ _idRow: 4 })!)).toEqual({ ...emptyUpdate(), significant: false });
});

test('the files of an update have a name, also when GameBanana does not say it', () => {
  const update = (more: object) => toUpdate({ ...RECORD, _aFileRowIds: [1, 2], ...more })!;
  expect(filesOf(update({ _aFiles: [{ _idRow: 2, _sFile: 'b.zip' }, { _idRow: 1, _sFile: 'a &amp; b.zip' }] }))).toEqual([{ id: 1, name: 'a & b.zip' }, { id: 2, name: 'b.zip' }]);
  expect(filesOf(update({ _aFiles: null }))).toEqual([{ id: 1, name: 'File 1' }, { id: 2, name: 'File 2' }]);
  expect(filesOf(update({ _aFileRowIds: undefined }))).toEqual([]);
  expect(filesOf(update({ _aFiles: [{ _idRow: 1, _sFile: 'a.zip' }], _aFileRowIds: [1] }), [1, 3])).toEqual([{ id: 1, name: 'a.zip' }, { id: 3, name: 'File 3' }]);
});

test('a changed update goes back whole, with only what was changed', async () => {
  const update = toUpdate(RECORD)!;
  const [requests, result] = await sent({ 'Update/5': {} }, () => editUpdate(update, { ...formOf(update), version: '2.1' }));
  expect(requests).toEqual([['PATCH', 'Update/5', { ...RECORD, _sVersion: '2.1' }]]);
  expect(result).toMatchObject({ key: 5, version: '2.1', mayEdit: true, raw: { ...RECORD, _sVersion: '2.1' } });
});

test('a title that was there and is emptied is sent empty, one that never was stays away', async () => {
  const update = toUpdate(RECORD)!;
  const [emptied] = await sent({ 'Update/5': {} }, () => editUpdate(update, { ...formOf(update), title: '' }));
  expect(emptied[0]![2]).toEqual({ ...RECORD, _sName: '' });
  const { _sName, ...nameless } = RECORD;
  const other = toUpdate(nameless)!;
  const [without] = await sent({ 'Update/5': {} }, () => editUpdate(other, formOf(other)));
  expect(without[0]![2]).toEqual(nameless);
});

test('what GameBanana says about a changed update counts', async () => {
  const update = toUpdate(RECORD)!;
  const [, result] = await sent({ 'Update/5': { _aUpdate: { _sVersion: '3.0', _aFiles: [{ _sFile: 'a.7z' }] } } }, () => editUpdate(update, { ...formOf(update), title: 'New' }));
  expect(result).toMatchObject({ name: 'New', version: '3.0', files: ['a.7z'], mayEdit: true, raw: { _nUnknown: 3, _sName: 'New', _sVersion: '3.0' } });
});

test('the files of a post to choose from', async () => {
  const [requests, files] = await sent({ 'Mod/7/Files': [{ _idRow: 2, _sFile: 'a.7z', _sVersion: '1.2', _tsDateAdded: 9, _bIsArchived: false }, { _idRow: 1, _sFile: 'old.zip', _bIsArchived: true }, {}] }, () =>
    loadFileChoices('Mod', 7),
  );
  expect(requests).toEqual([['GET', 'Mod/7/Files']]);
  expect(files).toEqual([
    { id: 2, name: 'a.7z', version: '1.2', archived: false, added: 9 },
    { id: 1, name: 'old.zip', version: '', archived: true, added: 0 },
  ]);
});

const TODO = { _idRow: 3, _sText: 'Add &amp; test', _nPriority: '2', _sPriority: 'Normal', _bIsComplete: false, _nCompletion: 40, _bIsSticky: true, _sColor: '#00b8e6', _dsDeadline: '2027-01-31', _aAccess: { Todo_Edit: true, Todo_Trash: true }, _nUnknown: 3 };
const formFor = (record: object, more: Partial<TodoForm> = {}): TodoForm => ({ ...formOfTodo(toTodo(record)!), ...more });

test('a new todo', async () => {
  expect((await sent({ 'Mod/7/Todo/Add': {} }, () => addTodo('Mod', 7, 'Do it', 2)))[0]).toEqual([['POST', 'Mod/7/Todo/Add', { _nCompletion: 0, _nPriority: 2, _sText: 'Do it' }]]);
});

test('a todo changed without Todos+ leaves what comes with it alone', async () => {
  const [requests, result] = await sent({ 'Todo/3': {} }, () => editTodo(toTodo(TODO)!, formFor(TODO, { level: 3, percent: 60, color: '', deadline: '', sticky: false }), false));
  const { _sColor, _dsDeadline, _bIsSticky, ...others } = TODO;
  // The text was not touched, so it goes back as GameBanana gave it.
  expect(requests).toEqual([['PATCH', 'Todo/3', { ...others, _nPriority: 3, _nCompletion: 60 }]]);
  expect(result).toMatchObject({ text: 'Add & test', priority: 'High', level: 3, percent: 60, color: '#00b8e6', deadline: '2027-01-31', sticky: true, mayEdit: true });
});

test('a todo changed with Todos+', async () => {
  const [requests, result] = await sent({ 'Todo/3': {} }, () => editTodo(toTodo(TODO)!, formFor(TODO, { text: 'Test it', level: 1, color: '', deadline: '2027-02-01', sticky: false }), true));
  expect(requests).toEqual([['PATCH', 'Todo/3', { ...TODO, _sText: 'Test it', _nPriority: 1, _sColor: '', _dsDeadline: '2027-02-01', _bIsSticky: false }]]);
  expect(result).toMatchObject({ text: 'Test it', priority: 'Low', level: 1, color: '', deadline: '2027-02-01', sticky: false, raw: { _nUnknown: 3 } });
});

test('a text that looks like a tag goes into the form and back', async () => {
  const keys = { _idRow: 3, _sText: '<Shift> key', _nPriority: '2', _nCompletion: 0 };
  expect(formFor(keys).text).toBe('<Shift> key');
  const body = async (more: Partial<TodoForm>) => ((await sent({ 'Todo/3': {} }, () => editTodo(toTodo(keys)!, formFor(keys, more), false)))[0][0]![2] as any)._sText;
  expect(await body({ level: 3 })).toBe('<Shift> key');
  // This is how it reads on the page already.
  expect(await body({ text: toTodo(keys)!.text })).toBe('key');
});

test('a color or deadline that never was and is still empty stays away, and one we cannot read stays', async () => {
  const plain = { _idRow: 3, _sText: 'Do it', _nPriority: '2', _nCompletion: 0 };
  expect((await sent({ 'Todo/3': {} }, () => editTodo(toTodo(plain)!, formFor(plain), true)))[0][0]![2]).toEqual({ ...plain, _nPriority: 2, _bIsSticky: false });
  const odd = { ...plain, _sColor: 'red', _dsDeadline: '2027-01-31 12:00:00' };
  expect((await sent({ 'Todo/3': {} }, () => editTodo(toTodo(odd)!, formFor(odd), true)))[0][0]![2]).toEqual({ ...odd, _nPriority: 2, _bIsSticky: false });
});

test('what GameBanana says about a changed todo counts', async () => {
  const [, result] = await sent({ 'Todo/3': { _sPriority: 'Urgent', _nCompletion: 100 } }, () => editTodo(toTodo(TODO)!, formFor(TODO, { level: 3 }), true));
  expect(result).toMatchObject({ priority: 'Urgent', level: 3, percent: 100, color: '#00b8e6' });
});

test('ticking a todo and back', async () => {
  const [requests, ticked] = await sent({ 'Todo/3/Toggle': {} }, () => toggleTodo(toTodo(TODO)!));
  expect(requests).toEqual([['PATCH', 'Todo/3/Toggle']]);
  expect(ticked).toMatchObject({ key: 3, done: true, percent: 40, color: '#00b8e6' });
  expect((await sent({ 'Todo/3/Toggle': {} }, () => toggleTodo(ticked)))[1].done).toBe(false);
  expect((await sent({ 'Todo/3/Toggle': { _bIsComplete: false, _nCompletion: 100 } }, () => toggleTodo(toTodo(TODO)!)))[1]).toMatchObject({ done: false, percent: 100 });
});

test('removing a todo', async () => {
  expect((await sent({ 'Todo/3': {} }, () => removeTodo(toTodo(TODO)!)))[0]).toEqual([['DELETE', 'Todo/3']]);
});
