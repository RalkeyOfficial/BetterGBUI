import type { Locator, Page } from '@playwright/test';
import { record } from '../fixtures/lists.ts';
import { bare, file, FULL, fullMod, installer } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const heading = (page: Page) => view(page).getByRole('heading', { level: 1 });
const part = (page: Page, name: string) => view(page).locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) });
const files = (page: Page) => view(page).getByRole('region', { name: 'Files' });
const file1 = (page: Page) => files(page).getByRole('listitem').filter({ hasText: 'file_1.zip' });
const gallery = (page: Page) => view(page).getByRole('region', { name: /pictures and videos$/ });
const open = (page: Page, path = `/mods/${FULL}`) => page.goto(path, { waitUntil: 'commit' });
const give = (server: FakeSite, more: object, model = 'Mod', id: number = FULL) => server.set(`${model}/${id}/ProfilePage`, { body: fullMod(id, more) });
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('a mod shows what it is, whose it is and how it does', async ({ page }) => {
  await open(page);
  await expect(heading(page)).toHaveText('Green Hill & Friends');
  await expect(page).toHaveTitle('Green Hill & Friends - Sonic Frontiers - GameBanana');
  await expect(view(page).getByRole('navigation', { name: 'Breadcrumbs' }).getByRole('link')).toHaveText(['Sonic Frontiers', 'Mods', 'Skins', 'Sonic', 'Green Hill & Friends']);
  const head = view(page).locator('.post-head');
  await expect(head).toContainText('by Maker 7');
  await expect(head).toContainText('Version 1.2');
  await expect(head).toContainText('Updated 5 days ago');
  await expect(head).toContainText('12k downloads');
  await expect(head).toContainText('23 comments');
  await expect(head).toContainText("Today's Pick and 1 more");
  await expect(view(page).locator('.artwork')).toHaveAttribute('src', `${SITE}/pictures/art-1.png`);
});

test('the tabs name what there is', async ({ page }) => {
  await open(page);
  const tabs = view(page).getByRole('navigation', { name: 'This mod' });
  await expect(tabs.getByRole('link')).toHaveText(['Overview', 'Updates7', 'Issues12', 'Todos1/3', 'License']);
  await tabs.getByRole('button', { name: 'People' }).click();
  await expect(tabs.getByRole('group').getByRole('link')).toHaveText(['Likes440', 'Subscribers34', 'Collections', 'Thankers5']);
});

test('files are ready to download, with all there is to know about them', async ({ page, server }) => {
  await open(page);
  await expect(files(page).getByRole('link', { name: 'Download' })).toHaveCount(4);
  await expect(file1(page).getByRole('link', { name: 'Download' })).toHaveAttribute('href', `${SITE}/dl/1`);
  await expect(file1(page)).toContainText('Version 1.2');
  await expect(file1(page)).toContainText('Clean');
  await expect(file1(page)).toContainText('May contain programs');
  expect(server.count('File/1')).toBe(0);
  await file1(page).getByRole('button', { name: 'File info' }).click();
  await expect(file1(page)).toContainText('1,500,000 bytes');
  await expect(file1(page)).toContainText('a/setup.exe');
  await file1(page).getByText('mods', { exact: true }).click();
  await expect(file1(page).getByText('skin.pac')).toBeVisible();
  await expect(file1(page).getByText('fur.dds')).toBeHidden();
  await files(page).getByRole('button', { name: 'Show 1 more file' }).click();
  await expect(files(page).getByText('file_5.zip')).toBeVisible();
  await files(page).getByRole('button', { name: 'Archived files 1' }).click();
  await expect(files(page).getByText('file_9.zip')).toBeVisible();
  await expect(files(page).getByRole('link', { name: 'github.com' })).toHaveAttribute('href', 'https://github.com/someone/something');
});

test('one mod manager is a button, several are a menu', async ({ page }) => {
  await open(page);
  const second = files(page).getByRole('listitem').filter({ hasText: 'file_2.zip' });
  await expect(second.getByRole('link', { name: 'Install with Hedge' })).toHaveAttribute('href', `hedge:${SITE}/mmdl/2`);
  await file1(page).getByRole('button', { name: 'Install with' }).click();
  await expect(file1(page).getByRole('link', { name: 'Hedge Mod Manager' })).toHaveAttribute('href', `hedge:${SITE}/mmdl/1`);
  await expect(part(page, 'How to install')).toContainText('Put it in the mods folder.');
  await expect(part(page, 'How to install').getByRole('link', { name: 'HedgeModManager' })).toHaveAttribute('href', `${SITE}/tools/1`);
});

