import type { Locator, Page } from '@playwright/test';
import { FULL, fullMod, ME, pageOf } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, faint, fixture, quiet, test } from './extension';

const ADD = `Mod/${FULL}/Todo/Add`;
const LIST = `Mod/${FULL}/Todos`;
const MAY = 'GameBanana gave no answer, so it may have worked. Check that before you try again.';

const view = (page: Page) => page.locator('bgbui-view');
const log = (page: Page) => view(page).locator('.log-page');
const tab = (page: Page) => view(page).getByRole('navigation', { name: 'This mod' }).getByRole('link', { name: 'Todos' });
const field = (page: Page) => log(page).getByRole('textbox', { name: 'What do you want to do?' });
const rows = (page: Page) => log(page).getByRole('listitem');
/** The todos below the heading "Done". */
const finished = (page: Page) => log(page).locator('h2:text-is("Done") + ul').getByRole('listitem');
const row = (page: Page, text: string) => rows(page).filter({ hasText: text });
const box = (page: Page, text: string) => log(page).getByRole('checkbox', { name: `Done: ${text}`, exact: true });
const pencil = (page: Page, text: string) => log(page).getByRole('button', { name: `Change: ${text}`, exact: true });
const form = (page: Page) => log(page).getByRole('group', { name: 'Change this todo' });
const button = (on: Page | Locator, name: string) => on.getByRole('button', { name, exact: true });
const words = (page: Page) => form(page).getByRole('textbox', { name: 'Todo' });
const slider = (page: Page) => form(page).getByRole('slider', { name: 'How far is it?' });
const sent = (server: FakeSite) => server.hits.filter((h) => h.method !== 'GET').map((h) => [`${h.method} ${h.path}`, ...(h.body ? [JSON.parse(h.body)] : [])]);

const todo = (id: number, more: object = {}): any => ({
  _idRow: id, _sText: `Todo ${id}`, _sPriority: 'Normal', _nPriority: '2', _nCompletion: 0, _bIsComplete: false, _bIsSticky: false, _sColor: '', _dsDeadline: '',
  _aAccess: { Todo_Edit: true, Todo_Trash: true }, _nUnknown: 7, ...more,
});
const HIGH = { _sPriority: 'High', _nPriority: '3' };
const LOW = { _sPriority: 'Low', _nPriority: '1' };
const DONE = { _bIsComplete: true, _nCompletion: 100 };

/** A mod with these todos. What is changed in `all` later is what GameBanana says from then on. */
function has(server: FakeSite, all: any[], rights: object = { Todo_Add: true }): void {
  server.set(`Mod/${FULL}/Config`, { body: { _aAccess: rights } });
  server.set(`Mod/${FULL}/ProfilePage`, () => ({ body: fullMod(FULL, { _nAllTodosCount: all.length, _bHasTodos: all.length > 0 }) }));
  server.set(LIST, (query) => {
    const only = query.get('_bIsComplete');
    const some = all.filter((t) => only === null || String(t._bIsComplete) === only);
    return pageOf(some.length, (n) => some[n - 1], Number(query.get('_nPerpage')))(query);
  });
  for (const one of all)
    server.set(`Todo/${one._idRow}/Toggle`, () => {
      one._bIsComplete = !one._bIsComplete;
      return { body: { _bIsComplete: one._bIsComplete } };
    });
}
const withPlus = (server: FakeSite) => server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _aEnabledUnlocks: ['todosplus'] } });

async function open(page: Page, tabName = 'todos'): Promise<void> {
  await page.goto(`/mods/${tabName}/${FULL}`, { waitUntil: 'commit' });
}
async function change(page: Page, text: string): Promise<void> {
  await pencil(page, text).click();
  await expect(words(page)).toBeFocused();
}
/** A tab that opened meanwhile, and back. */
const visit = (page: Page, name: string) => view(page).getByRole('navigation', { name: 'This mod' }).getByRole('link', { name }).click();

test('a visitor sees what is planned, in order, and can change nothing', async ({ page, server }) => {
  const no = { _aAccess: { Todo_Edit: false, Todo_Trash: false } };
  has(server, [
    todo(1, { ...DONE, ...no }), todo(2, { ...LOW, ...no }), todo(3, { ...no, _nCompletion: 42 }), todo(4, { ...HIGH, ...no }), todo(5, no),
    todo(6, { ...LOW, ...no, _bIsSticky: true, _dsDeadline: '2027-01-31', _sColor: '#00b8e6' }), todo(7, { ...DONE, ...HIGH, ...no, _dsDeadline: '0000-00-00' }),
  ], {});
  await open(page);
  await expect(rows(page)).toHaveText([/Todo 6\s*Before 31 January 2027\s*At the top\s*Low/, /Todo 4\s*High/, /^\s*Todo 3\s*$/, /^\s*Todo 5\s*$/, /Todo 2\s*Low/, /^\s*Todo 7\s*$/, /^\s*Todo 1\s*$/]);
  await expect(finished(page)).toHaveText([/Todo 7/, /Todo 1/]);
  await expect(row(page, 'Todo 6')).toHaveCSS('border-left', '3px solid rgb(0, 184, 230)');
  const bar = log(page).getByRole('img');
  await expect(bar).toHaveCount(1);
  await expect(bar).toHaveAttribute('title', '42%');
  await expect(row(page, 'Todo 3').getByRole('img', { name: '42%' })).toBeVisible();
  await expect(log(page).locator('button, input, a')).toHaveCount(0);
  await expect(log(page)).not.toContainText('Subscribers get');
  await expect(tab(page)).toHaveText('Todos2/7');
});

test('the overview shows a todo without controls', async ({ page, server }) => {
  has(server, [todo(1, { _nCompletion: 40 })]);
  await page.goto(`/mods/${FULL}`, { waitUntil: 'commit' });
  const planned = view(page).locator('section').filter({ has: page.getByRole('heading', { name: 'Still to do' }) });
  await expect(planned.getByRole('img', { name: '40%' })).toBeVisible();
  await expect(planned.locator('button, input')).toHaveCount(0);
});

test('a new todo with Enter, and the next one right after it', async ({ page, server }) => {
  const all = [todo(1), todo(2, DONE)];
  has(server, all);
  await open(page);
  await expect(tab(page)).toHaveText('Todos1/2');
  await expect(log(page)).toContainText('Subscribers get a notification when you complete one.');
  await expect(field(page)).toHaveAttribute('placeholder', 'What do you want to do?');
  await expect(field(page)).toHaveAttribute('maxlength', '200');
  await expect(button(log(page), 'Normal')).toHaveAttribute('aria-pressed', 'true');
  await quiet(server);
  const before = server.count(LIST);

  await field(page).press('Enter');
  await field(page).fill('   ');
  await button(log(page), 'Add').click();
  await expect(field(page)).toBeFocused();
  server.set(ADD, () => void (all.length === 2 && all.push(todo(3))));
  await field(page).fill('  Todo 3 ');
  await field(page).press('Enter');
  await expect(row(page, 'Todo 3')).toBeVisible();
  await expect(field(page)).toHaveValue('');
  await expect(field(page)).toBeFocused();
  await expect(tab(page)).toHaveText('Todos1/3');
  await quiet(server);
  // The list and the number of open ones.
  expect(server.count(LIST)).toBe(before + 2);

  server.set(ADD, () => void (all.length === 3 && all.push(todo(4, HIGH))));
  await page.keyboard.type('Todo 4');
  await button(log(page), 'High').click();
  await button(log(page), 'Add').click();
  await expect(rows(page).first()).toContainText('Todo 4');
  await expect(field(page)).toBeFocused();
  expect(sent(server)).toEqual([
    [`POST ${ADD}`, { _nCompletion: 0, _nPriority: 2, _sText: 'Todo 3' }],
    [`POST ${ADD}`, { _nCompletion: 0, _nPriority: 3, _sText: 'Todo 4' }],
  ]);
});

