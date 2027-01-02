import type { Locator, Page } from '@playwright/test';
import { commentOf, commentsOf, FULL, fullMod, maker, ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, fixture, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const comments = (page: Page) => view(page).getByRole('region', { name: 'Comments' });
const top = (page: Page) => comments(page).locator('.thread > li');
const box = (page: Page) => comments(page).getByRole('textbox', { name: /^(Add a|Reply to|Edit this)/ });
const tool = (page: Page, name: string) => comments(page).getByRole('toolbar').getByRole('button', { name, exact: true });
const send = (page: Page) => comments(page).getByRole('button', { name: 'Post comment' });
const ADD = `Mod/${FULL}/Post/Add`;

const sent = (server: FakeSite) => server.hits.filter((h) => h.method !== 'GET').map((h) => ({ call: `${h.method} ${h.path}`, body: h.body.startsWith('{') ? JSON.parse(h.body) : h.body }));
const texts = (server: FakeSite) => sent(server).map((s) => s.body._sText);
const unlock = (server: FakeSite, ...names: string[]) => server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _aEnabledUnlocks: names } });

async function toComments(page: Page) {
  await page.goto(`/mods/${FULL}`, { waitUntil: 'commit' });
  await view(page).getByRole('button', { name: /^\S+ comments$/ }).click();
  await expect(top(page).first()).toBeVisible();
}
async function write(page: Page): Promise<Locator> {
  await toComments(page);
  await comments(page).getByRole('button', { name: 'Add comment' }).click();
  await expect(box(page)).toBeFocused();
  return box(page);
}
/** The markup so far, as the Source tab shows it. */
async function source(page: Page): Promise<string> {
  await comments(page).getByRole('button', { name: 'Source' }).click();
  const html = await comments(page).getByRole('textbox', { name: 'Source' }).inputValue();
  await comments(page).getByRole('button', { name: 'Write' }).click();
  return html;
}

test('a comment is sent once and stands on top', async ({ page, server }) => {
  server.set(ADD, { body: { _aPost: commentOf(900, { _aPoster: maker(ME), _sText: '<p>Lovely <strong>work</strong></p>' }) }, delayMs: 150 });
  await write(page);
  await expect(send(page)).toBeDisabled();
  await page.keyboard.type('Lovely ');
  await page.keyboard.press('Control+b');
  await page.keyboard.type('work');
  await expect(tool(page, 'Bold')).toHaveAttribute('aria-pressed', 'true');
  await expect(comments(page)).toContainText('35 characters including markup');
  await send(page).dblclick();
  await expect(top(page).first()).toContainText('Lovely work');
  await expect(box(page)).toHaveCount(0);
  await expect(comments(page).getByRole('heading', { name: 'Comments 24' })).toBeVisible();
  expect(sent(server)).toEqual([{ call: `POST ${ADD}`, body: { _sText: '<p>Lovely <strong>work</strong></p>', _aImages: [], _aImageFiles: [], _aMentionedMemberRowIds: [] } }]);
});

const EVERY: [string, string | null, string][] = [
  ['Bold', 'Control+b', '<p><strong>word</strong></p>'],
  ['Italic', 'Control+i', '<p><em>word</em></p>'],
  ['Underline', 'Control+u', '<p><u>word</u></p>'],
  ['Strikethrough', 'Control+Shift+s', '<p><s>word</s></p>'],
  ['Large heading', 'Control+Alt+1', '<h1>word</h1>'],
  ['Medium heading', 'Control+Alt+2', '<h2>word</h2>'],
  ['Small heading', 'Control+Alt+3', '<h3>word</h3>'],
  ['Bullet list', 'Control+Shift+8', '<ul><li><p>word</p></li></ul>'],
  ['Numbered list', 'Control+Shift+7', '<ol><li><p>word</p></li></ol>'],
  ['Code in the text', 'Control+e', '<p><code>word</code></p>'],
  ['Code block', 'Control+Alt+c', '<pre><code>word</code></pre>'],
  ['Spoiler', null, '<p><span class="Spoiler">word</span></p>'],
];
test('every button and shortcut makes the same markup as on GameBanana', async ({ page }) => {
  const field = await write(page);
  await field.pressSequentially('word');
  // An empty line follows a block, so there is always a place to type on.
  const html = async () => (await source(page)).replace(/<p><\/p>$/, '');
  const select = async () => {
    await field.getByText('word', { exact: true }).dblclick();
  };
  for (const [name, keys, made] of EVERY) {
    await select();
    await tool(page, name).click();
    expect.soft(await html(), name).toBe(made);
    await select();
    await tool(page, name).click();
    expect.soft(await html(), `${name} and back`).toBe('<p>word</p>');
    if (!keys) continue;
    await select();
    await page.keyboard.press(keys);
    expect.soft(await html(), keys).toBe(made);
    await field.focus();
    await page.keyboard.press('Control+z');
    expect.soft(await html(), `${keys} undone`).toBe('<p>word</p>');
  }
});