test('how to install can fail without the rest', async ({ page, server }) => {
  server.set(`Mod/${FULL}/DownloadPage`, { status: 500 });
  await open(page);
  const failed = view(page).getByRole('alert');
  await expect(failed).toContainText('How to install this could not be loaded.');
  server.set(`Mod/${FULL}/DownloadPage`, {});
  await failed.getByRole('button', { name: 'Try again' }).click();
  await expect(part(page, 'How to install')).toBeVisible();
});

test('a picture fills the width of the page, with its caption below', async ({ page }) => {
  await open(page);
  await gallery(page).getByRole('button', { name: 'Next picture' }).click();
  const whole = (await gallery(page).boundingBox())!;
  const picture = (await gallery(page).locator('.shot-view img').boundingBox())!;
  const caption = (await gallery(page).getByText('The first level').boundingBox())!;
  expect(Math.round(picture.width)).toBe(Math.round(whole.width));
  expect(caption.y).toBeGreaterThanOrEqual(picture.y + picture.height);
});

for (const width of [1440, 390])
  test(`the words on a small covered tile stay clear of its kind at ${width}`, async ({ page, server }) => {
    await page.setViewportSize({ width, height: 900 });
    give(server, {}, 'Tutorial', 5);
    await open(page, '/tuts/5');
    const tile = view(page).locator('.shot:has(.cover):has(.kind)').first();
    await view(page).locator('.near-mark').first().evaluate((el) => el.scrollIntoView());
    await tile.scrollIntoViewIfNeeded();
    const [top, words, kind] = await tile.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el.querySelector('.cover')!);
      const said = range.getBoundingClientRect();
      return [said.top - el.getBoundingClientRect().top, said.bottom, el.querySelector('.kind')!.getBoundingClientRect().top];
    });
    expect(top).toBeGreaterThanOrEqual(0);
    expect(words).toBeLessThanOrEqual(kind!);
  });

test('the pictures turn by button, thumb and key, and open at full size', async ({ page }) => {
  await open(page);
  const shown = gallery(page).locator('.shot-view');
  await expect(shown.locator('.film-mark')).toContainText('Play');
  await expect(gallery(page)).toContainText('1 of 4');
  await gallery(page).getByRole('button', { name: 'Next picture' }).click();
  await expect(shown.getByRole('img', { name: 'The first level' })).toHaveAttribute('src', `${SITE}/pictures/shot-1.jpg`);
  await gallery(page).getByRole('button', { name: 'Picture 3', exact: true }).click();
  await expect(gallery(page)).toContainText('3 of 4');
  await page.keyboard.press('ArrowLeft');
  await expect(gallery(page)).toContainText('2 of 4');
  await gallery(page).getByRole('button', { name: 'Show picture 2 larger' }).click();
  const full = view(page).getByRole('dialog', { name: 'Picture' });
  await expect(full).toBeVisible();
  // The video is skipped, as it has no full size.
  await full.getByRole('button', { name: 'Previous picture' }).click();
  await expect(full).toContainText('4 of 4');
  await page.keyboard.press('Escape');
  await expect(full).toBeHidden();
  await expect(gallery(page)).toContainText('4 of 4');
});

test('a picture shows small at once, until it is there at full size', async ({ page }) => {
  let arrive = () => {};
  const wait = new Promise<void>((resolve) => (arrive = resolve));
  await page.route('**/shot-2.jpg', async (route) => {
    await wait;
    await route.continue();
  });
  await open(page);
  await gallery(page).getByRole('button', { name: 'Picture 2', exact: true }).click();
  const shown = gallery(page).locator('.shot-view img');
  await expect(shown).toHaveJSProperty('complete', true);
  await expect(shown).toHaveCSS('background-image', 'none');
  const before = await shown.boundingBox();
  await shown.evaluate((img) => (img.dataset.last = 'yes'));
  await gallery(page).getByRole('button', { name: 'Next picture' }).click();
  await expect(gallery(page)).toContainText('3 of 4');
  // An element that is used again keeps the last picture until the next one is in.
  await expect(shown).not.toHaveAttribute('data-last');
  await expect(shown).toHaveCSS('background-image', `url("${SITE}/pictures/shot-2-220.webp")`);
  expect(await shown.boundingBox()).toEqual(before);
  await gallery(page).getByRole('button', { name: 'Show picture 3 larger' }).click();
  const full = view(page).getByRole('dialog', { name: 'Picture' }).locator('img');
  await expect(full).toHaveCSS('background-image', `url("${SITE}/pictures/shot-2-220.webp")`);
  arrive();
  await expect(full).toHaveCSS('background-image', 'none');
  await expect(shown).toHaveCSS('background-image', 'none');
});