test('a double click on Add adds one', async ({ page, server }) => {
  has(server, [todo(1)]);
  server.set(ADD, { body: {}, delayMs: 100 });
  await open(page);
  await field(page).fill('Once');
  await button(log(page), 'Add').dblclick();
  await expect(field(page)).toHaveValue('');
  await quiet(server);
  expect(sent(server)).toHaveLength(1);
  await expect(field(page)).toBeFocused();
});

test('the first todo of a post, and deleting the last one', async ({ page, server }) => {
  const all: any[] = [];
  has(server, all);
  await open(page, 'updates');
  await visit(page, 'Overview');
  await expect(tab(page)).toHaveText('Todos');
  await visit(page, 'Todos');
  for (const id of [1, 2]) {
    server.set(ADD, () => void (all.length || all.push(todo(id))));
    await field(page).fill(`Todo ${id}`);
    await field(page).press('Enter');
    await expect(row(page, `Todo ${id}`)).toBeVisible();
    await expect(tab(page)).toHaveText('Todos0/1');

    await change(page, `Todo ${id}`);
    await button(form(page), 'Delete').click();
    expect(server.count(`Todo/${id}`, 'DELETE')).toBe(0);
    all.length = 0;
    await button(form(page), 'Really delete it?').click();
    await expect(rows(page)).toHaveCount(0);
    await expect(tab(page)).toHaveText('Todos');
    await expect(field(page)).toBeFocused();
    await visit(page, 'Overview');
    await expect(view(page).getByRole('region', { name: 'Files' })).toBeVisible();
    await expect(view(page).getByRole('heading', { name: 'Still to do' })).toHaveCount(0);
    await visit(page, 'Todos');
  }
  expect(sent(server).map(([call]) => call)).toEqual([`POST ${ADD}`, 'DELETE Todo/1', `POST ${ADD}`, 'DELETE Todo/2']);
});

test('a refused todo stays in the field, also in a new page', async ({ page, server }) => {
  has(server, [todo(1)]);
  await open(page);
  for (const [reply, said] of [
    [{ status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'Too many todos' } }, 'Too many todos'],
    [{ status: 401 }, 'GameBanana did not accept that. Try again in a moment.'],
  ] as const) {
    server.set(ADD, reply);
    await field(page).fill('Something');
    await field(page).press('Enter');
    await expect(log(page).getByRole('alert')).toHaveText(said);
    await expect(field(page)).toHaveValue('Something');
    await expect(field(page)).toBeFocused();
    await page.reload({ waitUntil: 'commit' });
    await expect(field(page)).toHaveValue('Something');
  }
  await expect(tab(page)).toHaveText('Todos0/1');
});

test('a new todo without an answer is not sent again, and shows when it is there', async ({ page, server }) => {
  const all = [todo(1)];
  has(server, all);
  await open(page);
  server.set(ADD, () => {
    all.push(todo(2));
    return { status: 502 };
  });
  await quiet(server);
  const reply = (query: URLSearchParams) => pageOf(all.length, (n) => all[n - 1], 30)(query);
  server.set(LIST, (query) => ({ ...reply(query), delayMs: 800 }));
  await field(page).fill('Todo 2');
  await field(page).press('Enter');
  await expect(log(page).getByRole('alert')).toHaveText(MAY);
  // Until the list tells whether it is there.
  await expect(button(log(page), 'Add')).toBeDisabled();
  await expect(row(page, 'Todo 2')).toBeVisible();
  await expect(button(log(page), 'Add')).toBeEnabled();
  await expect(field(page)).toHaveValue('Todo 2');
  await expect(tab(page)).toHaveText('Todos0/2');
  await quiet(server);
  expect(sent(server)).toHaveLength(1);
});

test('a todo that is still on its way is not offered again in another tab of the post', async ({ page, server }) => {
  const all = [todo(1)];
  has(server, all);
  await open(page);
  server.set(ADD, { delayMs: 1500, body: {} });
  await field(page).fill('Todo 2');
  await field(page).press('Enter');
  await expect.poll(() => server.count(ADD, 'POST')).toBe(1);
  await visit(page, 'Updates');
  await expect(field(page)).toHaveCount(0);
  await visit(page, 'Todos');
  await expect(button(log(page), 'Add')).toBeDisabled();
  await field(page).press('Enter');
  all.push(todo(2));
  await expect(field(page)).toHaveValue('');
  await expect(button(log(page), 'Add')).toBeEnabled();
  await expect(row(page, 'Todo 2')).toBeVisible();
  await expect(tab(page)).toHaveText('Todos0/2');
  expect(sent(server)).toHaveLength(1);
});

const REFUSED = { status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'Not today' } };
/** From now on the list takes this long, and the number of open ones does not. */
const slow = (server: FakeSite, all: any[], delayMs = 800) => server.set(LIST, (query) => ({ ...pageOf(all.length, (n) => all[n - 1], 30)(query), delayMs: query.has('_bIsComplete') ? 0 : delayMs }));
const listed = (server: FakeSite) => server.hits.filter((h) => h.path === LIST && !h.query.includes('_bIsComplete')).length;
async function awayAndBack(page: Page, server: FakeSite, path: string, method: string): Promise<void> {
  await expect.poll(() => server.count(path, method)).toBe(1);
  await visit(page, 'Updates');
  await expect(log(page).getByText('Update 1', { exact: true })).toBeVisible();
  await visit(page, 'Todos');
}

test('coming back to a new todo without an answer shows that it may have worked', async ({ page, server }) => {
  const all = [todo(1)];
  has(server, all);
  await open(page);
  await quiet(server);
  server.set(ADD, { status: 502, delayMs: 1000 });
  await button(log(page), 'High').click();
  await field(page).fill('Todo 2');
  await field(page).press('Enter');
  await awayAndBack(page, server, ADD, 'POST');
  await expect(field(page)).toHaveValue('Todo 2');
  await expect(button(log(page), 'High')).toHaveAttribute('aria-pressed', 'true');
  slow(server, all);
  await expect(log(page).getByRole('alert')).toHaveText(MAY);
  await expect(button(log(page), 'Add')).toBeDisabled();
  all.push(todo(2));
  await field(page).press('Enter');
  await expect(button(log(page), 'Add')).toBeEnabled();
  await expect(field(page)).toHaveValue('Todo 2');
  await quiet(server);
  expect(sent(server)).toHaveLength(1);
});