test('links, pictures, videos, lines, emoji and colours', async ({ page }) => {
  const field = await write(page);
  await field.pressSequentially('here');
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+l');
  const address = comments(page).getByRole('textbox', { name: 'Address' });
  await address.fill('javascript:alert(1)');
  await address.press('Enter');
  await expect(comments(page).getByRole('alert')).toHaveText('That is not the address of a page.');
  await address.fill('example.com/a');
  await address.press('Enter');
  await expect(field.getByRole('link', { name: 'here' })).toHaveAttribute('href', 'https://example.com/a');
  await expect(field).toBeFocused();
  await tool(page, 'Link').click();
  await comments(page).getByRole('button', { name: 'Remove link' }).click();
  await expect(field.getByRole('link')).toHaveCount(0);

  await page.keyboard.press('Control+a');
  await tool(page, 'Text colour').click();
  await comments(page).getByRole('button', { name: 'Red', exact: true }).click();
  await page.keyboard.press('End');
  await tool(page, 'Emoji').click();
  await comments(page).getByRole('button', { name: '👍' }).click();
  await tool(page, 'Picture from an address').click();
  await comments(page).getByRole('textbox', { name: 'Address of the picture' }).fill(`${SITE}/pictures/x.png`);
  await page.keyboard.press('Enter');
  expect(await source(page)).toBe(`<p><span class="RedColor">here👍</span><img src="${SITE}/pictures/x.png"></p>`);

  await field.press('Control+a');
  await page.keyboard.press('Delete');
  await tool(page, 'YouTube video').click();
  await comments(page).getByRole('textbox', { name: 'Address on YouTube' }).fill('https://example.com/watch');
  await page.keyboard.press('Enter');
  await expect(comments(page).getByRole('alert')).toHaveText('That is not the address of a YouTube video.');
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await expect(comments(page).getByRole('textbox', { name: 'Address on YouTube' })).toBeFocused();
  await comments(page).getByRole('textbox', { name: 'Address on YouTube' }).fill('https://www.youtube.com/watch?v=abcdefghijk');
  await page.keyboard.press('Enter');
  expect(await source(page)).toContain('<div data-youtube-video=""><iframe');
});

test('source and back keeps the text, without what does not belong', async ({ page, server }) => {
  await write(page);
  await comments(page).getByRole('button', { name: 'Source' }).click();
  const field = comments(page).getByRole('textbox', { name: 'Source' });
  await field.fill('<p onclick="x()">One <em>two</em><script>alert(1)</script></p><table><tbody><tr><td><p>cell</p></td></tr></tbody></table>');
  await comments(page).getByRole('button', { name: 'Write' }).click();
  await expect(box(page).locator('em')).toHaveText('two');
  await expect(box(page).getByRole('cell')).toHaveText('cell');
  await comments(page).getByRole('button', { name: 'Source' }).click();
  await expect(field).not.toHaveValue(/onclick|script/);
  await field.fill('<p>Only <b>this</b></p>');
  await send(page).click();
  await expect.poll(() => texts(server)).toEqual(['<p>Only <strong>this</strong></p>']);
});