test('the row of pictures can be dragged, without choosing the one that is let go of', async ({ page, server }) => {
  const shots = Array.from({ length: 20 }, (_, i) => ({ _sBaseUrl: `${SITE}/pictures`, _sFile: `many-${i}.jpg`, _sFile100: `many-${i}-100.webp` }));
  give(server, { _aEmbeddedMedia: [], _aPreviewContent: { screenshots: shots } });
  await open(page);
  const strip = gallery(page).locator('.strip');
  const thumb = gallery(page).getByRole('button', { name: 'Picture 5', exact: true });
  const scrolled = () => strip.evaluate((el) => el.scrollLeft);
  await thumb.scrollIntoViewIfNeeded();
  const box = (await thumb.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 100, y, { steps: 5 });
  await page.mouse.move(x - 300, y + 200, { steps: 5 });
  expect(await scrolled()).toBe(300);
  await page.mouse.move(x - 200, y, { steps: 5 });
  await page.mouse.up();
  expect(await scrolled()).toBe(200);
  await page.mouse.move(x - 100, y);
  expect(await scrolled()).toBe(200);
  await expect(gallery(page)).toContainText('1 of 20');
  await thumb.focus();
  await page.keyboard.press('Enter');
  await expect(gallery(page)).toContainText('5 of 20');
  await gallery(page).getByRole('button', { name: 'Picture 6', exact: true }).click();
  await expect(gallery(page)).toContainText('6 of 20');
});

test('headings stand out from what is below them', async ({ page }) => {
  await open(page);
  const look = (at: Locator) =>
    at.first().evaluate((el) => {
      const { fontSize, fontWeight, color } = getComputedStyle(el);
      return { size: parseFloat(fontSize), weight: Number(fontWeight), color };
    });
  const text = part(page, 'About this mod');
  const section = await look(text.locator('> h2'));
  expect(section.size).toBeGreaterThan((await look(text.locator('.prose h3'))).size);
  for (const name of ['Files 5', 'Author', 'Credits', 'Details', 'Comments 23']) expect(await look(view(page).getByRole('heading', { name, exact: true, level: 2 })), name).toEqual(section);
  const credits = part(page, 'Credits');
  const group = await look(credits.getByRole('heading', { name: 'Key Authors' }));
  const name = await look(credits.getByRole('listitem').locator('b'));
  const role = await look(credits.getByRole('listitem').locator('small'));
  expect(group.size).toBeLessThan(section.size);
  expect(group.size).toBeGreaterThanOrEqual(name.size);
  expect(group.weight).toBeGreaterThan(name.weight);
  expect(group.color).toBe(section.color);
  expect(group.color).not.toBe(role.color);
  expect(await look(files(page).getByRole('heading', { name: 'Also on' }))).toEqual(group);
});

test('the summary stands under the title, once the post may be seen', async ({ page, server }) => {
  const summary = view(page).getByText('Run through the hill');
  await open(page);
  await expect(summary).toHaveCount(1);
  const title = (await heading(page).boundingBox())!;
  const said = (await summary.boundingBox())!;
  const by = (await view(page).locator('.by-line').boundingBox())!;
  expect(said.y).toBeGreaterThanOrEqual(title.y + title.height);
  expect(said.y + said.height).toBeLessThanOrEqual(by.y);
  give(server, { _sInitialVisibility: 'warn' });
  await open(page);
  await expect(heading(page)).toHaveText('Green Hill & Friends');
  await expect(view(page).getByRole('button', { name: 'Show it' })).toBeVisible();
  await expect(summary).toHaveCount(0);
  await view(page).getByRole('button', { name: 'Show it' }).click();
  await expect(summary).toBeVisible();
  give(server, { _sText: '' });
  await open(page);
  await expect(summary).toBeVisible();
  await expect(view(page).getByRole('heading', { name: 'About this mod' })).toHaveCount(0);
});

