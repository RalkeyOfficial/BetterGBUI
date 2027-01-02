import { mkdirSync, mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import type { PostValues } from '../../src/form/values';
import { LEAST } from '../fixtures/filled.ts';
import { modForm, nameOf } from '../fixtures/forms.ts';
import { png, WEBP } from '../fixtures/pictures.ts';
import { ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, faint, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const part = (page: Page, name: string) => view(page).getByRole('region', { name, exact: true });
const button = (page: Page, name: string) => view(page).getByRole('button', { name });
const toStep = (page: Page, name: string) => view(page).getByRole('list', { name: 'Steps' }).getByRole('button', { name }).click();
const heading = (page: Page, name: string) => view(page).getByRole('heading', { name, exact: true, level: 2 });
const foot = (page: Page) => view(page).locator('.add-foot');
const zone = (page: Page) => view(page).locator('.add-drop input');
const tiles = (page: Page) => view(page).locator('.add-pic');
const tile = (page: Page, name: string) => tiles(page).filter({ has: page.getByText(name, { exact: true }) });
const rows = (page: Page) => view(page).locator('.add-files > li');
const row = (page: Page, name: string) => rows(page).filter({ has: page.getByText(name, { exact: true }) });
const pictureNames = (page: Page) => tiles(page).locator('.add-pic-name');
const fileNames = (page: Page) => rows(page).locator('b');
/** Nothing is on its way any more. */
const settled = (page: Page) => expect(view(page).getByRole('progressbar')).toHaveCount(0);

type Chosen = { name: string; mimeType: string; buffer: Buffer };
/** Each has its own color, so that no two are the same. */
const shot = (name: string, at = 0): Chosen => ({ name, mimeType: `image/${name.split('.').at(-1)}`, buffer: png(400, 100, () => [at * 20, 40, 90, 255]) });
const zip = (name: string, size = 20): Chosen => ({ name, mimeType: '', buffer: Buffer.alloc(size, name) });

const DRAFT = 'aaaaaaaa';
const open = (page: Page, step: string, draft = '') => page.goto(`/mods/add?gameid=3${draft && `&draft=${draft}`}#${step}`, { waitUntil: 'commit' });
/** Begins with everything filled in but the pictures and files, and these. */
async function goOn(page: Page, step: string, values: Partial<PostValues> = {}, missing: string[] = []): Promise<void> {
  await page.goto('/apps/123');
  const post = { model: 'Mod', game: { id: 3, name: 'Celeste', icon: '' }, step: 0, values: { ...LEAST, pictures: [], files: [], ...values }, skipped: [], missing };
  await page.evaluate(([post, me, place]) => new Promise<void>((done) => {
    const asked = indexedDB.open('bgbui', 1);
    asked.onupgradeneeded = () => asked.result.createObjectStore('drafts');
    asked.onsuccess = () => {
      const work = asked.result.transaction('drafts', 'readwrite');
      work.objectStore('drafts').put({ at: Math.floor(Date.now() / 1000), sent: false, value: post }, [me, place]);
      work.oncomplete = () => {
        asked.result.close();
        done();
      };
    };
  }), [post as object, ME, `New/${DRAFT}`] as const);
  await open(page, step, DRAFT);
}
/** The names of the files that are kept with the post. */
const keptFiles = (page: Page) => page.evaluate(() => new Promise<string[]>((done) => {
  const asked = indexedDB.open('bgbui', 1);
  asked.onsuccess = () => {
    const all = asked.result.transaction('drafts').objectStore('drafts').getAll();
    all.onsuccess = () => {
      asked.result.close();
      done(all.result.map(({ value }) => value).filter((value) => value instanceof File).map((file) => file.name).sort());
    };
  };
}));

/** What was posted, as what arrived for it: the name, and what was filled in with it. */
function postedOf(server: FakeSite) {
  const entries = new Map(server.posted.at(-1)!.entries);
  const fieldsOf = (list: { name: string; value: string }[]) => Object.fromEntries(list.map(({ name, value }) => [name, value]));
  const nameFor = (given: string) => server.arrived.find((one) => one.given.includes(given))?.name ?? `not uploaded: ${given}`;
  const pictures: { name: string; value: string }[] = JSON.parse(entries.get(nameOf('Screenshots'))!);
  const files: { name: string; value: string }[][] = JSON.parse(entries.get(nameOf('Files'))!);
  return {
    pictures: pictures.flatMap((_, i) => (i % 2 ? [] : [pictures.slice(i, i + 2)])).map(fieldsOf).map((one) => [nameFor(one._sTicketId!), one._sCaption]),
    files: files.map(fieldsOf).map((one) => {
      expect(server.arrived.find(({ given }) => given[1] === one._sUploadReceiptId)?.given[0]).toBe(one._idFileRow);
      return [nameFor(one._sUploadReceiptId!), one._sDescription, one._sVersion];
    }),
  };
}
async function post(page: Page): Promise<object> {
  await page.evaluate(() => {
    delete document.documentElement.dataset.testSent;
    document.dispatchEvent(new Event('bgbui:test-post'));
  });
  await page.waitForFunction(() => document.documentElement.dataset.testSent);
  return page.evaluate(() => JSON.parse(document.documentElement.dataset.testSent!));
}
const slowly = (server: FakeSite, ms: number) => ['/responders/jfu', '/responders/jfuare'].forEach((path) => server.set(path, { delayMs: ms }));
/** What the browser asks the visitor, which gets this answer. */
function answering(page: Page, yes: boolean): string[] {
  const questions: string[] = [];
  page.removeAllListeners('dialog');
  page.on('dialog', async (dialog) => {
    questions.push(dialog.type() === 'beforeunload' ? 'beforeunload' : dialog.message());
    await (yes ? dialog.accept() : dialog.dismiss());
  });
  return questions;
}
/** Drops these from outside the browser, as a person does. A name that ends with `/` is a folder. */
async function dropped(page: Page, files: Record<string, Buffer | string>, at: Locator): Promise<void> {
  const folder = mkdtempSync(join(tmpdir(), 'bettergbui-'));
  const names = Object.keys(files);
  const pathOf = (name: string) => join(folder, name.replace(/\/$/, ''));
  for (const name of names) name.endsWith('/') ? mkdirSync(pathOf(name)) : writeFileSync(pathOf(name), files[name]!);
  await at.scrollIntoViewIfNeeded();
  const box = (await at.boundingBox())!;
  const given = { x: box.x + box.width / 2, y: box.y + box.height / 2, data: { items: [], files: names.map(pathOf), dragOperationsMask: 1 } };
  const session = await page.context().newCDPSession(page);
  for (const type of ['dragEnter', 'dragOver', 'drop'] as const) await session.send('Input.dispatchDragEvent', { type, ...given });
  await session.detach();
  await expect.poll(() => page.evaluate(() => true)).toBe(true);
  clean.push(() => {
    for (const name of names) name.endsWith('/') ? rmdirSync(pathOf(name)) : unlinkSync(pathOf(name));
    rmdirSync(folder);
  });
}
const clean: (() => void)[] = [];

// This stays for the next test, unlike what a tab keeps.
test.afterEach(async ({ page }) => {
  page.removeAllListeners('dialog');
  await page.goto('/apps/123');
  await page.evaluate(() => new Promise<void>((done) => {
    const asked = indexedDB.deleteDatabase('bgbui');
    asked.onsuccess = asked.onerror = asked.onblocked = () => done();
  }));
  for (const act of clean.splice(0)) act();
});

test('ten pictures of which the last one on screen arrives first are posted as they are on screen', async ({ page, server }) => {
  slowly(server, 250);
  await goOn(page, 'pictures');
  const names = Array.from({ length: 10 }, (_, i) => `${i + 1}.png`);
  // As a picker gives them, which is in any order.
  await zone(page).setInputFiles([...names].sort().map((name) => shot(name, parseInt(name))));
  await expect(pictureNames(page)).toHaveText(names);
  for (const [i, name] of names.entries()) await tile(page, name).getByRole('textbox').fill(`Caption ${i + 1}`);
  for (let i = 1; i < names.length; i++) {
    await button(page, `Move ${names[i]} earlier`).focus();
    for (let times = 0; times < i; times++) await page.keyboard.press('Enter');
  }
  const turned = [...names].reverse();
  await expect(pictureNames(page)).toHaveText(turned);
  expect(server.arrived.length).toBeLessThan(10);
  await toStep(page, 'Files');
  await zone(page).setInputFiles(zip('mod-1.2.zip'));
  // Before all of it is there.
  expect(await post(page)).toEqual({ is: 'posted', id: 900001 });
  expect(server.arrived.filter(({ kind }) => kind === 'picture').map(({ name }) => name)).toEqual(names);
  expect(postedOf(server)).toEqual({ pictures: turned.map((name) => [name, `Caption ${parseInt(name)}`]), files: [['mod-1.2.zip', '', '1.2']] });
});

test('pictures are moved, removed and added while others upload, and two have the same name', async ({ page, server }) => {
  slowly(server, 250);
  await goOn(page, 'pictures', { files: [] });
  await zone(page).setInputFiles([shot('a.png', 1), shot('b.png', 2), shot('c.png', 3), shot('d.png', 4)]);
  await tile(page, 'b.png').getByRole('textbox').fill('The first b');
  // It is uploading now.
  await button(page, 'Remove a.png').click();
  await zone(page).setInputFiles([shot('b.png', 5)]);
  await expect(pictureNames(page)).toHaveText(['b.png', 'c.png', 'd.png', 'b.png']);
  await tiles(page).nth(3).getByRole('textbox').fill('The second b');
  await tiles(page).nth(3).getByRole('button', { name: 'Move b.png earlier' }).click();
  await page.keyboard.press('Enter');
  await button(page, 'Remove c.png').click();
  await expect(pictureNames(page)).toHaveText(['b.png', 'b.png', 'd.png']);
  const onScreen = await tiles(page).getByRole('textbox').evaluateAll((all) => all.map((one) => (one as HTMLInputElement).value));
  expect(onScreen).toEqual(['The first b', 'The second b', '']);
  await toStep(page, 'Files');
  await zone(page).setInputFiles([zip('mod.zip')]);
  expect(await post(page)).toMatchObject({ is: 'posted' });
  expect(postedOf(server).pictures).toEqual([['b.png', 'The first b'], ['b.png', 'The second b'], ['d.png', '']]);
  // The names are the same, so look at what is in them.
  const tickets = JSON.parse(new Map(server.posted[0]!.entries).get(nameOf('Screenshots'))!).filter((one: { name: string }) => one.name === '_sTicketId').map((one: { value: string }) => one.value);
  const bytesOf = (ticket: string) => server.arrived.find(({ given }) => given[0] === ticket)!.bytes;
  expect([2, 5, 4].map((at, i) => bytesOf(tickets[i]).equals(shot('', at).buffer))).toEqual([true, true, true]);
  expect(await keptFiles(page)).toEqual(['b.png', 'b.png', 'd.png', 'mod.zip']);
});

test('a reload in between keeps the order, the names and what was typed, and uploads again', async ({ page, server }) => {
  slowly(server, 200);
  await goOn(page, 'files');
  await zone(page).setInputFiles([zip('試作 "v2".zip', 3_000_000), zip('extra 1.5.zip')]);
  await expect(fileNames(page)).toHaveText(['extra 1.5.zip', '試作 "v2".zip']);
  await row(page, '試作 "v2".zip').getByRole('textbox', { name: 'Description' }).fill('Everything');
  await button(page, 'Move 試作 "v2".zip up').click();
  await toStep(page, 'Pictures');
  await zone(page).setInputFiles([shot('before.png', 1), { name: 'after.webp', mimeType: 'image/webp', buffer: WEBP }]);
  await expect(pictureNames(page)).toHaveText(['after.webp', 'before.png']);
  await button(page, 'Move before.png earlier').click();
  await tile(page, 'after.webp').getByRole('textbox').fill('After "it"');
  await expect(tile(page, 'after.webp')).toContainText('Converted from WebP to PNG');
  await expect.poll(() => keptFiles(page)).toEqual(['after.png', 'before.png', 'extra 1.5.zip', '試作 "v2".zip']);
  await page.reload({ waitUntil: 'commit' });
  await expect(pictureNames(page)).toHaveText(['before.png', 'after.webp']);
  await expect(tile(page, 'after.webp')).toContainText('Converted from WebP to PNG');
  await expect(tile(page, 'after.webp').getByRole('textbox')).toHaveValue('After "it"');
  await expect.poll(() => tiles(page).locator('img').evaluateAll((all) => all.map((one) => (one as HTMLImageElement).naturalWidth))).toEqual([400, 640]);
  server.arrived.length = 0;
  await toStep(page, 'Files');
  await expect(fileNames(page)).toHaveText(['試作 "v2".zip', 'extra 1.5.zip']);
  expect(await post(page)).toMatchObject({ is: 'posted' });
  expect(postedOf(server)).toEqual({ pictures: [['before.png', ''], ['after.png', 'After "it"']], files: [['試作 "v2".zip', 'Everything', '2'], ['extra 1.5.zip', '', '1.5']] });
  const big = server.arrived.find(({ name }) => name.startsWith('試作'))!;
  expect(big.bytes.equals(zip('試作 "v2".zip', 3_000_000).buffer)).toBe(true);
});

test('what was not kept is named, and keeps its place, caption and description when it is chosen again', async ({ page, server }) => {
  await goOn(page, 'pictures', {
    pictures: [{ id: 'p1', name: 'large.png', caption: 'Close by' }, { id: 'p2', name: 'other.png', caption: 'Far away' }],
    files: [{ id: 'f1', name: 'mod-1.2.zip', size: 2e9, about: 'Without the hat', version: '1.2' }],
  }, ['large.png', 'mod-1.2.zip']);
  await expect(tiles(page).getByText('Your browser did not keep this one.')).toHaveCount(2);
  await expect(foot(page)).toContainText('Still needed: Files, Screenshots');
  await foot(page).getByRole('button', { name: /^Next/ }).click();
  await expect(foot(page).getByRole('alert')).toContainText('large.png, other.png have to be chosen again.');
  await page.keyboard.press('Escape');
  await expect(part(page, 'Screenshots')).toContainText('large.png, other.png have to be chosen again.');
  await tile(page, 'large.png').getByLabel('Choose it again').setInputFiles(shot('new large.png', 1));
  // By its name it finds its own place.
  await zone(page).setInputFiles([shot('other.png', 2), shot('another.png', 3)]);
  await expect(pictureNames(page)).toHaveText(['new large.png', 'other.png', 'another.png']);
  await expect(tiles(page).getByText('Your browser did not keep this one.')).toHaveCount(0);
  await expect(foot(page)).toContainText('Still needed: Files');
  await foot(page).getByRole('button', { name: 'Files' }).click();
  await row(page, 'mod-1.2.zip').getByLabel('Choose it again').setInputFiles(zip('mod-1.2.zip', 40));
  await expect(row(page, 'mod-1.2.zip')).toContainText('40 B');
  await expect(row(page, 'mod-1.2.zip')).toBeFocused();
  await expect(foot(page)).toContainText('Everything that is needed is there');
  expect(await post(page)).toMatchObject({ is: 'posted' });
  expect(postedOf(server)).toEqual({ pictures: [['new large.png', 'Close by'], ['other.png', 'Far away'], ['another.png', '']], files: [['mod-1.2.zip', 'Without the hat', '1.2']] });
});

test('what cannot be uploaded is named with the reason, and never stops the others', async ({ page, server }) => {
  await open(page, 'files');
  await settled(page);
  await expect(zone(page)).toBeAttached();
  await zone(page).setInputFiles([zip('empty.zip', 0), zip('no ending'), zip('good.zip'), zip('notes.txt')]);
  await expect(part(page, 'Files').getByRole('alert')).toHaveText([
    'empty.zip was not added. An empty file cannot be uploaded.',
    'no ending, notes.txt were not added. GameBanana only takes zip, rar, 7z, bnp and json here. Put it in a zip first.',
  ]);
  await expect(fileNames(page)).toHaveText(['good.zip']);
  await expect.poll(() => server.arrived.map(({ name }) => name)).toEqual(['good.zip']);
  await toStep(page, 'Pictures');
  const small = { name: 'small.png', mimeType: 'image/png', buffer: png(300, 300, () => [0, 0, 0, 255]) };
  await zone(page).setInputFiles([small, { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('no') }, shot('good.png'), shot('z.png', 2)]);
  await expect(tile(page, 'small.png').getByRole('alert')).toHaveText('small.png: This picture is 300 x 300 px. It has to be at least 400 x 100 px.');
  await expect(tile(page, 'broken.png').getByRole('alert')).toHaveText('broken.png cannot be opened as a picture.');
  await expect(button(page, 'See broken.png large')).toHaveCount(0);
  await expect.poll(() => server.arrived.map(({ name }) => name)).toEqual(['good.zip', 'good.png', 'z.png']);
  await expect(foot(page)).toContainText('Still needed: Screenshots');
  await button(page, 'Remove broken.png').click();
  await tile(page, 'small.png').getByLabel('Choose another').setInputFiles(shot('larger.png', 3));
  await expect(pictureNames(page)).toHaveText(['good.png', 'larger.png', 'z.png']);
  await expect(tile(page, 'larger.png')).toBeFocused();
  await settled(page);
  await expect(foot(page)).not.toContainText('Screenshots');
});

test('files that were chosen before the form of GameBanana was there are checked and uploaded after it', async ({ page, server }) => {
  server.set('/mods/add', { status: 500 });
  await open(page, 'files');
  await expect(view(page).getByText("GameBanana's form could not be loaded.")).toBeVisible();
  await zone(page).setInputFiles([zip('a.txt'), zip('b.zip')]);
  await expect(fileNames(page)).toHaveText(['a.txt', 'b.zip']);
  expect(server.count('/responders/jfuare', 'POST')).toBe(0);
  await expect(view(page).locator('.add-drop')).toContainText('zip, rar, 7z, bnp or json, up to 1.6 GB each');
  server.set('/mods/add', { body: modForm(3).replace('size: 1.6 GB', 'size: 2 kB').replace('formats: zip, rar, 7z, bnp, json', 'formats: zip, rar') });
  await button(page, 'Try again').click();
  await expect(row(page, 'a.txt').getByRole('alert')).toHaveText('a.txt: GameBanana only takes zip and rar here. Put it in a zip first.');
  await expect(view(page).locator('.add-drop')).toContainText('zip or rar, up to 2 KB each');
  await expect.poll(() => server.arrived.map(({ name }) => name)).toEqual(['b.zip']);
  await zone(page).setInputFiles([zip('heavy.zip', 2001)]);
  await expect(view(page).locator('.add-refused')).toHaveText('heavy.zip was not added. GameBanana takes files of at most 2 KB.');
});

test('a failed upload says why and can be tried again', async ({ page, server }) => {
  const answer = { body: { files: [{ error: 'The server is <b>full</b>' }] } };
  server.set('/responders/jfu', answer);
  server.set('/responders/jfuare', answer);
  await open(page, 'pictures');
  await zone(page).setInputFiles([shot('a.png', 1), shot('b.png', 2)]);
  await expect(tiles(page).getByRole('alert')).toHaveText(['a.png: GameBanana did not take it: The server is full', 'b.png: GameBanana did not take it: The server is full']);
  await expect(foot(page)).toContainText('Still needed: a file, Screenshots');
  server.set('/responders/jfu', {});
  await tile(page, 'b.png').getByRole('button', { name: 'Try again' }).click();
  await expect(tiles(page).getByRole('alert')).toHaveCount(1);
  await expect(tile(page, 'b.png')).toBeFocused();
  await expect(tile(page, 'b.png')).toHaveAccessibleName('b.png');
  await expect.poll(() => server.arrived.map(({ name }) => name)).toEqual(['b.png']);
  await toStep(page, 'Files');
  await zone(page).setInputFiles([zip('a.zip')]);
  await expect(row(page, 'a.zip').getByRole('alert')).toHaveText('a.zip: GameBanana did not take it: The server is full');
  server.set('/responders/jfuare', {});
  await row(page, 'a.zip').getByRole('button', { name: 'Try again' }).click();
  await settled(page);
  await expect(row(page, 'a.zip').getByRole('alert')).toHaveCount(0);
});

test('the version comes from the name of the file, and says so until it is changed', async ({ page }) => {
  await open(page, 'files');
  await zone(page).setInputFiles([zip('compact-damage-numbers-1.2.zip'), zip('read me.zip')]);
  const version = view(page).getByRole('textbox', { name: 'Version', exact: true });
  await expect(version).toHaveValue('1.2');
  await expect(part(page, 'Version')).toContainText('Taken from the name of your file');
  await expect(rows(page).getByRole('textbox', { name: /^Version/ }).first()).toHaveValue('1.2');
  await expect(rows(page).first()).toContainText('Main download');
  await expect(rows(page).getByPlaceholder('Which one is this? For example: without the hat')).toHaveCount(2);
  await version.fill('1.3');
  await expect(part(page, 'Version')).not.toContainText('Taken from the name of your file');
  await button(page, 'Remove read me.zip').click();
  await expect(rows(page).getByPlaceholder('What is in it? (optional with one file)')).toHaveCount(1);
});

test('dragging with the mouse puts them in order, and the fields in them still work', async ({ page }) => {
  await open(page, 'pictures');
  await zone(page).setInputFiles([shot('1.png', 1), shot('2.png', 2), shot('3.png', 3)]);
  await settled(page);
  await tile(page, '1.png').locator('.add-pic-view').dragTo(tile(page, '3.png').locator('.add-pic-view'));
  await expect(pictureNames(page)).toHaveText(['2.png', '3.png', '1.png']);
  await expect(tiles(page).first()).toContainText('Shown in lists');
  await expect(tiles(page).first().locator('.add-nr')).toHaveText('1');
  await expect(view(page).locator('.add-dragged')).toHaveCount(0);
  const caption = tile(page, '3.png').getByRole('textbox');
  await caption.fill('From close by');
  // Choosing letters with the mouse is no dragging.
  const box = (await caption.boundingBox())!;
  await page.mouse.move(box.x + 14, box.y + 17);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 17, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.type('Near');
  await expect(caption).toHaveValue('Near');
  await expect(pictureNames(page)).toHaveText(['2.png', '3.png', '1.png']);
  await button(page, 'Sort by name').click();
  await expect(pictureNames(page)).toHaveText(['1.png', '2.png', '3.png']);

  await toStep(page, 'Files');
  await zone(page).setInputFiles([zip('a.zip'), zip('b.zip')]);
  await settled(page);
  await row(page, 'b.zip').locator('b').dragTo(row(page, 'a.zip').locator('b'));
  await expect(fileNames(page)).toHaveText(['b.zip', 'a.zip']);
  await expect(rows(page).first()).toContainText('Main download');
});

test('Esc while dragging puts the order back', async ({ page }) => {
  await open(page, 'pictures');
  await zone(page).setInputFiles([shot('1.png', 1), shot('2.png', 2), shot('3.png', 3)]);
  await settled(page);
  const middle = async (name: string) => {
    const box = (await tile(page, name).locator('.add-pic-view').boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };
  const to = await middle('3.png');
  await page.mouse.move(...(await middle('1.png')));
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 5 });
  await page.mouse.move(to[0] + 2, to[1]);
  await expect(pictureNames(page)).toHaveText(['2.png', '3.png', '1.png']);
  await page.keyboard.press('Escape');
  await expect(pictureNames(page)).toHaveText(['1.png', '2.png', '3.png']);
  await expect(view(page).locator('.add-dragged')).toHaveCount(0);
  await page.mouse.up();
});

test('adding as many as the time before is told again', async ({ page }) => {
  await open(page, 'files');
  const told = view(page).locator('.add-foot [role=status] p');
  await zone(page).setInputFiles([zip('a.zip')]);
  await expect(told).toHaveText('1 file added');
  const first = (await told.elementHandle())!;
  await zone(page).setInputFiles([zip('b.zip')]);
  await expect(fileNames(page)).toHaveText(['a.zip', 'b.zip']);
  // Only what is new on the page is read out.
  await expect.poll(() => first.evaluate((one) => one.isConnected)).toBe(false);
  await expect(told).toHaveText('1 file added');
});

test('with the keyboard the focus stays on the button of the same picture, or goes to the other one at an end', async ({ page }) => {
  await open(page, 'pictures');
  await zone(page).setInputFiles([shot('1.png', 1), shot('2.png', 2), shot('3.png', 3)]);
  const move = (name: string, way: string) => button(page, `Move ${name} ${way}`);
  await expect(move('1.png', 'earlier')).toBeDisabled();
  await move('1.png', 'later').focus();
  await page.keyboard.press('Enter');
  await expect(move('1.png', 'later')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(pictureNames(page)).toHaveText(['2.png', '3.png', '1.png']);
  await expect(move('1.png', 'later')).toBeDisabled();
  await expect(move('1.png', 'earlier')).toBeFocused();
  await expect(move('1.png', 'earlier')).toHaveAccessibleName('Move 1.png earlier, now 3 of 3');
  // What is taken out leaves the focus with the next one.
  await button(page, 'Remove 3.png').focus();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Remove 1.png')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Remove 2.png')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(tiles(page)).toHaveCount(0);
  await expect(zone(page)).toBeFocused();

  await zone(page).setInputFiles([shot('large.png', 4)]);
  await button(page, 'See large.png large').click();
  const dialog = view(page).getByRole('dialog', { name: 'large.png' });
  await expect(dialog.locator('img')).toBeVisible();
  // Nothing takes it for a picture from elsewhere.
  await expect(dialog.locator('img')).toHaveJSProperty('draggable', false);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(button(page, 'See large.png large')).toBeFocused();
});

test('what is dropped anywhere goes to its own step, and the page says where it went', async ({ page, server }) => {
  await open(page, 'text');
  const title = view(page).getByRole('textbox', { name: 'Mod Title' });
  await expect(title).toBeVisible();
  await dropped(page, { 'Textures/': '', 'mod 1.1.zip': 'x', '10.png': shot('').buffer, '2.png': shot('', 3).buffer, 'notes.txt': 'x' }, title);
  const message = foot(page).locator('.add-went');
  await expect(message).toContainText('2 pictures went to Pictures.');
  await expect(message).toContainText('1 file went to Files. Textures was not added. A folder cannot be uploaded. Put it in a zip first. notes.txt was not added.');
  await expect(page).toHaveURL(/#text$/);
  await expect.poll(() => server.arrived.map(({ name }) => name).sort()).toEqual(['10.png', '2.png', 'mod 1.1.zip']);
  await message.getByRole('button', { name: 'Pictures' }).click();
  await expect(heading(page, 'Pictures')).toBeVisible();
  await expect(message).toHaveCount(0);
  await expect(pictureNames(page)).toHaveText(['2.png', '10.png']);
  // Also on the place for pictures.
  await dropped(page, { 'extra.zip': 'x', '3.png': shot('', 4).buffer }, view(page).locator('.add-drop'));
  await expect(pictureNames(page)).toHaveText(['2.png', '10.png', '3.png']);
  await expect(message).toHaveText('1 file went to Files.');
  await toStep(page, 'Files');
  await expect(fileNames(page)).toHaveText(['mod 1.1.zip', 'extra.zip']);
  await expect(view(page).locator('.add-refused')).toHaveCount(0);
});

test('a pasted picture goes to the pictures, but text with a picture of it stays text', async ({ page }) => {
  await open(page, 'files');
  await expect(zone(page)).toBeAttached();
  const paste = (selector: string, text: string) => page.evaluate(([selector, text, bytes]) => {
    const data = new DataTransfer();
    data.items.add(new File([Uint8Array.from(atob(bytes), (letter) => letter.charCodeAt(0))], 'image.png', { type: 'image/png' }));
    if (text) data.setData('text/plain', text);
    document.querySelector('bgbui-view')!.shadowRoot!.querySelector(selector)!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, composed: true, cancelable: true }));
  }, [selector, text, shot('').buffer.toString('base64')] as const);
  await paste('h1', '');
  await expect(foot(page).locator('.add-went')).toHaveText('1 picture went to Pictures.');
  await paste('.upd-part input[type=text]', 'Some text');
  await paste('.upd-part input[type=text]', '');
  await toStep(page, 'Pictures');
  await expect(pictureNames(page)).toHaveText(['image.png', 'image.png']);
});