test('a name after @ finds a member, who goes along', async ({ page, server }) => {
  const field = await write(page);
  await field.pressSequentially('Hi @maker');
  const list = comments(page).getByRole('listbox', { name: 'Members' });
  await expect(list.getByRole('option')).toHaveText(['Maker 5', 'Maker 55']);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(list).toHaveCount(0);
  await expect(field).toContainText('Hi @Maker 55');
  await send(page).click();
  await expect.poll(() => sent(server)[0]?.body._aMentionedMemberRowIds).toEqual(['55']);
  expect(texts(server)[0]).toMatch(/<a href="\/members\/55" data-type="mention" data-id="55" data-label="Maker 55"[^>]*>@Maker 55<\/a>/);
});

test('a draft stays until it is sent or thrown away', async ({ page }) => {
  const field = await write(page);
  await field.pressSequentially('Half a thought');
  await view(page).getByRole('navigation', { name: 'This mod' }).getByRole('link', { name: 'Updates' }).click();
  await expect(field).toBeHidden();
  await page.goBack({ waitUntil: 'commit' });
  await expect(field).toHaveText('Half a thought');

  await page.reload({ waitUntil: 'commit' });
  await view(page).getByRole('button', { name: /^\S+ comments$/ }).click();
  await comments(page).getByRole('button', { name: 'Go on with your comment' }).click();
  await expect(field).toHaveText('Half a thought');
  await comments(page).getByRole('button', { name: 'Discard' }).click();
  await expect(field).toBeVisible();
  await comments(page).getByRole('button', { name: 'Throw this text away?' }).click();
  await expect(field).toHaveCount(0);
  await comments(page).getByRole('button', { name: 'Add comment' }).click();
  await expect(field).toHaveText('');
  await comments(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(field).toHaveCount(0);
});

test('a refusal keeps the text and says why', async ({ page, server }) => {
  server.set(ADD, { status: 400, body: { _sErrorCode: 'INPUT', _aErrorData: { _sText: { _sErrorMessage: 'That is too short.' } } } });
  const field = await write(page);
  await field.pressSequentially('No');
  await send(page).click();
  await expect(comments(page).getByRole('alert')).toHaveText('That is too short.');
  await expect(field).toHaveText('No');
  await expect(send(page)).toBeEnabled();
});

test('a reply opens the replies and stands among them', async ({ page, server }) => {
  server.set('Post/2', { body: { _aPost: commentOf(901, { _aPoster: maker(ME), _sText: '<p>My answer</p>' }) } });
  await toComments(page);
  const second = top(page).nth(1);
  await second.getByRole('button', { name: 'Reply' }).click();
  await page.keyboard.type('My answer');
  await comments(page).locator('.write').getByRole('button', { name: 'Reply' }).click();
  await expect(second.locator('.replies').getByText('My answer')).toBeVisible();
  await expect(second.getByRole('button', { name: 'Hide replies' })).toBeVisible();
  expect(sent(server).map((s) => s.call)).toEqual(['POST Post/2']);
});

test('one\'s own comment can be changed and removed', async ({ page, server }) => {
  const own = { _aPoster: maker(ME), _aAccess: { Post_Reply: true, Post_Edit: true, Post_Trash: true } };
  server.set(`Mod/${FULL}/Posts`, { body: { _aMetadata: { _nRecordCount: 1, _bIsComplete: true }, _aRecords: [commentOf(50, own)] } });
  server.set('Post/50', { body: { _aPost: { _sText: '<p>Comment 50!</p>', _tsDateModified: 9 } } });
  await toComments(page);
  await expect(top(page).getByRole('link', { name: 'Report' })).toHaveCount(0);
  await top(page).getByRole('button', { name: 'Edit' }).click();
  await expect(box(page)).toHaveText('Comment 50');
  await expect(comments(page).getByRole('button', { name: 'Cancel' })).toBeVisible();
  await page.keyboard.type('!');
  await comments(page).getByRole('button', { name: 'Save' }).click();
  await expect(top(page)).toContainText('Comment 50!');
  await expect(top(page)).toContainText('edited');
  expect(sent(server)[0]).toMatchObject({ call: 'PATCH Post/50', body: { _idRow: 50, _sText: '<p>Comment 50!</p>' } });

  server.set('Post/50', { body: { _aPost: { _nStatus: '3' } } });
  await top(page).getByRole('button', { name: 'Remove' }).click();
  await top(page).getByRole('button', { name: 'Remove this comment?' }).click();
  await expect(top(page)).toContainText('This comment was removed');
  expect(sent(server)[1]!.call).toBe('DELETE Post/50');
});

test('an author pins, and a refusal is shown', async ({ page, server }) => {
  const rights = { Post_Pin: true, Post_Trash: true };
  server.set(`Mod/${FULL}/Posts`, { body: { _aMetadata: { _nRecordCount: 1, _bIsComplete: true }, _aRecords: [commentOf(50, { _aAccess: rights })] } });
  server.set('Post/50/Pin', { body: { _aPost: { _iPinLevel: 3, _aAccess: { Post_Unpin: true } } } });
  await toComments(page);
  await expect(top(page).getByRole('link', { name: 'Remove on GameBanana' })).toHaveAttribute('href', `${SITE}/posts/50`);
  await top(page).getByRole('button', { name: 'Pin', exact: true }).click();
  await expect(top(page)).toContainText('Pinned');
  server.set('Post/50/Pin', { status: 403, body: { _sErrorCode: 'NO', _sErrorMessage: 'Not today.' } });
  await top(page).getByRole('button', { name: 'Unpin' }).click();
  await expect(top(page).getByRole('alert')).toHaveText('Not today.');
});

test('stamps are chosen together, and locked ones say why', async ({ page, server }) => {
  server.set('Post/2/Stamp', { body: { _aStamps: [{ _sTitle: 'Agree', _sCategory: 'positive', _nCount: 1 }, { _sTitle: 'Rude', _sCategory: 'negative', _nCount: 1 }] } });
  await toComments(page);
  const second = top(page).nth(1);
  await second.getByRole('button', { name: 'Stamp', exact: true }).click();
  await expect(second.getByRole('button', { name: 'Agree' })).toHaveAttribute('aria-pressed', 'true');
  await expect(second.getByRole('button', { name: 'Cookie' })).toHaveCount(0);
  await second.getByRole('button', { name: 'Show the locked stamp' }).click();
  await expect(second.getByRole('button', { name: 'Cookie' })).toBeDisabled();
  await second.getByRole('button', { name: 'Rude' }).click();
  await second.getByRole('button', { name: 'Place stamps' }).click();
  await expect(second.getByRole('button', { name: /Agree 1.*Rude 1/ })).toBeVisible();
  expect(sent(server)).toEqual([{ call: 'PATCH Post/2/Stamp', body: { _aStampIds: ['1', '2'] } }]);
});

test('more stamps keep those placed before, also when the answer about them is slow', async ({ page, server }) => {
  const placed = (...names: string[]) => server.set('Post/2/Stamp', { body: { _aStamps: names.map((name) => ({ _sTitle: name, _sCategory: 'positive', _nCount: 1 })) } });
  server.set('Post/2/AccessorStamps', { body: [] });
  placed('Agree');
  await toComments(page);
  const second = top(page).nth(1);
  const open = () => second.getByRole('button', { name: 'Stamp', exact: true }).click();
  await open();
  await second.getByRole('button', { name: 'Agree' }).click();
  await second.getByRole('button', { name: 'Place stamps' }).click();
  await expect(second.getByRole('button', { name: 'Place stamps' })).toHaveCount(0);
  server.set('Post/2/AccessorStamps', { body: ['1'], delayMs: 800 });
  placed('Agree', 'Rude');
  await open();
  await second.getByRole('button', { name: 'Rude' }).click();
  await second.getByRole('button', { name: 'Place stamps' }).click();
  await expect.poll(() => sent(server).map((s) => s.body._aStampIds)).toEqual([['1'], ['1', '2']]);
});

test('stamps you placed elsewhere stay when you add one before the answer about them is there', async ({ page, server }) => {
  server.set('Post/2/AccessorStamps', { body: [] });
  await toComments(page);
  const second = top(page).nth(1);
  const stamp = second.getByRole('button', { name: 'Stamp', exact: true });
  await stamp.click();
  await expect(second.getByRole('button', { name: 'Agree' })).toHaveAttribute('aria-pressed', 'false');
  await stamp.click();
  // Pinning is a change to the comments, so the picker asks again.
  server.set('Post/1/Stamp', { body: { _aStamps: [] } });
  const first = top(page).first();
  await first.getByRole('button', { name: 'Stamp', exact: true }).click();
  await first.getByRole('button', { name: 'Place stamps' }).click();
  await expect(first.getByRole('button', { name: 'Place stamps' })).toHaveCount(0);
  server.set('Post/2/AccessorStamps', { body: ['1'], delayMs: 600 });
  await stamp.click();
  await second.getByRole('button', { name: 'Rude' }).click();
  await expect(second.getByRole('button', { name: 'Agree' })).toHaveAttribute('aria-pressed', 'true');
  await expect(second.getByRole('button', { name: 'Rude' })).toHaveAttribute('aria-pressed', 'true');
});

test('pictures and free styles only for who unlocked them', async ({ page, server }) => {
  await write(page);
  await expect(comments(page).getByText('Add pictures')).toHaveCount(0);
  await expect(tool(page, 'Highlight')).toHaveCount(0);

  unlock(server, 'post_images', 'inline_styles');
  server.set('Post/ImageUpload', { body: { _sFile: 'up.png', _sBaseUrl: `${SITE}/pictures` } });
  await page.reload({ waitUntil: 'commit' });
  await view(page).getByRole('button', { name: /^\S+ comments$/ }).click();
  await comments(page).getByRole('button', { name: 'Add comment' }).click();
  await page.keyboard.type('Look');
  await page.keyboard.press('Control+a');
  await tool(page, 'Centre').click();
  await comments(page).locator('input[type=file]').setInputFiles({ name: 'mine.png', mimeType: 'image/png', buffer: Buffer.from('x') });
  await expect(comments(page).getByRole('button', { name: 'Remove picture' })).toBeVisible();
  await send(page).click();
  await expect.poll(() => sent(server).at(-1)?.body).toMatchObject({ _sText: '<p style="text-align: center;">Look</p>', _aImageFiles: ['up.png'], _aImages: [{ _sFile: 'up.png' }] });
});

test('on a phone the button for a comment stands on the left', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await toComments(page);
  const button = (await comments(page).getByRole('button', { name: 'Add comment' }).boundingBox())!;
  const head = (await comments(page).locator('.head').boundingBox())!;
  expect(button.x).toBe(head.x);
});