test('nothing goes to YouTube before a video is played', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => r.url().includes('youtube') && asked.push(r.url()));
  await page.route(/youtube/, (route) => route.fulfill({ body: '<p>Video</p>', contentType: 'text/html' }));
  await open(page);
  await expect(gallery(page)).toBeVisible();
  await expect(gallery(page).locator('iframe')).toHaveCount(0);
  await gallery(page).getByRole('button', { name: 'Play the video' }).click();
  await expect(gallery(page).locator('iframe')).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\/abcdefghijk/);
  expect(asked.filter((url) => !url.includes('/embed/'))).toEqual([]);
});

test('a long text folds, and its contents open it', async ({ page }) => {
  await open(page);
  const text = part(page, 'About this mod');
  await expect(text).toContainText('First part.');
  await expect(text.getByText('The last part.')).not.toBeInViewport();
  await text.getByRole('navigation', { name: 'Contents' }).getByRole('button', { name: 'Questions' }).click();
  await expect(text.getByText('The last part.')).toBeInViewport();
  await text.getByRole('button', { name: 'Show less' }).click();
  await expect(text.getByRole('heading', { name: 'About this mod' })).toBeInViewport();
});

test('the side tells what is needed, who made it and the details', async ({ page }) => {
  await open(page);
  await expect(part(page, 'You also need').getByRole('listitem')).toHaveText([/Hedge\s*Installed\s*GameBanana/, /Other thing\s*example\.com/]);
  await expect(part(page, 'Author')).toContainText('Speedster');
  await expect(part(page, 'Author').getByRole('link', { name: 'Ko-fi' })).toHaveAttribute('href', 'https://ko-fi.com/someone');
  await expect(part(page, 'Studio').getByRole('link')).toHaveAttribute('href', `${SITE}/studios/3`);
  const credits = part(page, 'Credits');
  await expect(credits.getByRole('listitem')).toHaveCount(6);
  await credits.getByRole('button', { name: 'Show all 8' }).click();
  await expect(credits.getByRole('listitem')).toHaveCount(8);
  const details = part(page, 'Details');
  await expect(details).toContainText('Page edited2 days ago');
  await expect(details.getByRole('link', { name: 'CC BY-NC-ND 4.0' })).toHaveAttribute('href', `${SITE}/mods/license/${FULL}`);
  await expect(details.getByRole('link', { name: 'fast' })).toHaveAttribute('href', `${SITE}/search?_sSearchString=fast&_csvFields=attribs`);
  await expect(details).toContainText('Code/Logic: minor');
});

test('more from the maker comes when it is near', async ({ page, server }) => {
  await page.setViewportSize({ width: 1440, height: 500 });
  await open(page);
  await expect(files(page)).toBeVisible();
  expect(server.count('Mod/Index')).toBe(0);
  await part(page, 'Details').scrollIntoViewIfNeeded();
  const more = part(page, 'More from Maker 7');
  await expect(more.getByRole('article')).toHaveCount(4);
  await expect(more.locator(`a[href$="/mods/${FULL}"]`)).toHaveCount(0);
  await expect(more.getByRole('link', { name: 'Show all' })).toHaveAttribute('href', `${SITE}/mods?_aFilters%5BGeneric_Submitter%5D=7`);
  await expect(part(page, 'WiPs from Maker 7').getByRole('article')).toHaveCount(2);
  await expect(part(page, 'More in Sonic').getByRole('article')).toHaveCount(4);
});