test('leaving during an upload asks first, and not after it', async ({ page, server }) => {
  server.set('/responders/jfuare', { delayMs: 1500 });
  await open(page, 'files');
  await zone(page).setInputFiles([zip('a.zip')]);
  await expect(foot(page)).toContainText('Kept on this computer');
  const questions = answering(page, false);
  const leave = () => view(page).getByRole('link', { name: 'Change game' }).click();
  await leave();
  expect(questions).toEqual(['Your files are still being uploaded, and that starts again when you come back. Leave anyway?']);
  await expect(page).toHaveURL(/#files$/);
  await page.evaluate(() => setTimeout(() => location.reload()));
  await expect.poll(() => questions.length).toBe(2);
  expect(questions[1]).toBe('beforeunload');
  await settled(page);
  await leave();
  await expect(page).toHaveURL(`${SITE}/add`);
  expect(questions).toHaveLength(2);
});

test('links get what is missing in front, and what is no address says so', async ({ page, server }) => {
  await goOn(page, 'pictures');
  const fold = (name: string) => view(page).locator('.upd-fold').filter({ has: page.getByRole('button', { name: new RegExp(`^${name}`) }) });
  await fold('Video').getByRole('button').first().click();
  const link = (at: number) => view(page).getByRole('textbox', { name: `Link ${at}`, exact: true });
  await expect(link(1)).toBeVisible();
  await expect(button(page, 'Remove Link')).toHaveCount(0);
  await link(1).fill('my video');
  await expect(fold('Video').getByRole('alert')).toHaveCount(0);
  await button(page, 'Another one').click();
  await expect(link(2)).toBeFocused();
  await expect(fold('Video').getByRole('alert')).toHaveText('my video is not a web address. It looks like https://example.com/something.');
  await expect(link(1)).toHaveAttribute('aria-invalid', 'true');
  await link(2).fill('youtu.be/acY0lgw8T2E');
  await link(1).fill('');
  await expect(link(2)).toHaveValue('https://youtu.be/acY0lgw8T2E');
  await expect(fold('Video')).toContainText('1 link');
  await button(page, 'Remove Link 1').click();
  await expect(link(1)).toHaveValue('https://youtu.be/acY0lgw8T2E');
  await expect(button(page, 'Another one')).toBeFocused();
  await zone(page).setInputFiles([shot('a.png'), shot('b.png', 2)]);

  await toStep(page, 'Files');
  await fold('Alternate').getByRole('button').first().click();
  await view(page).getByRole('textbox', { name: 'Link to the download 1' }).fill('github.com/someone/mod');
  await view(page).getByRole('textbox', { name: 'Name, such as GitHub 1' }).fill('GitHub');
  await button(page, 'Another one').click();
  const places = await fold('Alternate').locator('.add-lines li').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map(({ left, top }) => [left, top]));
  expect([places.length, places[1]![0]! - places[0]![0]!]).toEqual([2, 0]);
  expect(places[1]![1]).toBeGreaterThan(places[0]![1]!);
  await zone(page).setInputFiles([zip('a.zip')]);
  expect(await post(page)).toMatchObject({ is: 'posted' });
  const sent = server.posted[0]!.entries.filter(([name]) => name.startsWith(nameOf('AlternateFileSources')) || name.startsWith(nameOf('EmbeddedMedia'))).map(([, value]) => value);
  expect(sent).toEqual(['https://youtu.be/acY0lgw8T2E', 'https://github.com/someone/mod', 'GitHub']);
});

