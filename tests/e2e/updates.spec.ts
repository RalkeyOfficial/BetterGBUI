import type { Page } from '@playwright/test';
import { file, FULL, fullMod, ME, updatesOf } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, fixture, quiet, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const box = (page: Page) => view(page).getByRole('dialog', { name: /^(Add update|Change this update)$/ });
const part = (page: Page, name: string) => box(page).getByRole('region', { name });
const version = (page: Page) => box(page).getByRole('textbox', { name: 'Version' });
const lines = (page: Page) => part(page, 'What changed').getByRole('listitem');
const line = (page: Page, n: number) => lines(page).nth(n).getByRole('textbox');
const post = (page: Page) => box(page).getByRole('button', { name: 'Post update', exact: true });
const button = (page: Page, name: string) => box(page).getByRole('button', { name, exact: true });
const fold = (page: Page, name: string) => box(page).getByRole('button', { name: new RegExp(`^${name} `) });

const ADD = `Mod/${FULL}/Update`;
const LIST = `Mod/${FULL}/Updates`;
const sent = (server: FakeSite) => server.hits.filter((h) => h.method !== 'GET').map((h) => ({ call: `${h.method} ${h.path}`, body: JSON.parse(h.body) }));
const today = Math.floor(Date.now() / 1000);
const none = { body: { _aMetadata: { _nRecordCount: 0, _bIsComplete: true }, _aRecords: [] } };
const kept = (page: Page) => page.evaluate(() => new Promise<any[]>((done) => {
  const asked = indexedDB.open('bgbui', 1);
  asked.onsuccess = () => {
    const all = asked.result.transaction('drafts').objectStore('drafts').getAll();
    all.onsuccess = () => {
      asked.result.close();
      done(all.result);
    };
  };
}));

test.beforeEach(({ server }) => server.set(`Mod/${FULL}/Config`, { body: { _aAccess: { Update_Add: true } } }));
// Unlike what a tab keeps, this stays for the next test.
test.afterEach(({ page }) =>
  page.evaluate(() => new Promise<void>((done) => {
    const asked = indexedDB.deleteDatabase('bgbui');
    asked.onsuccess = asked.onerror = asked.onblocked = () => done();
  })),
);

async function open(page: Page, path = `/mods/${FULL}`): Promise<void> {
  await page.goto(path, { waitUntil: 'commit' });
  await view(page).getByRole('button', { name: 'Add update' }).click();
  await expect(version(page)).toBeFocused();
}
async function fill(page: Page, number = '1.3', change = 'A small size'): Promise<void> {
  await version(page).fill(number);
  await button(page, 'Addition').click();
  await page.keyboard.type(change);
}