test('coming back to a refused todo shows why, until the next try', async ({ page, server }) => {
  const all = [todo(1)];
  has(server, all);
  await open(page);
  server.set(ADD, { ...REFUSED, delayMs: 1000 });
  await field(page).fill('Todo 2');
  await field(page).press('Enter');
  await awayAndBack(page, server, ADD, 'POST');
  await expect(log(page).getByRole('alert')).toHaveText('Not today');
  await expect(field(page)).toHaveValue('Todo 2');
  await expect(button(log(page), 'Add')).toBeEnabled();
  server.set(ADD, () => void (all.length === 1 && all.push(todo(2))));
  await field(page).press('Enter');
  await expect(row(page, 'Todo 2')).toBeVisible();
  await expect(log(page).getByRole('alert')).toHaveCount(0);
  await expect(field(page)).toHaveValue('');
});

test('a tick goes on while someone is elsewhere', async ({ page, server }) => {
  const all = [todo(1), todo(2)];
  has(server, all);
  server.set('Todo/1/Toggle', () => {
    all[0]._bIsComplete = true;
    return { body: { _bIsComplete: true }, delayMs: 1000 };
  });
  await open(page);
  await box(page, 'Todo 1').click();
  await awayAndBack(page, server, 'Todo/1/Toggle', 'PATCH');
  await expect(box(page, 'Todo 1')).toBeChecked();
  await expect(box(page, 'Todo 1')).toBeDisabled();
  await expect(box(page, 'Todo 2')).toBeEnabled();
  await expect(finished(page)).toHaveText([/Todo 1/]);
  await expect(box(page, 'Todo 1')).toBeEnabled();
  await expect(box(page, 'Todo 1')).toBeChecked();
  await expect(tab(page)).toHaveText('Todos1/2');
  await quiet(server);
  expect(sent(server)).toHaveLength(1);
});

test('a tick also goes on when someone leaves the post', async ({ page, server }) => {
  const all = [todo(1), todo(2)];
  has(server, all);
  server.set('Todo/1/Toggle', { status: 502, delayMs: 1500 });
  await open(page);
  await box(page, 'Todo 1').click();
  await view(page).getByRole('navigation', { name: 'Breadcrumbs' }).getByRole('link').first().click();
  await expect(view(page).locator('.post')).toHaveCount(0);
  await page.goBack({ waitUntil: 'commit' });
  await expect(box(page, 'Todo 1')).toBeChecked();
  await expect(box(page, 'Todo 1')).toBeDisabled();
  await expect(row(page, 'Todo 1').getByRole('alert')).toHaveText(MAY);
  await expect(box(page, 'Todo 1')).not.toBeChecked();
  expect(sent(server)).toHaveLength(1);
});

for (const when of ['after coming back', 'while away'])
  test(`a tick that gets no answer ${when} waits for how it is on GameBanana`, async ({ page, server }) => {
    const all = [todo(1), todo(2)];
    has(server, all);
    await open(page);
    await quiet(server);
    server.set('Todo/1/Toggle', { status: 502, delayMs: when === 'while away' ? 300 : 1000 });
    await box(page, 'Todo 1').click();
    if (when === 'while away') {
      await visit(page, 'Updates');
      slow(server, all, 1500);
      const before = listed(server);
      // The list is asked again, although nobody looks at it.
      await expect.poll(() => listed(server)).toBeGreaterThan(before);
      await visit(page, 'Todos');
    } else {
      await awayAndBack(page, server, 'Todo/1/Toggle', 'PATCH');
      slow(server, all);
    }
    await expect(row(page, 'Todo 1').getByRole('alert')).toHaveText(MAY);
    await expect(box(page, 'Todo 1')).toBeDisabled();
    await expect(box(page, 'Todo 1')).toBeChecked();
    await expect(box(page, 'Todo 1')).toBeEnabled();
    await expect(box(page, 'Todo 1')).not.toBeChecked();
    await expect(row(page, 'Todo 1').getByRole('alert')).toHaveText(MAY);
    await quiet(server);
    expect(sent(server)).toHaveLength(1);
    // Coming back joins the request that is under way.
    expect(listed(server)).toBe(2);
  });

test('leaving again while the list is asked does not let go of the box', async ({ page, server }) => {
  const all = [todo(1), todo(2)];
  has(server, all);
  await open(page);
  await quiet(server);
  server.set('Todo/1/Toggle', { status: 502 });
  slow(server, all, 1500);
  await box(page, 'Todo 1').click();
  await expect(row(page, 'Todo 1').getByRole('alert')).toHaveText(MAY);
  await visit(page, 'Updates');
  await expect(log(page).getByText('Update 1', { exact: true })).toBeVisible();
  await visit(page, 'Todos');
  await expect(box(page, 'Todo 1')).toBeDisabled();
  await expect(box(page, 'Todo 1')).toBeEnabled();
  await expect(box(page, 'Todo 1')).not.toBeChecked();
});

test('a change goes on while someone is elsewhere, and a form stays open', async ({ page, server }) => {
  has(server, [todo(1), todo(2)]);
  server.set('Todo/1', { ...REFUSED, delayMs: 1000 });
  await open(page);
  await change(page, 'Todo 1');
  await words(page).fill('Mine');
  await button(form(page), 'Save').click();
  await awayAndBack(page, server, 'Todo/1', 'PATCH');
  await expect(words(page)).toHaveValue('Mine');
  await expect(log(page).locator('[inert]')).toHaveCount(1);
  await expect(form(page).getByRole('alert')).toHaveText('Not today');
  await expect(log(page).locator('[inert]')).toHaveCount(0);
  await expect(words(page)).toHaveValue('Mine');
  // A form that was left open does not take the focus when someone comes back.
  await expect(words(page)).not.toBeFocused();
  await button(form(page), 'Cancel').click();
  await expect(log(page).getByRole('alert')).toHaveCount(0);
  expect(sent(server)).toHaveLength(1);
});

for (const worked of [true, false])
  test(`deleting goes on while someone is elsewhere, ${worked ? 'with' : 'without'} an answer`, async ({ page, server }) => {
    const all = [todo(1), todo(2)];
    has(server, all);
    await open(page);
    await change(page, 'Todo 1');
    server.set('Todo/1', () => {
      all.splice(0, all.length, todo(2));
      return { ...(worked ? { body: {} } : { status: 502 }), delayMs: 1000 };
    });
    await button(form(page), 'Delete').click();
    await button(form(page), 'Really delete it?').click();
    await awayAndBack(page, server, 'Todo/1', 'DELETE');
    await expect(log(page).locator('[inert]')).toHaveCount(1);
    await expect(rows(page)).toHaveText([/Todo 2/]);
    await expect(tab(page)).toHaveText('Todos0/1');
    expect(sent(server)).toHaveLength(1);
  });