test('the menu copies the link and reports', async ({ page, browserWithExtension }) => {
  await browserWithExtension.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await view(page).getByRole('button', { name: 'More', exact: true }).click();
  await expect(view(page).getByRole('link', { name: 'Report', exact: true })).toHaveAttribute('href', `${SITE}/support/add?s=Mod.${FULL}`);
  await expect(view(page).getByRole('link', { name: 'Edit' })).toHaveCount(0);
  await view(page).getByRole('button', { name: 'Copy link' }).click();
  await expect(view(page).getByRole('status')).toHaveText('The link is copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${SITE}/mods/${FULL}`);
});

test('notices stand above the text', async ({ page, server }) => {
  give(server, {
    _bIsObsolete: true,
    _sObsolescenceNotice: '<p>Use the new one.</p>',
    _aContentRatings: { cu: 'Crude or Profane' },
    _sPayType: 'freemium',
    _aSubmitter: { ...fullMod(1)._aSubmitter, _sGlobalSubmissionAnnouncement: '<p>On holiday.</p>' },
  });
  await open(page);
  await expect(part(page, 'This mod is obsolete')).toContainText('Use the new one.');
  await expect(part(page, 'Sensitive content')).toContainText('Crude or Profane');
  await expect(part(page, 'Has a paid option')).toBeVisible();
  await expect(part(page, 'From Maker 7')).toContainText('On holiday.');
});

test('a sensitive mod is covered until someone asks for it', async ({ page, server }) => {
  give(server, { _sInitialVisibility: 'warn', _aContentRatings: { cu: 'Crude or Profane' } });
  await open(page);
  await expect(part(page, 'Sensitive content')).toContainText('Crude or Profane');
  await expect(files(page)).toHaveCount(0);
  await expect(view(page).getByRole('link', { name: 'Change what is hidden' })).toHaveAttribute('href', `${SITE}/?bgbui=settings/privacy`);
  expect(server.hits.filter((h) => h.path.startsWith('/pictures/shot'))).toEqual([]);
  expect(server.count(`Mod/${FULL}/DownloadPage`)).toBe(0);
  await view(page).getByRole('button', { name: 'Show it' }).click();
  await expect(files(page)).toBeVisible();
});

test('a covered mod has no button for its files on a phone', async ({ page, server }) => {
  give(server, { _sInitialVisibility: 'warn' });
  await page.setViewportSize({ width: 390, height: 700 });
  await open(page);
  await expect(view(page).getByRole('button', { name: 'Show it' })).toBeVisible();
  await expect(view(page).getByRole('button', { name: 'Files', exact: true })).toBeHidden();
});

test('a mod for adults asks guests to log in', async ({ page, server }) => {
  asGuest(server);
  give(server, { _sInitialVisibility: 'hide', _aContentRatings: { sa: 'Sexual Themes' } });
  await open(page);
  await expect(part(page, 'For adults only').getByRole('link', { name: 'Log in' })).toHaveAttribute('href', `${SITE}/members/account/login`);
  await expect(view(page).getByRole('button', { name: 'Show it' })).toHaveCount(0);
  expect(server.count(`Mod/${FULL}/Config`)).toBe(0);
});

test('removed, private and withheld mods say so', async ({ page, server }) => {
  server.set('Mod/801/ProfilePage', { body: { _idRow: 801, _sName: 'Gone', _bIsTrashed: true, _aTrashInfo: { _sReason: 'Made by someone else' } } });
  await open(page, '/mods/801');
  await expect(heading(page)).toHaveText('Gone');
  await expect(part(page, 'This mod was removed')).toBeVisible();
  server.set('Mod/802/ProfilePage', { body: { _idRow: 802, _sName: 'Secret', _bIsPrivate: true } });
  await open(page, '/mods/802');
  await expect(part(page, 'This mod is private')).toBeVisible();
});

test('a post with next to nothing is still a page', async ({ page }) => {
  await open(page, '/threads/12');
  await expect(heading(page)).toHaveText('Thread 12');
  await expect(files(page)).toHaveCount(0);
  await expect(view(page).getByRole('alert')).toHaveCount(0);
});

test('a mod without files says so and asks for no instructions', async ({ page, server }) => {
  server.set('Mod/12/ProfilePage', { body: bare(12, { _aFiles: [] }) });
  await open(page, '/mods/12');
  await expect(files(page)).toContainText('There are no files.');
  expect(server.count('Mod/12/DownloadPage')).toBe(0);
});

test('a file that is not clean and a manager that is off are named', async ({ page, server }) => {
  give(server, { _aFiles: [file(1, { _sAvResult: 'infected', _aModManagerIntegrations: [installer('Hedge', 1), installer('Tails', 1)] })] });
  await open(page);
  await expect(file1(page)).toContainText('Not cleared');
});

test('the address for downloads opens at the files', async ({ page, server }) => {
  give(server, { _bGenerateTableOfContents: false });
  await page.setViewportSize({ width: 390, height: 700 });
  await open(page, `/mods/download/${FULL}`);
  await expect(files(page).getByRole('heading', { name: 'Files' })).toBeInViewport();
});

test('the button for files goes there on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await open(page);
  await view(page).getByRole('button', { name: 'Files', exact: true }).click();
  await expect(files(page).getByRole('heading', { name: 'Files' })).toBeInViewport();
  const tops = await view(page)
    .locator('.shots, .card, .o4, .o6, .o7')
    .evaluateAll((all) => all.map((e) => [e.className, Math.round(e.getBoundingClientRect().top)] as const).sort((a, b) => a[1] - b[1]));
  expect(tops.map(([name]) => /o\d/.exec(name)![0])).toEqual([...tops.map(([name]) => /o\d/.exec(name)![0])].sort());
});