test('a whole update, from an empty dialog to the list', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Files`, { body: [file(21, { _tsDateAdded: today }), file(1), file(9, { _bIsArchived: true })] });
  server.set(LIST, updatesOf(3));
  await open(page, `/mods/updates/${FULL}`);
  await expect(part(page, 'Version').getByRole('button')).toHaveText(['1.2, on your post now', '1.2.1, small fix', '1.3, something new', '2.0, big change']);
  await expect(part(page, 'Version')).toContainText('Recommended');
  await expect(part(page, 'Version')).toContainText('Only on this update. The version of the post itself is under Edit.');
  await button(page, '1.2.1, small fix').click();
  await expect(button(page, '1.2.1, small fix')).toHaveAttribute('aria-pressed', 'true');
  await expect(part(page, 'Version')).not.toContainText('Recommended');
  await expect(post(page)).toHaveText('Post update');

  await expect(part(page, 'What changed').getByRole('button')).toHaveText(['Addition', 'Improvement', 'Bugfix', 'Removal', 'Something else', 'Paste a list']);
  await button(page, 'Bugfix').click();
  await expect(line(page, 0)).toBeFocused();
  await expect(line(page, 0)).toHaveAttribute('placeholder', 'For example: Numbers no longer disappear');
  await page.keyboard.type(' No more <flicker> ');
  await page.keyboard.press('Enter');
  await expect(line(page, 1)).toBeFocused();
  await page.keyboard.type('Another size');
  await lines(page).nth(1).getByRole('combobox', { name: 'Kind of change' }).selectOption('Feature');
  await button(page, 'Something else').click();

  await expect(part(page, 'Files').getByRole('button')).toHaveText(['file_21.zip', 'file_1.zip', 'Archived files (1)']);
  await expect(part(page, 'Files')).toContainText('Choose the files that belong to this update. Is there a new one? Add it to your post first, under Edit.');
  await expect(part(page, 'Files').getByRole('link', { name: 'Edit' })).toHaveAttribute('href', `${SITE}/mods/edit/${FULL}`);
  await expect(button(page, 'file_21.zip')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'file_1.zip')).toHaveAttribute('aria-pressed', 'false');
  await button(page, 'file_1.zip').click();

  await expect(box(page).getByRole('radio', { name: /^Yes/ })).toBeChecked();
  await box(page).getByText('A correction or a small fix.').click();

  await fold(page, 'Title').click();
  await expect(box(page)).toContainText('Without one it is called "Version 1.2.1".');
  await box(page).getByRole('textbox', { name: 'Title' }).fill('Smaller');
  await fold(page, 'Blurb').click();
  await box(page).getByRole('textbox', { name: 'Blurb' }).pressSequentially('The story');
  await expect(fold(page, 'Blurb')).toHaveText('BlurbThe story');

  await quiet(server);
  const before = server.count(LIST);
  server.set(LIST, updatesOf(4, { _sName: 'The new list' }));
  await post(page).click();
  await expect(view(page).getByText('Your update is posted.')).toBeVisible();
  await expect(box(page)).toHaveCount(0);
  await expect(view(page).getByText('The new list').first()).toBeVisible();
  await expect(view(page).getByRole('navigation', { name: 'This mod' }).getByRole('link', { name: 'Updates' })).toContainText('8');
  expect(server.count(LIST)).toBe(before + 1);
  expect(sent(server)).toEqual([{
    call: `POST ${ADD}`,
    body: {
      _sName: 'Smaller', _sVersion: '1.2.1', _sText: '<p>The story</p>',
      _aChangeLog: [{ text: 'No more <flicker>', cat: 'Bugfix' }, { text: 'Another size', cat: 'Feature' }],
      _aFileRowIds: [21, 1], _bIsSignificant: false,
    },
  }]);
  expect(await kept(page)).toEqual([]);
});

test('leaving something out takes a deliberate click', async ({ page, server }) => {
  await open(page);
  await expect(post(page)).toHaveText('Post update');
  await expect(post(page)).toBeDisabled();
  await button(page, 'Addition').click();
  await page.keyboard.type('   ');
  await expect(post(page)).toBeDisabled();
  await page.keyboard.type('A small size');
  await version(page).fill('  ');
  await post(page).dblclick();
  const ask = box(page).getByRole('alert');
  await expect(ask.getByRole('heading')).toHaveText('Before you post');
  await expect(ask.getByRole('listitem')).toHaveText(['VersionWithout it, people cannot see that there is something newer.']);
  await ask.getByRole('button', { name: 'Fill it in' }).click();
  await expect(version(page)).toBeFocused();
  await expect(ask).toHaveCount(0);

  await version(page).fill('1.3');
  await line(page, 0).fill('');
  await post(page).click();
  await expect(ask.getByRole('listitem')).toHaveText(['What changedSay in one line what is different.']);
  await expect(ask.getByRole('button', { name: 'Fill it in' })).toBeFocused();
  await ask.getByRole('button', { name: 'What changed' }).click();
  await expect(line(page, 0)).toBeFocused();
  await lines(page).getByRole('button', { name: 'Remove' }).click();
  await expect(lines(page)).toHaveCount(0);
  await post(page).click();
  await ask.getByRole('button', { name: 'Fill it in' }).click();
  await expect(line(page, 0)).toBeFocused();
  await expect(line(page, 0)).toHaveValue('');
  await expect(lines(page).getByRole('combobox')).toHaveValue('');
  await post(page).click();
  expect(sent(server)).toEqual([]);
  await ask.getByRole('button', { name: 'Post without it' }).click();
  await expect(view(page).getByText('Your update is posted.')).toBeVisible();
  expect(sent(server).map((s) => s.body)).toEqual([{ _sVersion: '1.3', _aChangeLog: [], _aFileRowIds: [], _bIsSignificant: true }]);
});

test('Enter sends nothing, and a double click sends one', async ({ page, server }) => {
  server.set(ADD, { body: {}, delayMs: 200 });
  await open(page);
  await fill(page);
  await version(page).press('Enter');
  await fold(page, 'Title').click();
  await box(page).getByRole('textbox', { name: 'Title' }).fill('Smaller');
  await page.keyboard.press('Enter');
  await quiet(server);
  expect(sent(server)).toEqual([]);
  await post(page).dblclick();
  await expect(box(page)).toHaveCount(0);
  await quiet(server);
  expect(sent(server)).toHaveLength(1);
});

test('lines can be moved, removed and pasted', async ({ page, server }) => {
  await open(page);
  await version(page).fill('1.3');
  await button(page, 'Paste a list').click();
  await expect(box(page).getByRole('textbox', { name: 'One change on each line' })).toBeFocused();
  await page.keyboard.insertText('- One, Addition\n- Two, bugfix\n\n- Three, four and five\n- Six');
  await button(page, 'Add them').click();
  await expect(lines(page)).toHaveCount(4);
  await expect(lines(page).first().getByRole('button', { name: 'Move up' })).toHaveCount(0);
  await lines(page).nth(2).getByRole('button', { name: 'Move up' }).click();
  await expect(lines(page).nth(1).getByRole('button', { name: 'Move up' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(line(page, 0)).toHaveValue('Three, four and five');
  await expect(line(page, 0)).toBeFocused();
  await lines(page).nth(3).getByRole('button', { name: 'Remove' }).click();
  await expect(line(page, 2)).toBeFocused();
  // What was pasted and not added yet goes along.
  await button(page, 'Paste a list').click();
  await page.keyboard.insertText('Seven, Removal');
  await post(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server)[0]!.body._aChangeLog).toEqual([{ text: 'Three, four and five', cat: '' }, { text: 'One', cat: 'Addition' }, { text: 'Two', cat: 'Bugfix' }, { text: 'Seven', cat: 'Removal' }]);
});

test('the second click of a double click takes no other change out', async ({ page }) => {
  await open(page);
  await button(page, 'Paste a list').click();
  await page.keyboard.insertText('One\nTwo\nThree\nFour');
  await button(page, 'Add them').click();
  await expect(lines(page)).toHaveCount(4);
  await lines(page).nth(1).getByRole('button', { name: 'Remove' }).dblclick();
  await expect(lines(page)).toHaveCount(3);
  await expect(line(page, 1)).toHaveValue('Three');
});

test('a refusal says why and keeps everything', async ({ page, server }) => {
  server.set(ADD, { status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'One update a day' } });
  await open(page);
  await fill(page);
  await quiet(server);
  const before = server.count(LIST);
  await post(page).click();
  await expect(box(page).getByRole('alert')).toHaveText('One update a day');
  await expect(version(page)).toHaveValue('1.3');
  await expect(line(page, 0)).toHaveValue('A small size');
  await expect.poll(async () => (await kept(page))[0].sent).toBe(false);
  expect(server.count(LIST)).toBe(before);
  await page.reload({ waitUntil: 'commit' });
  await view(page).getByRole('button', { name: 'Add update' }).click();
  await expect(box(page)).toContainText('You were writing this 1 minute ago.');
});

test('without an answer the next one is warned', async ({ page, server }) => {
  server.set(ADD, { status: 502 });
  server.set(`Mod/${FULL}/Files`, { body: [file(21, { _tsDateAdded: today }), file(1)] });
  await open(page);
  await fill(page);
  await quiet(server);
  const before = server.count(LIST);
  server.set(LIST, updatesOf(1, { _sVersion: '1.3', _tsDateAdded: today + 60 }));
  await post(page).click();
  await expect(box(page).getByRole('alert')).toHaveText('GameBanana gave no answer, so it may have worked. Check that before you try again.');
  await expect.poll(() => server.count(LIST)).toBe(before + 1);
  await expect(button(page, '1.3.1, small fix')).toBeVisible();
  await expect(button(page, 'file_21.zip')).toHaveAttribute('aria-pressed', 'true');
  await line(page, 0).fill('A tiny size');
  await page.reload({ waitUntil: 'commit' });
  await view(page).getByRole('button', { name: 'Add update' }).click();
  await expect(box(page)).toContainText('This was on its way 1 minute ago, without an answer. Look at the updates of this post before you post it again.');
  await expect(line(page, 0)).toHaveValue('A tiny size');
  await quiet(server);
  expect(sent(server)).toHaveLength(1);
});

test('the focus goes back to where the dialog was opened, and stays on the button after a refusal', async ({ page, server }) => {
  const opener = view(page).getByRole('button', { name: 'Add update' });
  server.set(LIST, only(OLDER));
  await open(page, `/mods/updates/${FULL}`);
  await fill(page);
  for (const reply of [{ status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'Not now' } }, { status: 502 }]) {
    server.set(ADD, reply);
    await post(page).focus();
    await page.keyboard.press('Enter');
    await expect(box(page).getByRole('alert')).toBeVisible();
    await expect(post(page)).toBeFocused();
  }
  server.set(ADD, { status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'Not now' } });
  await version(page).fill('');
  await post(page).click();
  await button(page, 'Post without it').click();
  await expect(box(page).getByRole('alert')).toHaveText('Not now');
  await expect(post(page)).toBeFocused();
  server.set(ADD, {});
  await version(page).fill('1.3');
  await post(page).click();
  await expect(box(page)).toHaveCount(0);
  await expect(opener).toBeFocused();
  await quiet(server);
  await expect(opener).toBeFocused();

  await change(page, 'Big & small').click();
  await version(page).fill('2.1');
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  await expect(change(page, 'Big & small')).toBeFocused();
  await quiet(server);
  await expect(change(page, 'Big & small')).toBeFocused();
  await change(page, 'Big & small').click();
  await inForm(page);
  await page.keyboard.press('Escape');
  await expect(change(page, 'Big & small')).toBeFocused();
});

test('the number in the tab is right after an update without an answer', async ({ page, server }) => {
  const tab = view(page).getByRole('navigation', { name: 'This mod' }).getByRole('link', { name: 'Updates' });
  await open(page);
  await fill(page);
  await expect(tab).toContainText('7');
  server.set(ADD, () => {
    server.set(`Mod/${FULL}/ProfilePage`, { body: fullMod(FULL, { _nUpdatesCount: 8 }) });
    return { status: 502 };
  });
  await post(page).click();
  await expect(box(page).getByRole('alert')).toContainText('GameBanana gave no answer');
  await expect(tab).toContainText('8');
  await expect(version(page)).toHaveValue('1.3');
});

test('a tab that closes while it is sent leaves the warning', async ({ page, server }) => {
  server.set(ADD, { body: {}, delayMs: 2_000 });
  const first = await page.context().newPage();
  await open(first);
  await fill(first);
  await post(first).click();
  await expect.poll(() => sent(server).length).toBe(1);
  await first.close();
  await open(page);
  await expect(box(page)).toContainText('This was on its way 1 minute ago, without an answer.');
});

test('the dialog stays open while it is sent', async ({ page, server }) => {
  server.set(ADD, { body: {}, delayMs: 1_500 });
  await open(page);
  await fill(page);
  await post(page).click();
  await expect(box(page).getByRole('status')).toHaveText('Your update is on its way…');
  await expect(post(page)).toBeDisabled();
  await expect(box(page).getByRole('button', { name: 'Close' })).toBeDisabled();
  for (let n = 0; n < 3; n++) await page.keyboard.press('Escape');
  await expect(box(page)).toBeVisible();
  await expect(version(page)).toHaveValue('1.3');
  await expect(box(page)).toHaveCount(0);
  await expect(view(page).getByText('Your update is posted.')).toBeVisible();
});

test('a post without files asks for none', async ({ page, server }) => {
  server.set('Question/12/Config', { body: { _aAccess: { Update_Add: true } } });
  server.set('Question/12/Updates', none);
  await open(page, '/questions/12');
  await expect(part(page, 'What changed')).toContainText('Recommended');
  await quiet(server);
  await expect(part(page, 'Files')).toHaveCount(0);
  expect(server.count('Question/12/Files')).toBe(0);
  // It has no version either, so nobody asks for one.
  await expect(part(page, 'Version')).toHaveText('Version');
  await fold(page, 'Title').click();
  await expect(box(page)).toContainText('Without one it is called "Update".');
  await box(page).getByRole('textbox', { name: 'Title' }).fill('Solved');
  await post(page).click();
  await expect(box(page).getByRole('alert').getByRole('listitem')).toHaveText([/^What changed/]);
  await button(page, 'Fill it in').click();
  await page.keyboard.type('It works');
  await version(page).fill('2');
  await expect(part(page, 'Version')).toHaveText('Version');
  await version(page).fill('');
  await post(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server)).toHaveLength(1);
});

test('a tool is asked for a version, without a word on that of the post', async ({ page, server }) => {
  server.set('Tool/12/Config', { body: { _aAccess: { Update_Add: true } } });
  server.set('Tool/12/Updates', none);
  await open(page, '/tools/12');
  await expect(part(page, 'Version')).toHaveText('VersionRecommended');
});

test('the button says why it is off', async ({ page, server }) => {
  const why = box(page).getByText(/^Nothing is .* yet\.$/);
  server.set(LIST, only(PLAIN));
  await open(page, `/mods/updates/${FULL}`);
  await expect(why).toHaveText('Nothing is filled in yet.');
  await version(page).fill('1.3');
  await expect(why).toHaveCount(0);
  await version(page).fill('');
  await expect(why).toBeVisible();
  await button(page, 'Close').click();
  await change(page, 'Big & small').click();
  await expect(why).toHaveText('Nothing is changed yet.');
  await version(page).fill('2.1');
  await expect(why).toHaveCount(0);
});

test('archived files are folded and not chosen, and a chosen one shows', async ({ page, server }) => {
  const archived = { _bIsArchived: true };
  server.set(`Mod/${FULL}/Files`, { body: [file(21, { _tsDateAdded: today }), file(22, { ...archived, _tsDateAdded: today }), file(1), file(9, archived), file(10, archived)] });
  const names = part(page, 'Files').getByRole('button');
  await open(page);
  await expect(names).toHaveText(['file_21.zip', 'file_1.zip', 'Archived files (3)']);
  await expect(button(page, 'file_21.zip')).toHaveAttribute('aria-pressed', 'true');
  const more = part(page, 'Files').getByRole('button', { name: /^Archived files/ });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await more.click();
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await expect(names).toHaveText(['file_21.zip', 'file_1.zip', 'Archived files (3)', /file_22.*archived/, /file_9.*archived/, /file_10.*archived/]);
  await expect(part(page, 'Files').getByRole('button', { pressed: true })).toHaveText(['file_21.zip']);
  await names.filter({ hasText: 'file_9' }).click();
  await expect(names.nth(4)).toHaveAttribute('aria-pressed', 'true');
  await expect(names.nth(4)).toBeFocused();
  await more.click();
  await expect(names).toHaveText(['file_21.zip', 'file_1.zip', /file_9/, 'Archived files (2)']);
  // One that was chosen does not slip away under the cursor.
  await names.filter({ hasText: 'file_9' }).click();
  await expect(names.filter({ hasText: 'file_9' })).toBeFocused();
  await names.filter({ hasText: 'file_9' }).click();
  await version(page).fill('1.3');
  await button(page, 'Close').click();
  await view(page).getByRole('button', { name: 'Add update' }).click();
  await expect(names).toHaveText(['file_21.zip', 'file_1.zip', /file_9/, 'Archived files (2)']);
  await expect(button(page, 'file_9.zip archived')).toHaveAttribute('aria-pressed', 'true');
});

test('closing the dialog says that what was typed is kept', async ({ page, server }) => {
  const said = view(page).getByText(/^Your .* until you /);
  server.set(LIST, only(PLAIN));
  await open(page, `/mods/updates/${FULL}`);
  await button(page, 'Close').click();
  await expect(box(page)).toHaveCount(0);
  await view(page).getByRole('button', { name: 'Add update' }).click();
  await version(page).fill('1.3');
  await expect(said).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(said).toHaveText('Your update is kept here until you post it.');
  await change(page, 'Big & small').click();
  await version(page).fill('2.1');
  await button(page, 'Close').click();
  await expect(said).toHaveText('Your changes are kept here until you save them.');
  await change(page, 'Big & small').click();
  await version(page).fill('2.0');
  await expect(said).toHaveCount(0, { timeout: 6_000 });
  await button(page, 'Close').click();
  await quiet(server);
  await expect(said).toHaveCount(0);
  // It is still kept when it was only looked at.
  await view(page).getByRole('button', { name: 'Add update' }).click();
  await expect(version(page)).toHaveValue('1.3');
  await button(page, 'Close').click();
  await expect(said).toHaveText('Your update is kept here until you post it.');
  await view(page).getByRole('button', { name: 'Add update' }).click();
  await post(page).click();
  await button(page, 'Post without it').click();
  await expect(view(page).getByText('Your update is posted.')).toBeVisible();
  await quiet(server);
  await expect(said).toHaveCount(0);
});

test('Escape in the blurb closes what is open in the editor, and then the dialog', async ({ page, server }) => {
  const blurb = box(page).getByRole('textbox', { name: 'Blurb' });
  const panel = box(page).getByRole('textbox', { name: 'Address' });
  await open(page);
  await fold(page, 'Blurb').click();
  await blurb.click();
  await page.keyboard.press('ControlOrMeta+l');
  await expect(panel).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(blurb).toBeFocused();

  const emoji = box(page).getByRole('button', { name: 'Emoji' });
  await emoji.click();
  await expect(emoji).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(emoji).toHaveAttribute('aria-expanded', 'false');
  await expect(blurb).toBeFocused();

  await page.keyboard.type('Hi @maker');
  await expect(box(page).getByRole('option').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(box(page).getByRole('option')).toHaveCount(0);
  await expect(blurb).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(box(page)).toHaveCount(0);
});

test('a mod whose files are gone has no part for them', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Files`, { body: [] });
  await open(page);
  await quiet(server);
  await expect(part(page, 'Files')).toHaveCount(0);
});