const looking = (page: Page) => log(page).getByRole('status').filter({ hasText: 'Looking for newer changes…' });
const THEIRS = { _sText: 'Theirs', _nCompletion: 60 };

test('a todo opens with what someone else changed after the page was loaded', async ({ page, server }) => {
  const all = [todo(1), todo(2)];
  has(server, all);
  await open(page);
  await quiet(server);
  all[0] = { ...all[0], ...THEIRS };
  slow(server, all);
  await pencil(page, 'Todo 1').dblclick();
  await expect(row(page, 'Todo 1').getByRole('status')).toHaveText('Looking for newer changes…');
  await expect(pencil(page, 'Todo 1')).toBeDisabled();
  await expect(box(page, 'Todo 1')).toBeDisabled();
  await expect(box(page, 'Todo 2')).toBeEnabled();
  await expect(words(page)).toHaveValue('Theirs');
  await expect(words(page)).toBeFocused();
  await expect(slider(page)).toHaveValue('60');
  await expect(looking(page)).toHaveCount(0);
  await button(form(page), 'High').click();
  await button(form(page), 'Save').click();
  await expect(form(page)).toHaveCount(0);
  expect(sent(server)).toEqual([['PATCH Todo/1', expect.objectContaining({ ...THEIRS, _nPriority: 3 })]]);
});

test('a todo opens after three seconds without an answer, and a later one still counts', async ({ page, server }) => {
  const all = [todo(1), todo(2)];
  has(server, all);
  await open(page);
  await quiet(server);
  all[0] = { ...all[0], ...THEIRS };
  all[1] = { ...all[1], _sText: 'Theirs too' };
  slow(server, all, 3800);
  const began = Date.now();
  await pencil(page, 'Todo 1').click();
  await expect(words(page)).toBeFocused({ timeout: 6_000 });
  expect(Date.now() - began).toBeGreaterThan(2_900);
  await expect(words(page)).toHaveValue('Todo 1');
  await button(form(page), 'High').click();
  await expect(row(page, 'Theirs too')).toBeVisible();
  await expect(words(page)).toHaveValue('Todo 1');
  await button(form(page), 'Save').click();
  await expect(form(page)).toHaveCount(0);
  expect(sent(server)).toEqual([['PATCH Todo/1', expect.objectContaining({ ...THEIRS, _nPriority: 3 })]]);
});

test('a todo that is gone, or may no longer be changed, does not open', async ({ page, server }) => {
  const all = [todo(1), todo(2), todo(3)];
  has(server, all);
  await open(page);
  await quiet(server);
  all.shift();
  all[0] = { ...all[0], _aAccess: {} };
  await pencil(page, 'Todo 1').click();
  await expect(rows(page)).toHaveText([/Todo 2/, /Todo 3/]);
  await expect(pencil(page, 'Todo 2')).toHaveCount(0);
  all[1] = { ...all[1], _aAccess: {} };
  await pencil(page, 'Todo 3').click();
  await expect(pencil(page, 'Todo 3')).toHaveCount(0);
  await quiet(server);
  await expect(form(page)).toHaveCount(0);
});

test('leaving the tab while it looks for newer changes opens nothing', async ({ page, server }) => {
  const all = [todo(1), todo(2)];
  has(server, all);
  await open(page);
  await quiet(server);
  slow(server, all, 1000);
  await pencil(page, 'Todo 1').click();
  await expect(looking(page)).toBeVisible();
  await visit(page, 'Updates');
  await expect(log(page).getByText('Update 1', { exact: true })).toBeVisible();
  await quiet(server);
  await visit(page, 'Todos');
  await expect(pencil(page, 'Todo 1')).toBeEnabled();
  await expect(form(page)).toHaveCount(0);
});

const visitor = (server: FakeSite, id: number) => server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _idMemberRow: id } });

test('a new todo someone typed is not shown to the next one', async ({ page, server }) => {
  has(server, [todo(1)]);
  await open(page);
  await field(page).fill('Mine');
  visitor(server, ME + 1);
  await page.reload({ waitUntil: 'commit' });
  await expect(field(page)).toHaveValue('');
  await quiet(server);
  await expect(field(page)).toHaveValue('');
  await field(page).fill('Theirs');
  visitor(server, ME);
  await page.reload({ waitUntil: 'commit' });
  await expect(field(page)).toHaveValue('Mine');
});

test('a page that stays open shows nothing of the one who logged out elsewhere', async ({ page, server }) => {
  const all = [todo(1), todo(2), todo(3)];
  has(server, all);
  server.set(ADD, REFUSED);
  server.set('Todo/2/Toggle', { ...REFUSED, delayMs: 300 });
  await open(page);
  await button(log(page), 'High').click();
  await field(page).fill('Mine');
  await field(page).press('Enter');
  await expect(log(page).getByRole('alert')).toHaveText('Not today');
  await box(page, 'Todo 2').click();
  await expect(row(page, 'Todo 2').getByRole('alert')).toHaveText('Not today');
  await change(page, 'Todo 1');
  await words(page).fill('Mine too');

  const other = await page.context().newPage();
  const login = async (id: number) => {
    visitor(server, id);
    await other.goto('/apps/123', { waitUntil: 'commit' });
    await quiet(server);
  };
  await login(ME);
  await login(ME + 1);
  await expect(form(page)).toHaveCount(0);
  await expect(log(page).getByRole('alert')).toHaveCount(0);
  await expect(field(page)).toHaveValue('');
  await expect(button(log(page), 'Normal')).toHaveAttribute('aria-pressed', 'true');

  // The next one may do nothing here.
  server.set(`Mod/${FULL}/Config`, { body: { _aAccess: {} } });
  all.forEach((one) => (one._aAccess = {}));
  await login(ME + 2);
  await expect(rows(page)).toHaveCount(3);
  await expect(log(page).locator('button, input')).toHaveCount(0);

  server.set(`Mod/${FULL}/Config`, { body: { _aAccess: { Todo_Add: true } } });
  all.forEach((one) => (one._aAccess = { Todo_Edit: true }));
  await login(ME);
  await expect(field(page)).toHaveValue('Mine');
  await expect(words(page)).toHaveValue('Mine too');
  await other.close();
});

const controls = (page: Page) => log(page).locator('button, input');