test('what the author asks is read first, and pasted text is filtered', async ({ page, server }) => {
  server.set(`Mod/${FULL}/ProfilePage`, { body: fullMod(FULL, { _sFeedbackInstructions: '<h1>Rules</h1><p>Be kind</p>' }) });
  const field = await write(page);
  await expect(comments(page)).toContainText('Maker 7 asks you to read this first');
  await expect(comments(page)).toContainText('Be kind');
  await expect(comments(page).locator('.asks').getByText('Rules')).toHaveCSS('font-size', '16px');
  await field.evaluate((element) => {
    const data = new DataTransfer();
    data.setData('text/html', '<p onclick="x()" style="font-size: 90px">Pasted <a href="javascript:alert(1)">link</a><img src="data:image/png;base64,AA"></p>');
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(field).toHaveText('Pasted link');
  expect(await source(page)).toBe('<p>Pasted link</p>');
});

test('nothing to write with for guests and on locked comments', async ({ page, server }) => {
  server.set(`Mod/${FULL}/ProfilePage`, { body: fullMod(FULL, { _sCommentsMode: 'locked' }) });
  await toComments(page);
  await expect(comments(page).getByRole('button', { name: /^(Add comment|Reply|Stamp)$/ })).toHaveCount(0);
  asGuest(server);
  server.set(`Mod/${FULL}/ProfilePage`, { body: fullMod(FULL) });
  server.set(`Mod/${FULL}/Posts`, commentsOf(3)(new URLSearchParams()));
  await page.reload({ waitUntil: 'commit' });
  await expect(comments(page)).toContainText('Log in to add a comment.');
  await expect(comments(page).getByRole('button', { name: /^(Add comment|Reply|Stamp)$/ })).toHaveCount(0);
});

test('the format bar is one stop for Tab', async ({ page }) => {
  await write(page);
  await page.keyboard.press('Shift+Tab');
  await expect(tool(page, 'Bold')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(tool(page, 'Italic')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(tool(page, 'Shortcuts')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(comments(page)).toContainText('Ctrl+Shift+Z');
});

/** To another post and back, without loading the page again. */
async function visitAnother(page: Page) {
  await view(page).locator('.near .tiles .info').first().click();
  await expect(page).not.toHaveURL(new RegExp(`/${FULL}$`));
  await page.goBack({ waitUntil: 'commit' });
  await view(page).getByRole('button', { name: /^\S+ comments$/ }).click();
}

test('a comment on its way cannot be sent again from its draft', async ({ page, server }) => {
  server.set(ADD, { body: { _aPost: commentOf(900) }, delayMs: 2500 });
  const field = await write(page);
  await field.pressSequentially('Only once');
  await send(page).click();
  await visitAnother(page);
  await comments(page).getByRole('button', { name: 'Go on with your comment' }).click();
  await expect(send(page)).toBeDisabled();
  await expect(comments(page).getByRole('status').filter({ hasText: 'on its way' })).toBeVisible();
  await expect(field).toHaveCount(0);
  await expect(comments(page).getByRole('button', { name: 'Add comment' })).toBeVisible();
  expect(sent(server)).toHaveLength(1);
});

test('without an answer it says that the comment may be there', async ({ page, server }) => {
  server.set(ADD, { status: 504 });
  const field = await write(page);
  await field.pressSequentially('Hello');
  await send(page).click();
  await expect(comments(page).getByRole('alert')).toContainText('it may have worked');
  await expect(field).toHaveText('Hello');
});

test('nothing typed while a comment is sent gets lost', async ({ page, server }) => {
  server.set(ADD, { status: 403, body: { _sErrorCode: 'NO', _sErrorMessage: 'Not now.' }, delayMs: 500 });
  const field = await write(page);
  await field.pressSequentially('Hello');
  await send(page).click();
  await expect(comments(page).locator('.sheet')).toHaveAttribute('contenteditable', 'false');
  await expect(comments(page).getByRole('alert')).toHaveText('Not now.');
  await expect(comments(page).locator('.sheet')).toHaveAttribute('contenteditable', 'true');
});

test('a draft that was thrown away stays away when a picture arrives late', async ({ page, server }) => {
  unlock(server, 'post_images');
  server.set('Post/ImageUpload', { body: { _sFile: 'up.png', _sBaseUrl: `${SITE}/pictures` }, delayMs: 700 });
  const field = await write(page);
  await field.pressSequentially('Never mind');
  await comments(page).locator('input[type=file]').setInputFiles({ name: 'mine.png', mimeType: 'image/png', buffer: Buffer.from('x') });
  await comments(page).getByRole('button', { name: 'Discard' }).click();
  await comments(page).getByRole('button', { name: 'Throw this text away?' }).click();
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('bgbui.draft')))).toEqual([]);
});

test('a new comment stays when the others arrive after it', async ({ page, server }) => {
  server.set(ADD, { body: { _aPost: commentOf(900, { _sText: '<p>First!</p>' }) } });
  server.set(`Mod/${FULL}/Posts`, (query) => ({ ...commentsOf(3)(query), delayMs: 1500 }));
  await page.goto(`/mods/${FULL}`, { waitUntil: 'commit' });
  await view(page).getByRole('button', { name: /^\S+ comments$/ }).click();
  await comments(page).getByRole('button', { name: 'Add comment' }).click();
  await box(page).pressSequentially('First!');
  await send(page).click();
  await expect(top(page)).toHaveCount(1);
  await expect.poll(() => top(page).count()).toBeGreaterThan(1);
  await expect(top(page).first()).toContainText('First!');
});

test('a double click does not remove a comment', async ({ page, server }) => {
  server.set(`Mod/${FULL}/Posts`, { body: { _aMetadata: { _nRecordCount: 1, _bIsComplete: true }, _aRecords: [commentOf(50, { _aPoster: maker(ME), _aAccess: { Post_Trash: true } })] } });
  await toComments(page);
  await top(page).getByRole('button', { name: 'Remove' }).dblclick();
  await expect(top(page).getByRole('button', { name: 'Remove this comment?' })).toBeVisible();
  expect(sent(server)).toEqual([]);
});

test('the keyboard stays where it was after a panel or the editor closes', async ({ page }) => {
  await write(page);
  await tool(page, 'Link').click();
  await expect(comments(page).getByRole('textbox', { name: 'Address' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(tool(page, 'Link')).toBeFocused();
  await comments(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(comments(page).getByRole('button', { name: 'Add comment' })).toBeFocused();
  await top(page).nth(1).getByRole('button', { name: 'Reply', exact: true }).click();
  await comments(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(top(page).nth(1).getByRole('button', { name: 'Reply', exact: true })).toBeFocused();
});

test('the text looks as it is meant while it is written', async ({ page }) => {
  const field = await write(page);
  await tool(page, 'Small heading').click();
  await page.keyboard.type('Head');
  await expect(field.locator('h3')).toHaveCSS('font-size', '16px');
  await page.keyboard.press('Enter');
  await tool(page, 'Spoiler').click();
  await page.keyboard.type('they win');
  await page.mouse.move(0, 0);
  await expect(field.locator('.Spoiler')).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
  const pad = (await comments(page).locator('.pad').boundingBox())!;
  expect((await field.boundingBox())!.width).toBeGreaterThan(pad.width - 4);
  await comments(page).getByRole('button', { name: 'Source' }).click();
  await expect(comments(page).getByRole('textbox', { name: 'Source' })).toHaveCSS('border-top-width', '0px');
});

test('the member that Enter would choose is announced', async ({ page }) => {
  const field = await write(page);
  await field.pressSequentially('Hi @maker');
  const options = comments(page).getByRole('listbox', { name: 'Members' }).getByRole('option');
  await expect(options).toHaveCount(2);
  await page.keyboard.press('ArrowDown');
  await expect(field).toHaveAttribute('aria-activedescendant', (await options.nth(1).getAttribute('id')) ?? 'none');
  await page.keyboard.press('Enter');
  await expect(field).not.toHaveAttribute('aria-activedescendant');
});

test('the empty field says what it is for', async ({ page }) => {
  const field = await write(page);
  const hint = () => field.locator('p').first().evaluate((e) => getComputedStyle(e, '::before').content);
  expect(await hint()).toBe('"Write something"');
  await page.keyboard.type('Hi');
  expect(await hint()).toBe('none');
  expect(await source(page)).toBe('<p>Hi</p>');
});

test('a long request to those who comment keeps the field in sight', async ({ page, server }) => {
  server.set(`Mod/${FULL}/ProfilePage`, { body: fullMod(FULL, { _sFeedbackInstructions: '<p>Please read this.</p>'.repeat(40) }) });
  await write(page);
  expect((await comments(page).locator('.asks').boundingBox())!.height).toBeLessThanOrEqual(200);
});

test('the second click of a double click takes no other picture out', async ({ page, server }) => {
  unlock(server, 'post_images');
  await write(page);
  const out = comments(page).getByRole('button', { name: 'Remove picture' });
  for (const [i, name] of ['a.png', 'b.png', 'c.png'].entries()) {
    server.set('Post/ImageUpload', { body: { _sFile: name, _sBaseUrl: `${SITE}/pictures` } });
    await comments(page).locator('input[type=file]').setInputFiles({ name, mimeType: 'image/png', buffer: Buffer.from(name) });
    await expect(out).toHaveCount(i + 1);
  }
  await out.first().dblclick();
  await expect(out).toHaveCount(2);
});