test('a file that is too large to keep says so, and leaving asks', async ({ page }) => {
  await open(page, 'files');
  await expect(zone(page)).toBeAttached();
  const folder = mkdtempSync(join(tmpdir(), 'bettergbui-'));
  const path = join(folder, 'huge.zip');
  writeFileSync(path, Buffer.alloc(100_000_001));
  clean.push(() => (unlinkSync(path), rmdirSync(folder)));
  await page.route('**/responders/jfuare', () => {});
  await zone(page).setInputFiles([path]);
  await expect(part(page, 'Files')).toContainText('There is no room in this browser to keep huge.zip with your post.');
  const questions = answering(page, true);
  await view(page).getByRole('link', { name: 'Change game' }).click();
  await expect(page).toHaveURL(`${SITE}/add`);
  expect(questions).toEqual(['There is no room in this browser to keep huge.zip, so you have to choose it again when you come back. Leave anyway?']);
  await view(page).getByRole('link', { name: /^Go on/ }).click();
  await expect(row(page, 'huge.zip')).toContainText('Your browser did not keep this one.');
});

test('on a narrow phone nothing sticks out, and everything can be read and reached', async ({ page, server }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  slowly(server, 400);
  await open(page, 'pictures');
  const long = 'Averyveryverylongnamewithoutanyspacesinitasitcanbe-1.2.3';
  await zone(page).setInputFiles([shot(`${long}.png`, 1), { name: `${long}.webp`, mimeType: 'image/webp', buffer: WEBP }, { name: 'small.png', mimeType: 'image/png', buffer: png(300, 300, () => [0, 0, 0, 255]) }]);
  await expect(tile(page, 'small.png').getByRole('alert')).toBeVisible();
  const check = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    const outside = await view(page).locator('.add-step :is(a, b, small, button, input:not([type=file]), p, li)').evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().right > 344.5 || e.getBoundingClientRect().left < 15.5).map((e) => e.outerHTML.slice(0, 120)));
    expect(outside).toEqual([]);
    expect(await view(page).locator('.add-form').evaluate(faint)).toEqual([]);
  };
  await check();
  await toStep(page, 'Files');
  await zone(page).setInputFiles([zip(`${long}.zip`), zip('b.zip'), zip('notes.txt')]);
  await expect(rows(page)).toHaveCount(2);
  await view(page).getByRole('button', { name: /^Alternate/ }).click();
  await check();
});