test('files that do not load leave the rest working', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Files`, { status: 500 });
  await open(page);
  await fill(page);
  await expect(part(page, 'Files').getByRole('alert')).toContainText('The files of this post could not be loaded.');
  await expect(post(page)).toBeEnabled();
  server.set(`Mod/${FULL}/Files`, { body: [file(21, { _tsDateAdded: today })] });
  await part(page, 'Files').getByRole('button', { name: 'Try again' }).click();
  await expect(button(page, 'file_21.zip')).toHaveAttribute('aria-pressed', 'true');
});

test('the first update of a post', async ({ page, server }) => {
  server.set(`Mod/${FULL}/ProfilePage`, { body: fullMod(FULL, { _nUpdatesCount: 0, _bHasUpdates: false }) });
  server.set(LIST, none);
  await open(page, `/mods/updates/${FULL}`);
  await expect(part(page, 'Version').getByRole('button')).toHaveText(['1.2, on your post now', '1.2.1, small fix', '1.3, something new', '2.0, big change']);
  await expect(part(page, 'Files').getByRole('button')).toHaveText(['file_1.zip', 'Archived files (1)']);
  await expect(part(page, 'Files').getByRole('button', { pressed: true })).toHaveCount(0);
  await fill(page);
  server.set(LIST, updatesOf(1, { _sName: 'The first' }));
  await post(page).click();
  await expect(view(page).getByText('The first')).toBeVisible();
  await expect(view(page).getByText('There are no updates yet.')).toHaveCount(0);
});

test('what was typed comes back after closing the dialog or the tab', async ({ page, server }) => {
  const first = await page.context().newPage();
  await open(first);
  expect(await kept(first)).toEqual([]);
  await fill(first);
  await fold(first, 'Blurb').click();
  await box(first).getByRole('textbox', { name: 'Blurb' }).pressSequentially('The story');
  await box(first).getByText('A correction or a small fix.').click();
  await button(first, 'file_1.zip').click();
  await button(first, 'Close').click();
  await view(first).getByRole('button', { name: 'Add update' }).click();
  await expect(version(first)).toHaveValue('1.3');
  await expect(box(first)).toContainText('You were writing this 1 minute ago.');
  await version(first).fill('1.4');
  await first.close();

  await open(page);
  await expect(version(page)).toHaveValue('1.4');
  await expect(line(page, 0)).toHaveValue('A small size');
  await expect(box(page).getByRole('radio', { name: /^No/ })).toBeChecked();
  await expect(button(page, 'file_1.zip')).toHaveAttribute('aria-pressed', 'true');
  await fold(page, 'Blurb').click();
  await expect(box(page).getByRole('textbox', { name: 'Blurb' })).toHaveText('The story');

  await button(page, 'Start over').click();
  await button(page, 'Throw this away?').click();
  await expect(version(page)).toBeFocused();
  await expect(version(page)).toHaveValue('');
  await expect(lines(page)).toHaveCount(0);
  await expect(box(page)).not.toContainText('You were writing this');
  await fold(page, 'Blurb').click();
  await expect(box(page).getByRole('textbox', { name: 'Blurb' })).toHaveText('');
  await expect.poll(() => kept(page)).toEqual([]);
  expect(sent(server)).toEqual([]);
});

test('a new file is chosen in a draft where nobody chose files', async ({ page, server }) => {
  await open(page);
  await fill(page);
  server.set(`Mod/${FULL}/Files`, { body: [file(21, { _tsDateAdded: today }), file(1)] });
  await page.reload({ waitUntil: 'commit' });
  await view(page).getByRole('button', { name: 'Add update' }).click();
  await expect(version(page)).toHaveValue('1.3');
  await expect(button(page, 'file_21.zip')).toHaveAttribute('aria-pressed', 'true');
});

test('a pasted list that was not added yet comes back too', async ({ page, server }) => {
  const list = (on: Page) => box(on).getByRole('textbox', { name: 'One change on each line' });
  const first = await page.context().newPage();
  await open(first);
  await button(first, 'Paste a list').click();
  await first.keyboard.insertText('One, Addition\nTwo');
  await first.close();
  await open(page);
  await expect(list(page)).toHaveValue('One, Addition\nTwo');
  // What is in it cannot be out of sight.
  await button(page, 'Paste a list').click();
  await expect(list(page)).toBeFocused();
  await button(page, 'Start over').click();
  await button(page, 'Throw this away?').click();
  await expect(list(page)).toHaveCount(0);
  await expect.poll(() => kept(page)).toEqual([]);

  await version(page).fill('1.3');
  await post(page).click();
  await button(page, 'Paste a list').click();
  await page.keyboard.insertText('  Three ');
  await button(page, 'Post without it').click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server).map((s) => s.body._aChangeLog)).toEqual([[{ text: 'Three', cat: '' }]]);
});

test('a refusal does not take away the warning of an earlier try', async ({ page, server }) => {
  server.set(ADD, { status: 502 });
  await open(page);
  await fill(page);
  await post(page).click();
  await expect(box(page).getByRole('alert')).toContainText('GameBanana gave no answer');
  server.set(ADD, { status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'One update a day' } });
  await post(page).click();
  await expect(box(page).getByRole('alert')).toHaveText('One update a day');
  await button(page, 'Close').click();
  await view(page).getByRole('button', { name: 'Add update' }).click();
  await expect(box(page)).toContainText('This was on its way 1 minute ago, without an answer.');
});

test('an empty update cannot be posted from the question before it', async ({ page }) => {
  await open(page);
  await version(page).fill('1.3');
  await post(page).click();
  await expect(button(page, 'Post without it')).toBeEnabled();
  await version(page).fill('');
  await expect(button(page, 'Post without it')).toBeDisabled();
  await fill(page);
  await expect(button(page, 'Post without it')).toHaveCount(0);
  await line(page, 0).fill('');
  await expect(part(page, 'What changed')).toContainText('Recommended');
  await expect(button(page, 'Post without it')).toHaveCount(0);
});

test('files count once someone changed them', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Files`, { body: [file(21, { _tsDateAdded: today }), file(1)] });
  await open(page);
  await expect(button(page, 'file_21.zip')).toHaveAttribute('aria-pressed', 'true');
  await expect(post(page)).toBeDisabled();
  await button(page, 'file_21.zip').click();
  await expect(post(page)).toBeEnabled();
  await button(page, 'file_21.zip').click();
  await expect(post(page)).toBeDisabled();
});