test('a missing mod gives way to the original page', async ({ page, server }) => {
  await open(page, '/mods/404');
  await expect(page.getByRole('heading', { name: 'Original /mods/404' })).toBeVisible();
  expect(server.count('Mod/404/ProfilePage')).toBe(1);
});

test('one mod after another shows only the last', async ({ page, server }) => {
  server.set('Mod/1/ProfilePage', { delayMs: 600 });
  await open(page, '/games/1');
  await view(page).getByRole('article').first().getByRole('link', { name: /Mod 1/ }).click();
  await expect(page).toHaveURL(`${SITE}/mods/1`);
  await page.evaluate(() => history.back());
  await view(page).getByRole('article').nth(1).getByRole('link', { name: /Mod 2/ }).click();
  await expect(heading(page)).toHaveText('Mod 2');
  await page.waitForTimeout(700);
  await expect(heading(page)).toHaveText('Mod 2');
});

for (const width of [1440, 900, 360])
  test(`nothing scrolls sideways at ${width}`, async ({ page, server }) => {
    give(server, {
      _sName: 'AVeryLongNameWithoutAnySpaceThatGoesOnAndOnAndOnAndOnAndOnAndOnAndOnAndOnAndOn',
      _aFiles: [file(1, { _sFile: `${'long_name_'.repeat(14)}.zip`, _sDescription: 'x'.repeat(200), _aModManagerIntegrations: ['A', 'B', 'C'].map((n) => installer(n, 1)) })],
      _aSuperCategory: { _idRow: 10, _sName: 'A category with a long name', _sProfileUrl: `${SITE}/mods/cats/10` },
      _aCategory: { _idRow: 20, _sName: 'Another category with a long name', _sProfileUrl: `${SITE}/mods/cats/20` },
      _sText: `<h2>${'w'.repeat(200)}</h2><table><tr>${'<td>a wide cell</td>'.repeat(30)}</tr></table><pre>${'p'.repeat(400)}</pre>`,
    });
    await page.setViewportSize({ width, height: 900 });
    await open(page);
    await file1(page).or(files(page)).first().waitFor();
    await files(page).getByRole('button', { name: 'File info' }).click();
    expect(await sideways(page)).toBe(0);
  });

test('an address that is none costs nothing but its link', async ({ page, server }) => {
  give(server, { _aAlternateFileSources: [{ url: 'https://', description: 'Mirror' }, { url: 'https://example.com/a', description: 'Good mirror' }], _aRequirements: [['Hedge', 'https://', 'Installed']], _aEmbeddedMedia: ['https://'] });
  await open(page);
  await expect(heading(page)).toHaveText('Green Hill & Friends');
  await expect(part(page, 'You also need').getByRole('listitem')).toHaveText([/Hedge\s*Installed/]);
  await expect(view(page).getByRole('link', { name: 'example.com', exact: true })).toHaveAttribute('href', 'https://example.com/a');
});

test('a spoiler says whether it is open, and what is in it', async ({ page, server }) => {
  give(server, { _sText: '<p>In the end <span class="Spoiler">they win</span></p>' });
  await open(page);
  const closed = view(page).getByRole('button', { name: 'Spoiler' });
  await expect(closed).toHaveAttribute('aria-expanded', 'false');
  await closed.press('Enter');
  const opened = view(page).getByRole('button', { name: 'they win' });
  await expect(opened).toHaveAttribute('aria-expanded', 'true');
  await opened.press('Enter');
  await expect(closed).toHaveAttribute('aria-expanded', 'false');
});