for (const width of [360, 1280])
  test(`a todo can be changed once it is known who is there, at ${width} pixels`, async ({ page, server }) => {
    has(server, [todo(1, { ...HIGH, _nCompletion: 40, _sText: 'A todo with a long text '.repeat(6).trim() }), todo(2, { _aAccess: { Todo_Trash: true } }), todo(3, DONE)]);
    server.set('Todo/3/Toggle', { ...REFUSED, delayMs: 1000 });
    server.set('Member/UiConfig', { body: fixture('Member/UiConfig'), delayMs: 1500 });
    await page.setViewportSize({ width, height: 740 });
    await open(page);
    await expect(rows(page)).toHaveCount(3);
    await expect(controls(page)).toHaveCount(0);
    await expect(rows(page).locator('> .icon')).toHaveCount(3);
    // From the top of the list, because the field for a new one comes above it.
    const places = () => log(page).evaluate((root) => {
      const top = root.querySelector('ul')!.getBoundingClientRect().top;
      return [...root.querySelectorAll('.todo-item, .todo-text, .todo-marks')].map((part) => part.getBoundingClientRect()).map(({ x, y, width, height }) => [x, y - top, width, height]);
    });
    const before = await places();
    await expect(log(page).getByRole('checkbox')).toHaveCount(2);
    await expect(log(page).getByRole('button', { name: /^(Change|Delete): / })).toHaveCount(3);
    expect(await places()).toEqual(before);

    await box(page, 'Todo 3').click();
    await log(page).getByRole('button', { name: /^Change: A todo/ }).click();
    await words(page).fill('Mine');
    await expect(row(page, 'Todo 3').getByRole('alert')).toHaveText('Not today');
    await quiet(server);
    await expect(words(page)).toHaveValue('Mine');
    expect(sent(server)).toHaveLength(1);
  });

test('nothing typed is lost when it was not known at first who is there', async ({ page, server }) => {
  has(server, [todo(1), todo(2)]);
  server.set('Todo/1', REFUSED);
  server.set('Member/UiConfig', { status: 500 });
  await open(page);
  await expect(rows(page)).toHaveCount(2);
  await quiet(server);
  await expect(controls(page)).toHaveCount(0);
  server.set('Member/UiConfig', { body: fixture('Member/UiConfig') });
  await view(page).locator('.post-head').getByRole('button', { name: /^Like/ }).click();
  await change(page, 'Todo 1');
  await words(page).fill('Mine');
  await quiet(server);
  await button(form(page), 'Save').click();
  await expect(form(page).getByRole('alert')).toHaveText('Not today');
  await expect(words(page)).toHaveValue('Mine');
});

test('a new todo that was on its way when the page was loaded again says so', async ({ page, server }) => {
  const all = [todo(1)];
  const note = log(page).getByText('This was on its way 1 minute ago, without an answer. Look at the todos of this post before you add it again.');
  has(server, all);
  await open(page);
  server.set(ADD, () => {
    all.push(todo(2));
    return { body: {}, delayMs: 1500 };
  });
  await field(page).fill('Todo 2');
  await field(page).press('Enter');
  await expect.poll(() => server.count(ADD, 'POST')).toBe(1);
  await expect(note).toHaveCount(0);
  await page.reload({ waitUntil: 'commit' });
  await expect(field(page)).toHaveValue('Todo 2');
  await expect(row(page, 'Todo 2')).toBeVisible();
  await expect(note).toHaveRole('status');
  // It is about this text, and not about another one.
  await field(page).fill('Todo 3');
  await expect(note).toHaveCount(0);
  await field(page).fill('Todo 2 ');
  await expect(note).toBeVisible();

  server.set(ADD, REFUSED);
  await field(page).press('Enter');
  await expect(log(page).getByRole('alert')).toHaveText('Not today');
  await expect(note).toHaveCount(0);
  await page.reload({ waitUntil: 'commit' });
  await expect(note).toBeVisible();
  server.set(ADD, {});
  await field(page).fill('Todo 3');
  await field(page).press('Enter');
  await expect(field(page)).toHaveValue('');
  await page.reload({ waitUntil: 'commit' });
  await expect(rows(page)).toHaveCount(2);
  await expect(field(page)).toHaveValue('');
  await expect(note).toHaveCount(0);
});

test('a new todo that arrived while someone was elsewhere leaves nothing behind', async ({ page, server }) => {
  const all = [todo(1)];
  has(server, all);
  await open(page);
  server.set(ADD, () => {
    all.push(todo(2));
    return { body: {}, delayMs: 500 };
  });
  await field(page).fill('Todo 2');
  await field(page).press('Enter');
  await expect.poll(() => server.count(ADD, 'POST')).toBe(1);
  await visit(page, 'Updates');
  await expect(tab(page)).toHaveText('Todos0/2');
  await page.reload({ waitUntil: 'commit' });
  await visit(page, 'Todos');
  await expect(rows(page)).toHaveCount(2);
  await expect(field(page)).toHaveValue('');
});

test('the message above a new todo is about the text that was sent', async ({ page, server }) => {
  const all = [todo(1)];
  const alert = log(page).getByRole('alert');
  has(server, all);
  await open(page);
  await quiet(server);
  for (const [reply, said] of [[REFUSED, 'Not today'], [{ status: 502 }, MAY]] as const) {
    server.set(ADD, reply);
    slow(server, all, 500);
    await field(page).fill('Todo 2');
    await field(page).press('Enter');
    await expect(alert).toHaveText(said);
    await expect(button(log(page), 'Add')).toBeEnabled();
    await quiet(server);
    await expect(alert).toHaveText(said);
    await field(page).fill('Todo 3');
    await expect(alert).toHaveCount(0);
    await field(page).fill('Todo 2');
    await expect(alert).toHaveText(said);
    await field(page).fill('');
    await expect(alert).toHaveCount(0);
  }
  expect(sent(server)).toHaveLength(2);
});

test('an empty list only says so to who cannot add one', async ({ page, server }) => {
  const none = log(page).getByText('Nothing is planned.');
  has(server, []);
  server.set(`Mod/${FULL}/Config`, { body: { _aAccess: { Todo_Add: true } }, delayMs: 1000 });
  await open(page);
  // Nor while it is not known yet.
  await expect.poll(() => listed(server)).toBe(1);
  await page.waitForTimeout(300);
  await expect(field(page)).toHaveCount(0);
  await expect(none).toHaveCount(0, { timeout: 1 });
  await expect(field(page)).toBeVisible();
  await expect(none).toHaveCount(0);
  has(server, [], {});
  await page.reload({ waitUntil: 'commit' });
  await expect(none).toBeVisible();
});

test('todos with and without a box have their text in the same place', async ({ page, server }) => {
  has(server, [todo(1), todo(2, { _aAccess: { Todo_Trash: true } }), todo(3, { ...DONE, _aAccess: {} })]);
  await open(page);
  const left = async (text: string) => (await log(page).getByText(text, { exact: true }).boundingBox())!.x;
  expect(await left('Todo 2')).toBe(await left('Todo 1'));
  expect(await left('Todo 3')).toBe(await left('Todo 1'));
});

test('a tick that someone else already did says that it went the other way', async ({ page, server }) => {
  const all = [todo(1), todo(2, DONE)];
  has(server, all);
  await open(page);
  await quiet(server);
  all[0]._bIsComplete = true;
  all[1]._bIsComplete = false;
  await box(page, 'Todo 1').click();
  await expect(row(page, 'Todo 1').getByRole('alert')).toHaveText('This was ticked already, so now it is open again. Tick it again if it is done.');
  await expect(box(page, 'Todo 1')).not.toBeChecked();
  await quiet(server);
  await expect(row(page, 'Todo 1').getByRole('alert')).toBeVisible();
  // The list is the newest by now.
  await expect(box(page, 'Todo 2')).not.toBeChecked();
  all[1]._bIsComplete = true;
  all[0]._sText = 'Todo 1!';
  await box(page, 'Todo 1').click();
  await expect(box(page, 'Todo 1!')).toBeChecked();
  await expect(log(page).getByRole('alert')).toHaveCount(0);
  await expect(box(page, 'Todo 2')).toBeChecked();
  all[1]._bIsComplete = false;
  await box(page, 'Todo 2').click();
  await expect(row(page, 'Todo 2').getByRole('alert')).toHaveText('This was open already, so now it is ticked again. Untick it if it is not done.');
  await expect(box(page, 'Todo 2')).toBeChecked();
  expect(sent(server)).toHaveLength(3);
});