test('a form that was emptied again is not kept, unless it may have been posted', async ({ page, server }) => {
  const again = async () => {
    await button(page, 'Close').click();
    await view(page).getByRole('button', { name: 'Add update' }).click();
    await expect(version(page)).toBeFocused();
  };
  await open(page);
  await button(page, 'file_1.zip').click();
  await button(page, 'file_1.zip').click();
  await again();
  await expect(box(page)).not.toContainText('You were writing this');

  server.set(ADD, { status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'One update a day' } });
  const tryIt = async () => {
    await fill(page);
    await post(page).click();
    await expect(box(page).getByRole('alert')).toBeVisible();
    await version(page).fill('');
    await line(page, 0).fill('');
    await again();
  };
  await tryIt();
  await expect(box(page)).not.toContainText('You were writing this');
  server.set(ADD, { status: 502 });
  await tryIt();
  await expect(box(page)).toContainText('This was on its way 1 minute ago, without an answer.');
});

test('starting over leaves nothing of before', async ({ page, server }) => {
  server.set(ADD, { status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'One update a day' } });
  const startOver = async () => {
    await button(page, 'Close').click();
    await view(page).getByRole('button', { name: 'Add update' }).click();
    await post(page).click();
    await expect(box(page).getByRole('alert')).toBeVisible();
    await button(page, 'Start over').click();
    await button(page, 'Throw this away?').click();
    await expect(version(page)).toHaveValue('');
    await expect(box(page).getByRole('alert')).toHaveCount(0);
  };
  await open(page);
  await fill(page);
  await startOver();
  await version(page).fill('1.3');
  await startOver();
});

test('another account and another post do not see it', async ({ page, server }) => {
  const mine = await page.context().newPage();
  await open(mine);
  await fill(mine);
  server.set('Mod/701/Config', { body: { _aAccess: { Update_Add: true } } });
  await open(page, '/mods/701');
  await expect(version(page)).toHaveValue('');

  const config = fixture('Member/UiConfig');
  expect(config._idMemberRow).toBe(ME);
  server.set('Member/UiConfig', { body: { ...config, _idMemberRow: ME + 1 } });
  const theirs = await page.context().newPage();
  await open(theirs);
  await expect(version(theirs)).toHaveValue('');
  await expect(box(theirs)).not.toContainText('You were writing this');
  await version(theirs).fill('9');
  await theirs.close();

  server.set('Member/UiConfig', { body: config });
  await mine.close();
  await open(page);
  await expect(version(page)).toHaveValue('1.3');
});

test('the dialog to change an update closes for the next member', async ({ page, server }) => {
  const visitor = (id: number) => server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _idMemberRow: id } });
  server.set(LIST, only(OLDER));
  const other = await page.context().newPage();
  await other.goto('/apps/123', { waitUntil: 'commit' });
  await openOlder(page);
  await version(page).fill('2.1');
  await quiet(server);
  await expect(version(page)).toHaveValue('2.1');
  visitor(ME + 1);
  await other.reload({ waitUntil: 'commit' });
  await expect(box(page)).toHaveCount(0);
  await quiet(server);
  await expect(box(page)).toHaveCount(0);
  visitor(ME);
  await other.reload({ waitUntil: 'commit' });
  await quiet(server);
  await expect(box(page)).toHaveCount(0);
  await change(page, 'Big & small').click();
  await expect(version(page)).toHaveValue('2.1');
  expect(sent(server)).toEqual([]);
  await other.close();
});

test('an update can be changed once it is known who is there', async ({ page, server }) => {
  server.set(LIST, only(OLDER));
  server.set('Member/UiConfig', { body: fixture('Member/UiConfig'), delayMs: 1500 });
  await page.goto(`/mods/updates/${FULL}`, { waitUntil: 'commit' });
  await expect(item(page, 'Big & small')).toBeVisible();
  await expect(change(page, 'Big & small')).toHaveCount(0);
  await change(page, 'Big & small').click();
  await version(page).fill('2.1');
  await quiet(server);
  await expect(version(page)).toHaveValue('2.1');
});

test('a browser that keeps nothing says so once something was typed', async ({ page }) => {
  // The page and the extension share the storage, so a newer one stands in the way.
  await page.goto('/apps/123');
  await page.evaluate(() => new Promise<void>((done) => {
    const asked = indexedDB.open('bgbui', 99);
    asked.onsuccess = () => {
      asked.result.close();
      done();
    };
  }));
  await open(page);
  const note = box(page).getByText('This browser keeps nothing for GameBanana, so this is gone when you close it.');
  await expect(note).toHaveCount(0);
  await version(page).fill('1.3');
  await expect(note).toBeVisible();
  await version(page).fill('');
  await expect(note).toHaveCount(0);
  await version(page).fill('1.3');
  await button(page, 'Close').click();
  await expect(box(page)).toHaveCount(0);
  await page.waitForTimeout(300);
  await expect(view(page).getByText(/is kept here/)).toHaveCount(0);
});