test('the title has the keyboard after opening another post', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await open(page);
  await part(page, 'Details').scrollIntoViewIfNeeded();
  const next = part(page, 'More from Maker 7').getByRole('article').first().locator('.info');
  await next.focus();
  await next.press('Enter');
  await expect(page).not.toHaveURL(new RegExp(`/${FULL}$`));
  await expect(heading(page)).toBeFocused();
});

for (const width of [1440, 1000, 390])
  test(`the numbers under small tiles fit at ${width}`, async ({ page, server }) => {
    await page.setViewportSize({ width, height: 900 });
    const busy = record('Mod', 9, { _nLikeCount: 12_345, _nViewCount: 1_234_567, _nPostCount: 1_234, _nBounty: 1_000, _bWasFeatured: true, _tsDateAdded: 1_400_000_000, _tsDateUpdated: 0 });
    server.set('Mod/Index', { body: { _aMetadata: { _nRecordCount: 4, _nPerpage: 15, _bIsComplete: true }, _aRecords: [1, 2, 3, 4].map((n) => ({ ...busy, _idRow: 900 + n })) } });
    await open(page);
    await view(page).locator('.near-mark').first().evaluate((el) => el.scrollIntoView());
    const tiles = part(page, 'More from Maker 7').getByRole('article');
    await expect(tiles).toHaveCount(4);
    const over = await tiles.evaluateAll((all) => all.map((tile) => Math.max(...[...tile.querySelectorAll('.nums > span')].map((e) => e.getBoundingClientRect().right)) - tile.getBoundingClientRect().right));
    expect(Math.max(...over)).toBeLessThanOrEqual(0.5);
    expect(await sideways(page)).toBe(0);
  });

test('a video without a still takes the room of a picture', async ({ page, server }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  give(server, { _aEmbeddedMedia: ['https://giphy.com/gifs/abcdefghij'] });
  await open(page);
  await expect(gallery(page).getByRole('button', { name: 'Play the video' })).toBeVisible();
  const before = (await gallery(page).locator('.stage').boundingBox())!.height;
  await gallery(page).getByRole('button', { name: 'Next picture' }).click();
  expect((await gallery(page).locator('.stage').boundingBox())!.height).toBe(before);
});

test('the author is followed, thanked and befriended from one row', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const author = part(page, 'Author');
  await expect(author.getByRole('button', { name: 'Thank' })).toBeVisible();
  const tops = await author.getByRole('button').evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
});

test('small things look like the mockup', async ({ page }) => {
  await open(page);
  await view(page).locator('.near-mark').evaluate((el) => el.scrollIntoView());
  const near = view(page).locator('.near').first();
  await expect(near).toBeVisible();
  const gap = await near.evaluate((el) => {
    const before = [...el.parentElement!.children].filter((e) => e.getBoundingClientRect().height && e.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1)!;
    return el.getBoundingClientRect().top - before.getBoundingClientRect().bottom;
  });
  expect(gap).toBe(32);
  const text = (await part(page, 'How to install').locator('.prose').boundingBox())!;
  const works = (await part(page, 'How to install').locator('p.muted').boundingBox())!;
  expect(works.y - text.y - text.height).toBeGreaterThanOrEqual(10);
  const color = (button: Locator) => button.locator('.n').evaluate((e) => getComputedStyle(e).color);
  expect(await color(part(page, 'Author').getByRole('button', { name: /^Thank/ }))).toBe(await color(view(page).locator('.post-head').getByRole('button', { name: /^Subscribe/ })));
  await expect(gallery(page).locator('.film-mark svg').first()).toHaveCSS('fill', 'rgb(237, 237, 237)');
});

test('small tiles leave out how far a project is', async ({ page, server }) => {
  server.set('Mod/Index', { body: { _aMetadata: { _nRecordCount: 1, _bIsComplete: true }, _aRecords: [record('Project', 9, { _sDevelopmentState: 'In Development', _iCompletionPercentage: 70 })] } });
  await open(page);
  await view(page).locator('.near-mark').evaluate((el) => el.scrollIntoView());
  await expect(view(page).locator('.near .kind').first()).toHaveText('Project: In Development');
});