test('a ticked todo moves with the focus, and back', async ({ page, server }) => {
  const all = [todo(1), todo(2), todo(3, DONE)];
  has(server, all);
  await open(page);
  await expect(tab(page)).toHaveText('Todos1/3');
  let answer = () => {};
  await page.route('**/Todo/1/Toggle', async (route) => {
    await new Promise<void>((done) => (answer = done));
    await route.continue();
  });
  await box(page, 'Todo 1').focus();
  await page.keyboard.press('Space');
  await expect(box(page, 'Todo 1')).toBeDisabled();
  await expect(box(page, 'Todo 1')).toBeChecked();
  await expect(pencil(page, 'Todo 1')).toBeDisabled();
  await expect(box(page, 'Todo 2')).toBeEnabled();
  answer();
  await expect(finished(page)).toHaveText([/Todo 1/, /Todo 3/]);
  await expect(box(page, 'Todo 1')).toBeChecked();
  await expect(box(page, 'Todo 1')).toBeFocused();
  await expect(tab(page)).toHaveText('Todos2/3');
  await quiet(server);
  await expect(box(page, 'Todo 1')).toBeFocused();
  await page.unroute('**/Todo/1/Toggle');

  await page.keyboard.press('Space');
  await expect(finished(page)).toHaveText([/Todo 3/]);
  await expect(box(page, 'Todo 1')).not.toBeChecked();
  await expect(box(page, 'Todo 1')).toBeFocused();
  await expect(tab(page)).toHaveText('Todos1/3');
  expect(sent(server)).toEqual([['PATCH Todo/1/Toggle'], ['PATCH Todo/1/Toggle']]);
});

test('the focus stays where someone went while a todo was ticked', async ({ page, server }) => {
  const all = [todo(1), todo(2)];
  has(server, all);
  server.set('Todo/1/Toggle', () => {
    all[0]._bIsComplete = true;
    return { body: {}, delayMs: 500 };
  });
  await open(page);
  await box(page, 'Todo 1').click();
  await field(page).fill('Mine');
  await expect(finished(page)).toHaveText([/Todo 1/]);
  await quiet(server);
  await expect(field(page)).toBeFocused();
});