/** An older update, with what our editor does not know, a file that is gone and things GameBanana only keeps. */
const OLDER = {
  _idRow: 5, _sName: 'Big &amp; small', _sVersion: '2.0', _tsDateAdded: today - 90_000, _tsDateModified: today - 80_000,
  _sText: '<p>Hi &nbsp;<b>all</b></p>\n<iframe src="https://example.com/x"></iframe>',
  _aChangeLog: [{ text: ' Fixed &amp; done ', cat: '-' }, { text: 'More', cat: 'Bugfix' }],
  _aFileRowIds: [31, 1], _aFiles: [{ _idRow: 31, _sFile: 'gone.zip' }, { _idRow: 1, _sFile: 'file_1.zip' }],
  _bIsSignificant: false, _aAccess: { Update_Edit: true, Update_Trash: true }, _nUnknown: 3,
};
const PATCH = 'Update/5';
const MINE = { _aAccess: { Update_Edit: true, Update_Trash: true } };
const only = (...records: object[]) => ({ body: { _aMetadata: { _nRecordCount: records.length, _bIsComplete: true }, _aRecords: records } });
const item = (page: Page, text: string) => view(page).getByRole('main').getByRole('listitem').filter({ hasText: text }).filter({ has: page.locator('time') });
const change = (page: Page, text: string) => item(page, text).getByRole('button', { name: /^Change: / });
const save = (page: Page) => button(page, 'Save');

async function openOlder(page: Page): Promise<void> {
  await page.goto(`/mods/updates/${FULL}`, { waitUntil: 'commit' });
  await change(page, 'Big & small').click();
  await expect(version(page)).toBeFocused();
}

test('an older update goes back whole when only its version is changed', async ({ page, server }) => {
  server.set(LIST, only(OLDER));
  await openOlder(page);
  await expect(box(page)).toHaveAccessibleName('Change this update');
  await expect(box(page)).not.toContainText('Recommended');
  await expect(part(page, 'Version').getByRole('button')).toHaveCount(0);
  await expect(part(page, 'Files').getByRole('button')).toHaveText(['file_1.zip', /gone\.zip no longer on the post$/, 'Archived files (1)']);
  await expect(part(page, 'Files')).toContainText('The files that belong to this update.');
  await expect(part(page, 'Files').getByRole('link')).toHaveCount(0);
  await expect(part(page, 'Files').getByRole('button', { pressed: true })).toHaveText(['file_1.zip', /gone\.zip/]);
  await expect(save(page)).toBeDisabled();
  await version(page).fill('2.1');
  await expect(save(page)).toBeEnabled();
  await version(page).fill('');
  await expect(save(page)).toBeEnabled();
  await version(page).fill('2.0');
  await expect(save(page)).toBeDisabled();
  await version(page).fill('2.1');
  await version(page).press('Enter');

  await quiet(server);
  expect(sent(server)).toEqual([]);
  const before = server.count(LIST);
  server.set(LIST, { ...only({ ...OLDER, _sVersion: '2.1', _sText: '<p>How it is there</p>' }), delayMs: 1_500 });
  await save(page).dblclick();
  await expect(view(page).getByText('The update is changed.')).toBeVisible();
  await expect(box(page)).toHaveCount(0);
  await expect(item(page, 'Big & small')).toContainText('2.1');
  await expect(item(page, 'Big & small')).toContainText('Hi');
  await expect(item(page, 'Big & small')).toContainText('How it is there');
  expect(server.count(LIST)).toBe(before + 1);
  expect(sent(server)).toEqual([{ call: `PATCH ${PATCH}`, body: { ...OLDER, _sVersion: '2.1' } }]);
  expect(await kept(page)).toEqual([]);
  await expect(view(page).getByRole('navigation', { name: 'This mod' }).getByRole('link', { name: 'Updates' })).toContainText('7');
});

test('a text our editor does not know opens as source and goes back letter for letter', async ({ page, server }) => {
  server.set(LIST, only(OLDER));
  const source = box(page).getByRole('textbox', { name: 'Source' });
  await openOlder(page);
  await fold(page, 'Blurb').click();
  await expect(source).toHaveValue(OLDER._sText);
  await expect(box(page)).toContainText('Our editor does not know everything in this text: <iframe>.');
  await expect(save(page)).toBeDisabled();
  const text = `${OLDER._sText}<P>More &nbsp;<custom-tag>x</custom-tag>`;
  await source.fill(text);
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server).map((s) => s.body)).toEqual([{ ...OLDER, _sText: text }]);
});

test('the editor says what it takes out of a text before it does', async ({ page, server }) => {
  server.set(LIST, only(OLDER));
  await openOlder(page);
  await fold(page, 'Blurb').click();
  await button(page, 'Use the editor').click();
  await expect(save(page)).toBeDisabled();
  await button(page, 'This takes out <iframe>. Go on?').click();
  await expect(box(page).getByRole('textbox', { name: 'Blurb' })).toHaveText('Hi all');
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  const { body } = sent(server)[0]!;
  expect(body._sText).not.toContain('iframe');
  expect({ ...body, _sText: OLDER._sText }).toEqual(OLDER);
});

test('what was typed and taken away again is no change', async ({ page, server }) => {
  server.set(LIST, only({ ...OLDER, _sText: '<p>Hi <b>all</b></p>' }));
  await openOlder(page);
  const file = (name: RegExp) => part(page, 'Files').getByRole('button', { name });
  // It can also be put back, and then it stands where it was.
  await file(/^gone/).click();
  await expect(file(/^gone/)).toHaveAttribute('aria-pressed', 'false');
  await expect(save(page)).toBeEnabled();
  await file(/^gone/).click();
  await expect(save(page)).toBeDisabled();
  await button(page, 'Addition').click();
  await expect(save(page)).toBeDisabled();
  await page.keyboard.type('x');
  await expect(save(page)).toBeEnabled();
  await page.keyboard.press('Backspace');
  await expect(save(page)).toBeDisabled();
  await button(page, 'Paste a list').click();
  await page.keyboard.insertText('One');
  await expect(save(page)).toBeEnabled();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await expect(save(page)).toBeDisabled();
  await fold(page, 'Blurb').click();
  await box(page).getByRole('textbox', { name: 'Blurb' }).press('End');
  await page.keyboard.type('!');
  await expect(save(page)).toBeEnabled();
  await page.keyboard.press('Backspace');
  await expect(save(page)).toBeDisabled();
  expect(await kept(page)).toEqual([]);

  await file(/^gone/).click();
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server).map((s) => s.body)).toEqual([{ ...OLDER, _sText: '<p>Hi <b>all</b></p>', _aFileRowIds: [1] }]);
});

test('an update without a version or changes is saved without a question', async ({ page, server }) => {
  const bare = { _idRow: 5, _tsDateAdded: today, ...MINE };
  server.set(LIST, only(bare));
  await page.goto(`/mods/updates/${FULL}`, { waitUntil: 'commit' });
  await view(page).getByRole('button', { name: 'Change: Update', exact: true }).click();
  await fold(page, 'Title').click();
  await box(page).getByRole('textbox', { name: 'Title' }).fill('Named');
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server).map((s) => s.body)).toEqual([{ ...bare, _sName: 'Named', _aChangeLog: [], _aFileRowIds: [], _bIsSignificant: false }]);
});

