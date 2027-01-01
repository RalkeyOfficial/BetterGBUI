import type { Page } from '@playwright/test';
import { file, FULL, fullMod, ME, updatesOf } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, fixture, quiet, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const box = (page: Page) => view(page).getByRole('dialog', { name: 'Add update' });
const part = (page: Page, name: string) => box(page).getByRole('region', { name });
const version = (page: Page) => box(page).getByRole('textbox', { name: 'Version' });
const lines = (page: Page) => part(page, 'What changed').getByRole('listitem');
const line = (page: Page, n: number) => lines(page).nth(n).getByRole('textbox');
const post = (page: Page) => box(page).getByRole('button', { name: /^Post (version|update)/ });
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
  await expect(part(page, 'Version').getByRole('button')).toHaveText(['1.2, on your post now', '1.1.1, small fix', '2.0, big change']);
  await expect(part(page, 'Version')).toContainText('Recommended');
  await button(page, '1.1.1, small fix').click();
  await expect(button(page, '1.1.1, small fix')).toHaveAttribute('aria-pressed', 'true');
  await expect(part(page, 'Version')).not.toContainText('Recommended');
  await expect(post(page)).toHaveText('Post version 1.1.1');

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

  await expect(part(page, 'Files').getByRole('button')).toHaveText(['file_21.zip', 'file_1.zip', /^file_9\.zip\s*archived$/]);
  await expect(button(page, 'file_21.zip')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'file_1.zip')).toHaveAttribute('aria-pressed', 'false');
  await button(page, 'file_1.zip').click();

  await expect(box(page).getByRole('radio', { name: /^Yes/ })).toBeChecked();
  await box(page).getByText('A correction or a small fix.').click();

  await fold(page, 'Title').click();
  await expect(box(page)).toContainText('Without one it is called "Version 1.1.1".');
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
      _sName: 'Smaller', _sVersion: '1.1.1', _sText: '<p>The story</p>',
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
  await expect(part(page, 'What changed')).toBeVisible();
  await quiet(server);
  await expect(part(page, 'Files')).toHaveCount(0);
  expect(server.count('Question/12/Files')).toBe(0);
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
  await expect(part(page, 'Files').getByRole('button')).toHaveCount(2);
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