test('ticking with the mouse does not move the page', async ({ page, server }) => {
  has(server, Array.from({ length: 28 }, (_, i) => todo(i + 1)));
  await open(page);
  await box(page, 'Todo 1').click();
  await expect(finished(page)).toHaveText([/Todo 1/]);
  await expect(box(page, 'Todo 1')).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('a double click on a box sends one request', async ({ page, server }) => {
  has(server, [todo(1), todo(2), todo(3)]);
  await open(page);
  await box(page, 'Todo 1').dblclick();
  await expect(finished(page)).toHaveText([/Todo 1/]);
  // The next one is now in the place of the one before, and the answer can be there before the second half of the double click.
  await box(page, 'Todo 2').click({ clickCount: 2, delay: 150 });
  await expect(finished(page)).toHaveText([/Todo 1/, /Todo 2/]);
  await quiet(server);
  expect(sent(server)).toEqual([['PATCH Todo/1/Toggle'], ['PATCH Todo/2/Toggle']]);
});

test('a refused tick puts the box back and says why', async ({ page, server }) => {
  has(server, [todo(1), todo(2)]);
  server.set('Todo/1/Toggle', { status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'This todo is locked' } });
  await open(page);
  await quiet(server);
  const before = server.count(LIST);
  await box(page, 'Todo 1').click();
  await expect(row(page, 'Todo 1').getByRole('alert')).toHaveText('This todo is locked');
  await expect(box(page, 'Todo 1')).not.toBeChecked();
  await expect(box(page, 'Todo 1')).toBeEnabled();
  await expect(box(page, 'Todo 1')).toBeFocused();
  await expect(finished(page)).toHaveCount(0);
  await expect(tab(page)).toHaveText('Todos0/2');
  await quiet(server);
  expect(server.count(LIST)).toBe(before);
  expect(sent(server)).toHaveLength(1);
});

for (const worked of [true, false])
  test(`a tick without an answer shows how it is on GameBanana, where it ${worked ? 'worked' : 'did not work'}`, async ({ page, server }) => {
    const all = [todo(1), todo(2)];
    has(server, all);
    await open(page);
    server.set('Todo/1/Toggle', () => {
      all[0]._bIsComplete = worked;
      return { status: 502 };
    });
    await box(page, 'Todo 1').click();
    if (worked) await expect(finished(page)).toHaveText([/Todo 1/]);
    else await expect(row(page, 'Todo 1').getByRole('alert')).toHaveText(MAY);
    await expect(box(page, 'Todo 1')).toBeEnabled();
    await expect(box(page, 'Todo 1')).toBeChecked({ checked: worked });
    await expect(log(page).getByRole('alert')).toHaveCount(worked ? 0 : 1);
    await expect(box(page, 'Todo 1')).toBeFocused();
    await expect(tab(page)).toHaveText(`Todos${worked ? 1 : 0}/2`);
    await quiet(server);
    expect(sent(server)).toHaveLength(1);
  });

test('changing a todo without Todos+ leaves the rest of it alone', async ({ page, server }) => {
  const one = todo(1, { _nCompletion: 42, _bIsSticky: true, _sColor: '#00b8e6', _dsDeadline: '2027-01-31' });
  const all = [one, todo(2)];
  has(server, all);
  await open(page);
  await change(page, 'Todo 1');
  await expect(words(page)).toHaveValue('Todo 1');
  await expect(words(page)).toHaveAttribute('maxlength', '200');
  await expect(slider(page)).toHaveValue('42');
  await expect(slider(page)).toHaveAttribute('max', '99');
  await expect(form(page)).toContainText('42%');
  await expect(form(page)).not.toContainText(/Deadline|Color|top/);
  await expect(button(form(page), 'Normal')).toHaveAttribute('aria-pressed', 'true');
  await words(page).fill('Another text');
  await words(page).press('Enter');
  await quiet(server);
  expect(sent(server)).toEqual([]);

  all[0] = { ...one, _sText: 'Another text' };
  await button(form(page), 'Save').click();
  await expect(pencil(page, 'Another text')).toBeFocused();
  await expect(form(page)).toHaveCount(0);
  const { _sColor, _dsDeadline, _bIsSticky, ...others } = one;
  expect(sent(server)).toEqual([['PATCH Todo/1', { ...others, _sText: 'Another text', _nPriority: 2, _nCompletion: 42 }]]);
  await expect(row(page, 'Another text')).toContainText('Before 31 January 2027');
});

test('changing everything of a todo with Todos+', async ({ page, server }) => {
  const one = todo(1);
  const all = [one, todo(2, HIGH)];
  has(server, all);
  withPlus(server);
  await open(page);
  await change(page, 'Todo 1');
  await words(page).fill('Another text');
  await button(form(page), 'High').click();
  await slider(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(form(page)).toContainText('1%');
  await expect(button(form(page), 'No color')).toHaveAttribute('aria-pressed', 'true');
  await form(page).getByLabel('Color', { exact: true }).fill('#00b8e6');
  await expect(button(form(page), 'No color')).toHaveAttribute('aria-pressed', 'false');
  await form(page).getByLabel('Deadline').fill('2027-01-31');
  await form(page).getByRole('checkbox', { name: 'Keep it at the top' }).check();
  const now = { ...one, _sText: 'Another text', _nPriority: 3, _nCompletion: 1, _bIsSticky: true, _sColor: '#00b8e6', _dsDeadline: '2027-01-31' };
  all[0] = { ...now, ...HIGH };
  await button(form(page), 'Save').click();
  await expect(rows(page).first()).toHaveText(/Another text\s*Before 31 January 2027\s*At the top\s*High/);
  await expect(pencil(page, 'Another text')).toBeFocused();

  await change(page, 'Another text');
  await button(form(page), 'No color').click();
  await form(page).getByLabel('Deadline').fill('');
  all[0] = { ...all[0], _sColor: '', _dsDeadline: '' };
  await button(form(page), 'Save').click();
  await expect(rows(page).first()).not.toContainText('Before');
  expect(sent(server)).toEqual([['PATCH Todo/1', now], ['PATCH Todo/1', { ...now, _sPriority: 'High', _sColor: '', _dsDeadline: '' }]]);
});

test('leaving the form, and saving without a change, sends nothing', async ({ page, server }) => {
  has(server, [todo(1), todo(2)]);
  await open(page);
  for (const leave of [() => page.keyboard.press('Escape'), () => button(form(page), 'Cancel').click()]) {
    await change(page, 'Todo 1');
    await words(page).fill('Another text');
    await leave();
    await expect(form(page)).toHaveCount(0);
    await expect(pencil(page, 'Todo 1')).toBeFocused();
  }
  await change(page, 'Todo 1');
  await expect(words(page)).toHaveValue('Todo 1');
  await button(form(page), 'Save').click();
  await expect(pencil(page, 'Todo 1')).toBeFocused();
  await change(page, 'Todo 1');
  await words(page).fill(' ');
  await expect(button(form(page), 'Save')).toBeDisabled();
  expect(sent(server)).toEqual([]);
});

test('how far it is goes to 100 only when it is there, and not for what is done', async ({ page, server }) => {
  has(server, [todo(1, { _nCompletion: 100 }), todo(2, DONE)]);
  await open(page);
  await change(page, 'Todo 1');
  await expect(slider(page)).toHaveValue('100');
  await expect(slider(page)).toHaveAttribute('max', '100');
  await button(form(page), 'Cancel').click();
  await change(page, 'Todo 2');
  await expect(slider(page)).toHaveCount(0);
  await button(form(page), 'Low').click();
  await button(form(page), 'Save').click();
  await expect(form(page)).toHaveCount(0);
  expect(sent(server)).toEqual([['PATCH Todo/2', expect.objectContaining({ _nPriority: 1, _nCompletion: 100, _bIsComplete: true })]]);
});

test('what looks like a tag stays in the text', async ({ page, server }) => {
  has(server, [todo(1, { _sText: 'The <Shift> key' })]);
  await open(page);
  await log(page).getByRole('button', { name: /^Change: / }).click();
  await expect(words(page)).toHaveValue('The <Shift> key');
  await button(form(page), 'High').click();
  await button(form(page), 'Save').click();
  await expect(form(page)).toHaveCount(0);
  expect(sent(server)).toEqual([['PATCH Todo/1', expect.objectContaining({ _sText: 'The <Shift> key', _nPriority: 3 })]]);
});

test('what someone types survives a new list, and the rest of the todo is the newest', async ({ page, server }) => {
  const all = [todo(1), todo(2), todo(3)];
  has(server, all);
  await open(page);
  await change(page, 'Todo 1');
  await words(page).fill('Mine');
  await pencil(page, 'Todo 2').click();
  const forms = form(page);
  await forms.nth(1).getByRole('textbox').fill('Mine too');
  // Someone else finishes the first one further, and the second one altogether.
  all[0] = { ...all[0], _nCompletion: 60, _sText: 'Theirs' };
  all[1] = { ...all[1], ...DONE };
  await box(page, 'Todo 3').click();
  await expect(box(page, 'Todo 3')).toBeChecked();
  await expect(box(page, 'Todo 3')).toBeEnabled();
  await quiet(server);
  await expect(forms).toHaveCount(2);
  await expect(forms.nth(0).getByRole('textbox')).toHaveValue('Mine');
  await expect(forms.nth(1).getByRole('textbox')).toHaveValue('Mine too');
  await forms.nth(0).getByRole('textbox').fill('Mine!');
  await button(forms.nth(0), 'Save').click();
  await expect(forms).toHaveCount(1);
  await expect(forms.getByRole('textbox')).toHaveValue('Mine too');
  await button(forms, 'Cancel').click();
  await expect(finished(page)).toHaveText([/Todo 2/, /Todo 3/]);
  expect(sent(server)).toEqual([['PATCH Todo/3/Toggle'], ['PATCH Todo/1', expect.objectContaining({ _sText: 'Mine!', _nCompletion: 60 })]]);
});

test('what someone types stays when the todo is deleted meanwhile', async ({ page, server }) => {
  const all = [todo(1), todo(2)];
  has(server, all);
  server.set('Todo/1', { status: 404, body: { _sErrorCode: 'GONE', _sErrorMessage: 'This todo does not exist' } });
  await open(page);
  await change(page, 'Todo 1');
  await words(page).fill('Mine');
  all.shift();
  await box(page, 'Todo 2').click();
  await expect(tab(page)).toHaveText('Todos2/2');
  await quiet(server);
  await expect(words(page)).toHaveValue('Mine');
  await button(form(page), 'Save').click();
  await expect(form(page).getByRole('alert')).toHaveText('This todo does not exist');
  await button(form(page), 'Cancel').click();
  await expect(rows(page)).toHaveText([/Todo 2/]);
});

test('typing goes on when the todos change places', async ({ page, server }) => {
  const all = [todo(1, HIGH), todo(2), todo(3, { ...LOW, _aAccess: {} })];
  has(server, all);
  server.set('Todo/1', () => {
    all[0] = { ...all[0], _sPriority: 'Low', _nPriority: '1' };
    return { body: {}, delayMs: 300 };
  });
  await open(page);
  await change(page, 'Todo 2');
  await pencil(page, 'Todo 1').click();
  await expect(form(page)).toHaveCount(2);
  await button(form(page).first(), 'Low').click();
  await button(form(page).first(), 'Save').click();
  await words(page).last().fill('Mine');
  await page.keyboard.press('Home');
  await expect(rows(page)).toHaveText([/Keep|Save/, /Todo 1/, /Todo 3/]);
  await quiet(server);
  await page.keyboard.type('Not ');
  await expect(words(page)).toHaveValue('Not Mine');
});

test('a refused change says why and keeps the form', async ({ page, server }) => {
  has(server, [todo(1)]);
  server.set('Todo/1', { status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'Not today' } });
  await open(page);
  await change(page, 'Todo 1');
  await words(page).fill('Another text');
  await button(form(page), 'Save').click();
  await expect(form(page).getByRole('alert')).toHaveText('Not today');
  await expect(words(page)).toHaveValue('Another text');
  await expect(button(form(page), 'Save')).toBeFocused();
  await button(form(page), 'Delete').click();
  await button(form(page), 'Really delete it?').click();
  await expect(form(page).getByRole('alert')).toHaveText('Not today');
  await expect(button(form(page), 'Delete')).toBeFocused();
  await expect(tab(page)).toHaveText('Todos0/1');
  expect(sent(server).map(([call]) => call)).toEqual(['PATCH Todo/1', 'DELETE Todo/1']);
});

test('what is put back after a change without an answer is sent too', async ({ page, server }) => {
  const all = [todo(1)];
  has(server, all);
  await open(page);
  await change(page, 'Todo 1');
  await words(page).fill('Another text');
  server.set('Todo/1', () => {
    all[0] = { ...all[0], _sText: 'Another text' };
    return { status: 502 };
  });
  await button(form(page), 'Save').click();
  await expect(form(page).getByRole('alert')).toHaveText(MAY);
  await expect(button(form(page), 'Save')).toBeEnabled();
  await quiet(server);
  expect(sent(server)).toHaveLength(1);
  server.set('Todo/1', () => {
    all[0] = { ...all[0], _sText: 'Todo 1' };
    return { body: {} };
  });
  await words(page).fill('Todo 1');
  await button(form(page), 'Save').click();
  await expect(pencil(page, 'Todo 1')).toBeFocused();
  expect(sent(server).map(([, body]: any) => body._sText)).toEqual(['Another text', 'Todo 1']);
});

test('a refused delete says why, also when the todo is no longer in the list', async ({ page, server }) => {
  const all = [todo(1), todo(2)];
  has(server, all);
  server.set('Todo/1', REFUSED);
  await open(page);
  await change(page, 'Todo 1');
  all.shift();
  await box(page, 'Todo 2').click();
  await expect(tab(page)).toHaveText('Todos2/2');
  await quiet(server);
  await button(form(page), 'Delete').click();
  await button(form(page), 'Really delete it?').click();
  await expect(form(page).getByRole('alert')).toHaveText('Not today');
});

test('what is put back after a refusal leaves the newest of someone else alone', async ({ page, server }) => {
  const all = [todo(1), todo(2)];
  has(server, all);
  server.set('Todo/1', REFUSED);
  await open(page);
  await change(page, 'Todo 1');
  await words(page).fill('Mine');
  await button(form(page), 'Save').click();
  await expect(form(page).getByRole('alert')).toHaveText('Not today');
  all[0] = { ...all[0], _sText: 'Theirs' };
  await box(page, 'Todo 2').click();
  await expect(box(page, 'Todo 2')).toBeEnabled();
  await quiet(server);
  server.set('Todo/1', { body: {} });
  await words(page).fill('Todo 1');
  await button(form(page), 'High').click();
  await button(form(page), 'Save').click();
  await expect(pencil(page, 'Theirs')).toBeVisible();
  expect(sent(server).at(-1)).toEqual(['PATCH Todo/1', expect.objectContaining({ _sText: 'Theirs', _nPriority: 3 })]);
});

test('deleting one without an answer takes it away when it is gone', async ({ page, server }) => {
  const all = [todo(1), todo(2)];
  has(server, all);
  await open(page);
  await change(page, 'Todo 1');
  server.set('Todo/1', () => {
    all.shift();
    return { status: 502 };
  });
  await button(form(page), 'Delete').click();
  await button(form(page), 'Really delete it?').click();
  await expect(rows(page)).toHaveText([/Todo 2/]);
  await expect(tab(page)).toHaveText('Todos0/1');
  expect(sent(server)).toEqual([['DELETE Todo/1']]);
});

test('only what someone may do with a todo is offered', async ({ page, server }) => {
  const all = [
    todo(1, { _aAccess: { Todo_Edit: true, Todo_Trash: false } }),
    todo(2, { _aAccess: { Todo_Edit: false, Todo_Trash: true } }),
    todo(3, { _aAccess: { Todo_Edit: false, Todo_Trash: false } }),
  ];
  has(server, all, {});
  await open(page);
  await expect(rows(page)).toHaveCount(3);
  await expect(field(page)).toHaveCount(0);
  await expect(log(page).getByRole('checkbox')).toHaveCount(1);
  await expect(log(page).getByRole('button', { name: /^Change: / })).toHaveCount(1);
  await expect(row(page, 'Todo 3').locator('button, input')).toHaveCount(0);
  await change(page, 'Todo 1');
  await expect(button(form(page), 'Delete')).toHaveCount(0);
  await button(form(page), 'Cancel').click();

  const trash = row(page, 'Todo 2').getByRole('button');
  await expect(trash).toHaveAccessibleName('Delete: Todo 2');
  await trash.click();
  await expect(trash).toHaveText('Really delete it?');
  expect(sent(server)).toEqual([]);
  all.splice(1, 1);
  await trash.click();
  await expect(rows(page)).toHaveText([/Todo 1/, /Todo 3/]);
  await expect(tab(page)).toHaveText('Todos0/2');
  expect(sent(server)).toEqual([['DELETE Todo/2']]);
});

test('a long word and everything a todo can have fit on a phone', async ({ page, server }) => {
  const long = 'W'.repeat(200);
  has(server, [todo(1, { ...HIGH, _sText: long, _nCompletion: 42, _bIsSticky: true, _sColor: '#00b8e6', _dsDeadline: '2027-09-30' }), todo(2, { ...DONE, _sText: `${long.slice(1)}M` }), todo(3, { _sText: `${long.slice(1)}N`, _aAccess: { Todo_Trash: true } })]);
  withPlus(server);
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await expect(rows(page)).toHaveCount(3);
  await fits();
  // The text keeps most of the width.
  const text = (await log(page).getByText(long).boundingBox())!;
  expect(text.width).toBeGreaterThan(200);
  await row(page, `${long.slice(1)}N`).getByRole('button').click();
  await fits();
  await field(page).fill(long);
  await pencil(page, long).click();
  await expect(words(page)).toHaveValue(long);
  await fits();
  expect(await log(page).evaluate(faint)).toEqual([]);
});