test('a file that is gone stays in sight on a mod without files, also without a name', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Files`, { body: [] });
  server.set(LIST, only({ ...OLDER, _aFiles: [OLDER._aFiles[0]] }));
  await openOlder(page);
  await expect(part(page, 'Files').getByRole('button')).toHaveText([/gone\.zip no longer on the post$/, /File 1 no longer on the post$/]);
});

test('only what someone may do with an update is offered', async ({ page, server }) => {
  const rights = (n: number) => ({ _idRow: n, _sName: `Update ${n}`, _tsDateAdded: today, _aAccess: { Update_Edit: n === 1, Update_Trash: n === 2 } });
  server.set(LIST, only(rights(1), rights(2), rights(3)));
  await page.goto(`/mods/updates/${FULL}`, { waitUntil: 'commit' });
  const trash = (name: string) => item(page, name).getByRole('link', { name: `Delete: ${name}`, exact: true });
  await expect(change(page, 'Update 1')).toHaveAccessibleName('Change: Update 1');
  await expect(trash('Update 1')).toHaveCount(0);
  await expect(trash('Update 2')).toHaveAttribute('href', `${SITE}/updates/admin/trash/2`);
  await expect(change(page, 'Update 2')).toHaveCount(0);
  await expect(item(page, 'Update 3')).toBeVisible();
  await expect(item(page, 'Update 3').getByRole('link')).toHaveCount(0);
  await expect(item(page, 'Update 3').getByRole('button')).toHaveCount(0);
  await trash('Update 2').click();
  await expect(page.getByRole('heading', { name: 'Original /updates/admin/trash/2' })).toBeVisible();
});

test('the overview only shows an update', async ({ page, server }) => {
  server.set(LIST, updatesOf(7, MINE));
  await page.goto(`/mods/${FULL}`, { waitUntil: 'commit' });
  await expect(view(page).getByText('Fixed 1')).toBeVisible();
  await quiet(server);
  await expect(view(page).getByRole('button', { name: /^Change: / })).toHaveCount(0);
  await expect(view(page).getByRole('link', { name: /^Delete: / })).toHaveCount(0);
});

test('an update further down changes in its place', async ({ page, server }) => {
  server.set(LIST, updatesOf(7, MINE));
  await page.goto(`/mods/updates/${FULL}`, { waitUntil: 'commit' });
  const all = view(page).getByRole('button', { name: /^Change: / });
  await expect(all).toHaveCount(7);
  await change(page, 'Update 6').click();
  await version(page).fill('6.6.6');
  await quiet(server);
  const before = server.count(LIST);
  const changed = (query: URLSearchParams) => {
    const reply = updatesOf(7, MINE)(query);
    reply.body._aRecords = reply.body._aRecords.map((one: any) => (one._idRow === 6 ? { ...one, _sVersion: '6.6.6' } : one));
    return reply;
  };
  server.set(LIST, changed);
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  await expect(item(page, 'Update 6')).toContainText('6.6.6');
  await quiet(server);
  expect(server.count(LIST)).toBe(before + 2);
  await expect(all).toHaveCount(7);
  await expect(item(page, 'Update 6')).toContainText('6.6.6');
});

test('an unfinished change belongs to one update', async ({ page, server }) => {
  server.set(LIST, updatesOf(2, MINE));
  const first = await page.context().newPage();
  await first.goto(`/mods/updates/${FULL}`, { waitUntil: 'commit' });
  await change(first, 'Update 1').click();
  await version(first).fill('9.9');
  await first.close();

  await page.goto(`/mods/updates/${FULL}`, { waitUntil: 'commit' });
  await change(page, 'Update 2').click();
  await expect(version(page)).toHaveValue('1.2');
  await expect(box(page)).not.toContainText('You were writing this');
  await button(page, 'Close').click();
  await view(page).getByRole('button', { name: 'Add update' }).click();
  await expect(version(page)).toHaveValue('');
  await expect(box(page)).not.toContainText('You were writing this');
  await button(page, 'Close').click();

  await change(page, 'Update 1').click();
  await expect(box(page)).toContainText('You were writing this 1 minute ago.');
  await expect(version(page)).toHaveValue('9.9');
  await expect(save(page)).toBeEnabled();
  await button(page, 'Start over').click();
  await button(page, 'Throw this away?').click();
  await expect(version(page)).toHaveValue('1.1');
  await expect(save(page)).toBeDisabled();
  await expect.poll(() => kept(page)).toEqual([]);
  expect(sent(server)).toEqual([]);
});

const PLAIN = { ...OLDER, _sText: '<p>Hi all</p>' };
const NEWER = { _tsDateAdded: today - 400 * 86_400 };
const blurb = (page: Page) => box(page).getByRole('textbox', { name: 'Blurb' });
const waiting = (page: Page) => box(page).getByText('Looking for newer changes…');
/** Opens it with something newer on its way, which the returned function waits for. */
async function openBefore(page: Page, server: FakeSite, older: object, newer: object, delayMs: number): Promise<() => Promise<void>> {
  server.set(LIST, only(older));
  await page.goto(`/mods/updates/${FULL}`, { waitUntil: 'commit' });
  await expect(change(page, 'Big & small')).toBeVisible();
  await quiet(server);
  server.set(LIST, { ...only({ ...older, ...newer, ...NEWER }), delayMs });
  await change(page, 'Big & small').click();
  return () => expect(item(page, 'Big & small').locator('time')).toHaveText('1 year ago');
}
/** Longer than the dialog waits. */
const LATE = 3_800;
const inForm = (page: Page) => expect(version(page)).toBeFocused({ timeout: 6_000 });

const since = (...parts: string[]) => `Also changed on GameBanana since then: ${parts.join(', ')}. Saving this replaces that.`;
const note = (page: Page) => box(page).getByRole('status').filter({ hasText: /since then|You were writing|on its way/ });
/** Opens it on a new page, as it is on GameBanana by then. */
async function openLater(page: Page, server: FakeSite, more: object): Promise<void> {
  server.set(LIST, only({ ...OLDER, ...more }));
  await page.reload({ waitUntil: 'commit' });
  await change(page, 'Big & small').click();
  await expect(version(page)).toBeFocused();
}

test('a change of someone else stays when only the version was changed', async ({ page, server }) => {
  server.set(LIST, only(OLDER));
  await openOlder(page);
  await version(page).fill('2.1');
  await expect.poll(async () => (await kept(page))[0]?.value).toEqual({ now: { version: '2.1' }, was: { version: '2.0' }, unclear: [], pasted: '' });
  const theirs = { _sText: '<p>By a co-author</p>', _aChangeLog: [{ text: 'Theirs', cat: 'Tweak' }], _aFileRowIds: [1], _bIsSignificant: true, _nUnknown: 4 };
  await openLater(page, server, theirs);
  await expect(note(page)).toHaveText('You were writing this 1 minute ago.');
  await expect(version(page)).toHaveValue('2.1');
  await expect(line(page, 0)).toHaveValue('Theirs');
  await fold(page, 'Blurb').click();
  await expect(box(page).getByRole('textbox', { name: 'Blurb' })).toHaveText('By a co-author');
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server).map((s) => s.body)).toEqual([{ ...OLDER, ...theirs, _sVersion: '2.1' }]);
});

test('the form waits for what changed after the page was loaded', async ({ page, server }) => {
  const theirs = { _sText: '<p>By a co-author</p>' };
  await openBefore(page, server, OLDER, theirs, 1_000);
  const before = server.count(LIST);
  await expect(box(page)).toHaveAccessibleName('Change this update');
  await expect(waiting(page)).toHaveRole('status');
  await expect(version(page)).toHaveCount(0);
  await expect(save(page)).toBeDisabled();
  await inForm(page);
  await expect(waiting(page)).toHaveCount(0);
  await expect(fold(page, 'Blurb')).toContainText('By a co-author');
  await expect(note(page)).toHaveCount(0);
  await version(page).fill('2.1');
  expect(server.count(LIST)).toBe(before);
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server).map((s) => s.body)).toEqual([{ ...OLDER, ...theirs, ...NEWER, _sVersion: '2.1' }]);
});

test('the form also shows when looking for newer changes fails', async ({ page, server }) => {
  server.set(LIST, only(OLDER));
  await page.goto(`/mods/updates/${FULL}`, { waitUntil: 'commit' });
  await expect(change(page, 'Big & small')).toBeVisible();
  await quiet(server);
  server.set(LIST, { status: 500, delayMs: 500 });
  await change(page, 'Big & small').click();
  await expect(waiting(page)).toBeVisible();
  await expect(version(page)).toBeFocused({ timeout: 2_000 });
  await version(page).fill('2.1');
  await expect(box(page).getByRole('alert')).toHaveCount(0);
  await expect(view(page).getByText('could not be loaded')).toHaveCount(0);
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server).map((s) => s.body)).toEqual([{ ...OLDER, _sVersion: '2.1' }]);
  await expect(item(page, 'Big & small')).toContainText('2.1');
});

test('an answer after three seconds changes nothing on screen, and is not lost', async ({ page, server }) => {
  const theirs = { _sVersion: '3.0', _sName: 'Big &amp; small 2', _sText: '<p>Theirs</p>', _aChangeLog: [{ text: 'Theirs', cat: 'Tweak' }], _aFileRowIds: [1], _bIsSignificant: true };
  const began = Date.now();
  const come = await openBefore(page, server, PLAIN, theirs, LATE);
  await page.waitForTimeout(2_000);
  await expect(waiting(page)).toBeVisible();
  await inForm(page);
  expect(Date.now() - began).toBeGreaterThan(3_000);
  await expect(item(page, 'Big & small 2')).toHaveCount(0);
  await fold(page, 'Title').click();
  await fold(page, 'Blurb').click();
  await button(page, 'Addition').click();
  await come();
  await expect(line(page, 2)).toBeFocused();
  await expect(line(page, 0)).toHaveValue(' Fixed &amp; done ');
  await expect(version(page)).toHaveValue('2.0');
  await expect(box(page).getByRole('textbox', { name: 'Title' })).toHaveValue('Big &amp; small');
  await expect(blurb(page)).toHaveText('Hi all');
  await expect(part(page, 'Files').getByRole('button', { pressed: true })).toHaveText([/file_1/, /gone/]);
  await expect(box(page).getByRole('radio', { name: /^No/ })).toBeChecked();
  await expect(save(page)).toBeDisabled();
  await version(page).fill('2.1');
  await expect(note(page)).toHaveCount(0);
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server).map((s) => s.body)).toEqual([{ ...PLAIN, ...theirs, ...NEWER, _sVersion: '2.1' }]);
});

test('parts that someone else changed too are named until it is settled', async ({ page, server }) => {
  server.set(LIST, only(OLDER));
  await openOlder(page);
  await version(page).fill('2.1');
  await openLater(page, server, { _sVersion: '2.0.5' });
  await expect(note(page)).toHaveText(`You were writing this 1 minute ago. ${since('Version')}`);
  await version(page).fill('2.1.1');
  await box(page).getByText('It has something new.').click();
  await openLater(page, server, { _sVersion: '2.0.5' });
  await expect(version(page)).toHaveValue('2.1.1');
  await expect(note(page)).toHaveText(`You were writing this 1 minute ago. ${since('Version')}`);
  await version(page).fill('2.0.5');
  await expect(note(page)).toHaveText('You were writing this 1 minute ago.');
  await version(page).fill('2.2');
  await expect(note(page)).toHaveText('You were writing this 1 minute ago.');
  await openLater(page, server, { _sVersion: '3.0', _sName: 'Big &amp; small, by them', _bIsSignificant: true });
  await expect(note(page)).toHaveText(`You were writing this 1 minute ago. ${since('Version')}`);

  await button(page, 'Start over').click();
  await button(page, 'Throw this away?').click();
  await expect(version(page)).toHaveValue('3.0');
  await expect(note(page)).toHaveCount(0);
  await version(page).fill('3.1');
  await expect(note(page)).toHaveCount(0);
  expect(sent(server)).toEqual([]);
});

test('a part that is on GameBanana by now is no longer in the draft', async ({ page, server }) => {
  server.set(LIST, only(OLDER));
  await openOlder(page);
  await version(page).fill('2.1');
  await button(page, 'Paste a list').click();
  await page.keyboard.insertText('Pasted, Tweak');
  await openLater(page, server, { _sVersion: '2.1' });
  await expect(note(page)).toHaveText('You were writing this 1 minute ago.');
  await expect(box(page).getByRole('textbox', { name: 'One change on each line' })).toHaveValue('Pasted, Tweak');
  await version(page).fill('2.2');
  await expect(note(page)).toHaveText('You were writing this 1 minute ago.');
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server).map((s) => s.body)).toEqual([{ ...OLDER, _sVersion: '2.2', _aChangeLog: [...OLDER._aChangeLog, { text: 'Pasted', cat: 'Tweak' }] }]);
});

test('a change without an answer can be saved again', async ({ page, server }) => {
  server.set(LIST, only(OLDER));
  server.set(PATCH, { status: 502 });
  await openOlder(page);
  await version(page).fill('2.1');
  await quiet(server);
  const before = server.count(LIST);
  server.set(LIST, only({ ...OLDER, _sName: 'Renamed', _sText: '<p>Theirs</p>' }));
  await save(page).click();
  await expect(box(page).getByRole('alert')).toHaveText('GameBanana gave no answer, so it may have worked. Check that before you try again.');
  await expect.poll(() => server.count(LIST)).toBe(before + 1);
  await expect(item(page, 'Renamed')).toBeVisible();
  await expect(fold(page, 'Title')).toContainText('Big &amp; small');
  await save(page).click();
  await expect.poll(() => sent(server).length).toBe(2);
  await button(page, 'Close').click();
  await change(page, 'Renamed').click();
  await expect(note(page)).toHaveText('This was on its way 1 minute ago, without an answer.');
  await expect(version(page)).toHaveValue('2.1');
  server.set(PATCH, {});
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  const theirs = { ...OLDER, _sName: 'Renamed', _sText: '<p>Theirs</p>', _sVersion: '2.1' };
  expect(sent(server).map((s) => s.body)).toEqual([{ ...OLDER, _sVersion: '2.1' }, theirs, theirs]);
  expect(await kept(page)).toEqual([]);
});

test('a change that arrived without an answer leaves no draft', async ({ page, server }) => {
  server.set(LIST, only(OLDER));
  server.set(PATCH, { status: 502 });
  await openOlder(page);
  await version(page).fill('2.1');
  await save(page).click();
  await expect(box(page).getByRole('alert')).toContainText('GameBanana gave no answer');
  await expect.poll(async () => (await kept(page))[0]?.sent).toBe(true);
  await openLater(page, server, { _sVersion: '2.1' });
  await expect(save(page)).toBeDisabled();
  await expect(note(page)).toHaveCount(0);
  await expect.poll(() => kept(page)).toEqual([]);
});

test('a change that arrived without an answer stays in the dialog until the next opening', async ({ page, server }) => {
  server.set(LIST, only(OLDER));
  server.set(PATCH, { status: 502 });
  await openOlder(page);
  await version(page).fill('2.1');
  await quiet(server);
  server.set(LIST, only({ ...OLDER, _sVersion: '2.1' }));
  await save(page).click();
  await expect(item(page, 'Big & small')).toContainText('2.1');
  await expect(box(page).getByRole('alert')).toContainText('GameBanana gave no answer');
  await expect(save(page)).toBeEnabled();
  expect((await kept(page))[0]).toMatchObject({ sent: true, value: { now: { version: '2.1' } } });
  await button(page, 'Close').click();
  await change(page, 'Big & small').click();
  await inForm(page);
  await expect(version(page)).toHaveValue('2.1');
  await expect(note(page)).toHaveCount(0);
  await expect(save(page)).toBeDisabled();
  await expect.poll(() => kept(page)).toEqual([]);
});

test('what is put back after a save without an answer is sent too', async ({ page, server }) => {
  const title = box(page).getByRole('textbox', { name: 'Title' });
  server.set(LIST, only(OLDER));
  server.set(PATCH, { status: 502 });
  await openOlder(page);
  await version(page).fill('2.1');
  await fold(page, 'Title').click();
  await title.fill('Wrong');
  await quiet(server);
  server.set(LIST, only({ ...OLDER, _sVersion: '2.1', _sName: 'Wrong' }));
  await save(page).click();
  await expect(item(page, 'Wrong')).toBeVisible();
  await title.fill('Big &amp; small');
  server.set(PATCH, {});
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server)[1]!.body).toEqual({ ...OLDER, _sVersion: '2.1' });
  expect(await kept(page)).toEqual([]);
});

test('putting all of it back after a save without an answer is kept until GameBanana answers', async ({ page, server }) => {
  const again = async () => {
    await button(page, 'Close').click();
    await change(page, 'Big & small').click();
    await inForm(page);
    await expect(version(page)).toHaveValue('2.0');
  };
  server.set(LIST, only(OLDER));
  server.set(PATCH, { status: 502 });
  await openOlder(page);
  await version(page).fill('2.1');
  await quiet(server);
  server.set(LIST, { status: 500 });
  await save(page).click();
  await expect(box(page).getByRole('alert')).toBeVisible();
  await version(page).fill('2.0');
  await expect(save(page)).toBeEnabled();
  // Nobody knows yet what GameBanana has.
  await again();
  await expect(note(page)).toHaveText('This was on its way 1 minute ago, without an answer.');
  await expect(save(page)).toBeEnabled();
  server.set(LIST, only({ ...OLDER, _sVersion: '2.1' }));
  await again();
  await expect(save(page)).toBeEnabled();
  server.set(LIST, only(OLDER));
  await again();
  await expect(save(page)).toBeDisabled();
  await expect(note(page)).toHaveCount(0);
  await expect.poll(() => kept(page)).toEqual([]);
});

test('a clear refusal only says something about that try', async ({ page, server }) => {
  const refusal = { status: 400, body: { _sErrorCode: 'NO', _sErrorMessage: 'Not now' } };
  server.set(LIST, only(OLDER));
  server.set(PATCH, refusal);
  await openOlder(page);
  await version(page).fill('2.1');
  await save(page).click();
  await expect(box(page).getByRole('alert')).toHaveText('Not now');
  await version(page).fill('2.0');
  await expect(save(page)).toBeDisabled();
  await expect.poll(() => kept(page)).toEqual([]);

  server.set(PATCH, { status: 502 });
  await version(page).fill('2.1');
  await save(page).click();
  await expect(box(page).getByRole('alert')).toContainText('GameBanana gave no answer');
  server.set(PATCH, refusal);
  await fold(page, 'Title').click();
  const title = box(page).getByRole('textbox', { name: 'Title' });
  await title.fill('New');
  await save(page).click();
  await expect(box(page).getByRole('alert')).toHaveText('Not now');
  await version(page).fill('2.0');
  await title.fill('Big &amp; small');
  await expect(save(page)).toBeEnabled();
  await expect.poll(async () => Object.keys((await kept(page))[0].value.now)).toEqual(['version']);
});

test('starting over takes the newest that is known', async ({ page, server }) => {
  server.set(LIST, only(PLAIN));
  server.set(PATCH, { status: 502 });
  await openOlder(page);
  await version(page).fill('2.1');
  await fold(page, 'Blurb').click();
  await blurb(page).press('End');
  await page.keyboard.type('!');
  await openLater(page, server, PLAIN);
  await quiet(server);
  server.set(LIST, only({ ...PLAIN, _sVersion: '3.0', _sText: '<p>Their <b>own</b></p>' }));
  await save(page).click();
  await expect(item(page, 'Big & small')).toContainText('3.0');
  await expect(note(page)).toHaveText('You were writing this 1 minute ago.');
  await expect(version(page)).toHaveValue('2.1');
  await button(page, 'Start over').click();
  await button(page, 'Throw this away?').click();
  await expect(version(page)).toBeFocused();
  await expect(version(page)).toHaveValue('3.0');
  await fold(page, 'Blurb').click();
  await expect(blurb(page)).toHaveText('Their own');
  await expect(save(page)).toBeDisabled();
  await expect(note(page)).toHaveCount(0);
  await expect.poll(() => kept(page)).toEqual([]);
});

test('the dialog stays when the right to change it is gone', async ({ page, server }) => {
  server.set(LIST, only(OLDER));
  server.set(PATCH, { status: 502 });
  await openOlder(page);
  await version(page).fill('2.1');
  await quiet(server);
  const before = server.count(LIST);
  server.set(LIST, only({ ...OLDER, _sName: 'Seen by a guest', _aAccess: {} }));
  await save(page).click();
  await expect(item(page, 'Seen by a guest')).toBeVisible();
  expect(server.count(LIST)).toBe(before + 1);
  await expect(box(page).getByRole('alert')).toContainText('GameBanana gave no answer');
  await expect(version(page)).toHaveValue('2.1');
  await button(page, 'Close').click();
  await expect(box(page)).toHaveCount(0);
  await expect(view(page).getByRole('button', { name: /^Change: / })).toHaveCount(0);
});

test('typing a blurb goes on when a newer one comes in', async ({ page, server }) => {
  const come = await openBefore(page, server, PLAIN, { _sText: '<p>Theirs</p>' }, LATE);
  await inForm(page);
  await fold(page, 'Blurb').click();
  await blurb(page).press('End');
  await blurb(page).pressSequentially('ABCDEFGHIJKLMNOPQRSTUVWXYZ', { delay: 90 });
  await come();
  await expect(blurb(page)).toHaveText('Hi allABCDEFGHIJKLMNOPQRSTUVWXYZ');
  await expect(blurb(page)).toBeFocused();
  await expect(note(page)).toHaveCount(0);
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server).map((s) => s.body)).toEqual([{ ...PLAIN, ...NEWER, _sText: '<p>Hi allABCDEFGHIJKLMNOPQRSTUVWXYZ</p>' }]);
});

test('typing the source of a blurb goes on when a newer one comes in', async ({ page, server }) => {
  const come = await openBefore(page, server, OLDER, { _sText: '<p>Theirs</p>' }, LATE);
  await inForm(page);
  const source = box(page).getByRole('textbox', { name: 'Source' });
  const typed = '<p>More <a href="https://example.com/a">';
  await fold(page, 'Blurb').click();
  await source.press('ControlOrMeta+End');
  await source.pressSequentially(typed, { delay: 60 });
  await come();
  await expect(source).toHaveValue(OLDER._sText + typed);
  await expect(source).toBeFocused();
  await expect(note(page)).toHaveCount(0);
  await expect.poll(async () => (await kept(page))[0]?.value.now).toEqual({ text: OLDER._sText + typed });
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server).map((s) => s.body)).toEqual([{ ...OLDER, ...NEWER, _sText: OLDER._sText + typed }]);
});

test('files someone chose stay in sight when they left the update', async ({ page, server }) => {
  server.set(LIST, only(PLAIN));
  await openOlder(page);
  const file = (name: RegExp) => part(page, 'Files').getByRole('button', { name });
  await file(/^file_1/).click();
  await openLater(page, server, { ...PLAIN, _aFileRowIds: [1], _aFiles: [OLDER._aFiles[1]] });
  await expect(file(/^File 31 no longer on the post/)).toHaveAttribute('aria-pressed', 'true');
  await expect(file(/^file_1/)).toHaveAttribute('aria-pressed', 'false');
  await expect(note(page)).toHaveText(`You were writing this 1 minute ago. ${since('Files')}`);
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  expect(sent(server).map((s) => s.body._aFileRowIds)).toEqual([[31]]);
});

test('a file that both took out is not offered any more', async ({ page, server }) => {
  server.set(LIST, only(PLAIN));
  await openOlder(page);
  await version(page).fill('2.1');
  const names = part(page, 'Files').getByRole('button');
  const later = { ...PLAIN, _aFileRowIds: [1], _aFiles: [OLDER._aFiles[1]] };
  await names.filter({ hasText: 'gone.zip' }).click();
  await openLater(page, server, later);
  await expect(names).toHaveText([/file_1\.zip/, 'Archived files (1)']);
  // Also when the files are still changed.
  await button(page, 'Archived files (1)').click();
  await names.filter({ hasText: 'file_9.zip' }).click();
  await openLater(page, server, later);
  await expect(names.filter({ hasText: 'file_9.zip' })).toHaveAttribute('aria-pressed', 'true');
  await expect(names).toHaveText([/file_1\.zip/, /file_9\.zip/]);
});

test('nothing is kept once a change is saved, also when the answer differs from it', async ({ page, server }) => {
  const there = { ...PLAIN, _sVersion: '2.1' };
  server.set(LIST, only(PLAIN));
  server.set(PATCH, { body: { _aUpdate: there } });
  await openOlder(page);
  await version(page).fill('2.1 ');
  await quiet(server);
  server.set(LIST, only(there));
  await save(page).click();
  await expect(box(page)).toHaveCount(0);
  await quiet(server);
  expect(await kept(page)).toEqual([]);
  await change(page, 'Big & small').click();
  await expect(version(page)).toHaveValue('2.1');
  await quiet(server);
  await expect(note(page)).toHaveCount(0);
  await expect(save(page)).toBeDisabled();
});

test('opening an unfinished change does not make it newer', async ({ page, server }) => {
  server.set(LIST, only(PLAIN));
  await openOlder(page);
  await version(page).fill('2.1');
  await expect.poll(async () => (await kept(page))[0]?.value.now).toEqual({ version: '2.1' });
  const [{ at }] = await kept(page) as [{ at: number }];
  const come = await openBefore(page, server, PLAIN, { _sText: '<p>Theirs</p>' }, 500);
  await come();
  await inForm(page);
  await quiet(server);
  expect((await kept(page))[0].at).toBe(at);
});

for (const width of [360, 1440]) {
  test(`the dialog fits at ${width} pixels`, async ({ page, server }) => {
    await page.setViewportSize({ width, height: 740 });
    server.set(`Mod/${FULL}/Files`, { body: [file(1, { _sFile: `${'a_long_name_'.repeat(8)}.zip` })] });
    await open(page);
    await button(page, 'Bugfix').click();
    await fold(page, 'Title').click();
    await box(page).getByRole('textbox', { name: 'Title' }).fill('A very long title '.repeat(12));
    await fold(page, 'Blurb').click();
    await box(page).getByRole('textbox', { name: 'Blurb' }).pressSequentially('word'.repeat(60));
    await button(page, 'Paste a list').click();
    await version(page).focus();
    await expect(post(page)).toBeInViewport({ ratio: 1 });
    await post(page).click();
    await expect(button(page, 'Fill it in')).toBeInViewport({ ratio: 1 });
    const wide = await box(page).evaluate((e) => [document.documentElement, e, ...e.querySelectorAll('*')].filter((one) => one.scrollWidth > one.clientWidth + 1 && ['auto', 'scroll', 'hidden'].includes(getComputedStyle(one).overflowX) && !one.closest('button')).map((one) => one.className));
    expect(wide).toEqual([]);
    const { x, width: wideness } = (await box(page).boundingBox())!;
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + wideness).toBeLessThanOrEqual(width);
  });
}
