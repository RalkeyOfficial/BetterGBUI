import type { Locator, Page } from '@playwright/test';
import type { Need, PostValues } from '../../src/form/values';
import { LEAST } from '../fixtures/filled.ts';
import { modForm, nameOf } from '../fixtures/forms.ts';
import { png } from '../fixtures/pictures.ts';
import { FULL } from '../fixtures/posts.ts';
import { expect, test } from './extension';
import { forgetPosts, keepPost, openDraft } from './posting';

/** What someone runs into who fills in the form by hand: what they see of it, where they end up, and what a click does. */
const view = (page: Page) => page.locator('bgbui-view');
const part = (page: Page, name: string) => view(page).getByRole('region', { name, exact: true });
const fold = (page: Page, name: string) => view(page).locator('.upd-fold').filter({ has: page.getByRole('button', { name: new RegExp(`^${name}`) }) });
const inside = (root: Locator, name: string | RegExp) => root.getByRole('button', { name, exact: typeof name === 'string' });
const foot = (page: Page) => view(page).locator('.add-foot');
const ask = (page: Page) => foot(page).getByRole('alert');
const next = (page: Page) => foot(page).getByRole('button', { name: /^Next: / });
const box = (page: Page) => view(page).getByRole('dialog');
const editor = (page: Page, name: string) => view(page).locator(`.ProseMirror[aria-label="${name}"]`);

const SIZES = [[1440, 900], [360, 740]] as const;
const person = (id: string, name: string, more = {}) => ({ id, name, role: 'Art', url: '', member: 0, me: false, ...more });
const ME_ROW = LEAST.credits[0]!.people[0]!;
const need = (id: string, name: string, more: Partial<Need> = {}): Need => ({ id, kind: 'mod', name, url: 'https://a.example/b', level: 'Required', state: 'Installed', ...more });
async function begin(page: Page, step: string, values: Partial<PostValues> = {}): Promise<void> {
  await keepPost(page, values);
  await openDraft(page, step);
  await expect(view(page).getByRole('list', { name: 'Steps' })).toBeVisible();
}
/** What of it is between the bars, or in the box that scrolls. */
const inSight = (what: Locator) => what.evaluate((element) => {
  const root = element.getRootNode() as ShadowRoot;
  const body = element.closest('.modal-body');
  const sight = body?.getBoundingClientRect() ?? { top: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop), bottom: root.querySelector('.add-foot')!.getBoundingClientRect().top };
  const { top, bottom } = element.getBoundingClientRect();
  return top >= sight.top - 1 && bottom <= sight.bottom + 1;
});
/** The line with the cursor, below the tools of its editor and above the bar. */
const cursor = (page: Page) => view(page).evaluate((host) => {
  const root = host.shadowRoot!;
  const text = root.activeElement!.closest('.ProseMirror')!;
  const selection = (root as ShadowRoot & { getSelection?: () => Selection }).getSelection?.() ?? getSelection()!;
  const at = selection.focusNode!;
  const line = at.nodeType === 1 ? (at as Element).getBoundingClientRect() : (() => { const range = document.createRange(); range.setStart(at, selection.focusOffset); return range.getBoundingClientRect(); })();
  const tools = text.parentElement!.parentElement!.querySelector('[role="toolbar"]')!.getBoundingClientRect();
  const foot = root.querySelector('.add-foot')!.getBoundingClientRect();
  const own = text.getBoundingClientRect();
  return { above: Math.min(foot.top, own.bottom) - line.bottom >= 0, below: line.top - Math.max(tools.bottom, own.top) >= 0 };
});
const SEEN = { above: true, below: true };

test.afterEach(async ({ page }) => {
  await page.goto('/apps/123');
  await forgetPosts(page);
});

for (const [width, height] of SIZES) {
  test(`at ${width} pixels, what is typed stays above the bar`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await begin(page, 'text', { body: '<p>One</p>' });
    await editor(page, 'Body').click();
    await page.keyboard.press('Control+End');
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Enter');
      await page.keyboard.type('x');
      if (i % 5 === 0) expect(await cursor(page), `line ${i}`).toEqual(SEEN);
    }
    expect(await cursor(page)).toEqual(SEEN);
    await page.keyboard.press('Control+Home');
    await expect.poll(() => cursor(page)).toEqual(SEEN);
  });

  test(`at ${width} pixels, a heading to start with puts the cursor in sight`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await begin(page, 'text', { body: '' });
    for (const name of ['What it does', 'What is in it', 'Good to know', 'Known problems']) {
      await inside(view(page).locator('.add-starts').first(), name).click();
      await expect.poll(() => cursor(page), name).toEqual(SEEN);
    }
  });

  test(`at ${width} pixels, a field that gets the focus is not behind the bar`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await begin(page, 'credits', { who: 'us', credits: [{ id: 'h', name: 'Key Authors', people: [ME_ROW, ...['Ann', 'Bo', 'Cy', 'Di', 'Ed', 'Flo'].map((name, i) => person(`q${i}`, name))] }] });
    await part(page, 'Authors').getByLabel('Name', { exact: true }).first().focus();
    const focused = () => view(page).evaluate((host) => {
      const field = host.shadowRoot!.activeElement?.closest('input:not([type="radio"])');
      if (!field) return true;
      const { top, bottom } = field.getBoundingClientRect();
      return top >= parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) && bottom <= host.shadowRoot!.querySelector('.add-foot')!.getBoundingClientRect().top;
    });
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      expect(await focused(), `after ${i + 1} times Tab`).toBe(true);
    }
  });

  test(`at ${width} pixels, suggestions stand above the bar`, async ({ page, server }) => {
    await page.setViewportSize({ width, height });
    server.set('Util/Search/Results', { body: { _aRecords: [] } });
    await begin(page, 'credits', { credits: [...LEAST.credits, { id: 'i', name: '', people: [person('q', 'Ann')] }] });
    const name = part(page, 'Authors').getByLabel('Name of this heading').last();
    const list = part(page, 'Authors').getByRole('listbox');
    for (const block of ['end', 'center', 'start'] as const) {
      await name.evaluate((field, block) => (field.scrollIntoView({ block }), (field as HTMLElement).focus({ preventScroll: true })), block);
      await page.keyboard.type('ri');
      await expect(list).toBeVisible();
      expect(await inSight(list), block).toBe(true);
      await name.fill('');
      await page.keyboard.press('Escape');
    }
  });
}

test('the second click of a double click takes nothing out', async ({ page }) => {
  const four = ['Ann', 'Bo', 'Cy', 'Di'];
  await begin(page, 'credits', {
    who: 'us', others: '',
    credits: [{ id: 'h', name: 'Key Authors', people: [ME_ROW, ...four.map((name, i) => person(`q${i}`, name))] }, ...['One', 'Two', 'Three'].map((name) => ({ id: name, name, people: [] }))],
    needs: 'yes', requirements: four.map((name) => need(name, name)),
    alt: four.map((name) => ({ name, url: `https://${name}.example` })),
    files: four.map((name) => ({ id: `${name}-file`, name: `${name}.zip`, size: 1, about: 'x', version: '' })),
    pictures: four.map((name) => ({ id: name, name: `${name}.png`, caption: '' })),
    tags: four, helpers: ['7', '8', '9'],
  });
  const authors = part(page, 'Authors');
  await inside(authors, 'Remove Bo').dblclick();
  await expect(authors.locator('.add-crew > li')).toHaveCount(4);
  await inside(authors, 'Remove Two').dblclick();
  await expect(authors.locator('.add-heads > section')).toHaveCount(3);

  const studios = fold(page, 'Contributing Studios');
  await inside(studios, /^Contributing Studios/).click();
  await studios.getByRole('group', { name: 'Chosen studios' }).getByRole('button').nth(0).dblclick();
  await expect(studios.getByRole('group', { name: 'Chosen studios' }).getByRole('button')).toHaveCount(2);

  await openStep(page, 'Installing');
  await inside(part(page, 'Requirements'), 'Remove Bo').dblclick();
  await expect(part(page, 'Requirements').locator('.add-needs > li')).toHaveCount(3);
  // A key is pressed once.
  await inside(part(page, 'Requirements'), 'Remove Ann').focus();
  await page.keyboard.press('Enter');
  await expect(part(page, 'Requirements').locator('.add-needs > li')).toHaveCount(2);

  await openStep(page, 'Files');
  await inside(view(page), 'Remove Bo.zip').dblclick();
  await expect(view(page).locator('.add-files > li')).toHaveCount(3);
  await inside(fold(page, 'Alternate'), /^Alternate/).click();
  await inside(fold(page, 'Alternate'), 'Remove https://Bo.example').dblclick();
  await expect(fold(page, 'Alternate').locator('.add-lines > li')).toHaveCount(3);

  await openStep(page, 'Pictures');
  await inside(view(page), 'Remove Bo.png').dblclick();
  await expect(view(page).locator('.add-pic')).toHaveCount(3);

  await openStep(page, 'Text');
  await inside(fold(page, 'Tags'), /^Tags/).click();
  await fold(page, 'Tags').locator('.add-chosen-tags button').nth(1).dblclick();
  await expect(fold(page, 'Tags').locator('.add-chosen-tags button')).toHaveCount(3);
});
const openStep = (page: Page, name: string) => view(page).getByRole('list', { name: 'Steps' }).getByRole('button', { name }).click();

test('Tab only changes the steps of a list at the start of an item', async ({ page }) => {
  await begin(page, 'text', { body: '<ul><li>One</li><li>Two</li></ul><p>Last</p><table><tbody><tr><td>A</td><td>B</td></tr></tbody></table>' });
  const text = editor(page, 'Body');
  const before = await text.evaluate((one) => one.textContent);
  const to = async (words: string, key = 'End') => {
    await text.getByText(words, { exact: true }).click();
    await page.keyboard.press(key);
  };
  for (const words of ['Two', 'Last'])
    for (const key of ['Tab', 'Shift+Tab']) {
      await to(words);
      await page.keyboard.press(key);
      await expect(text, `${key} in ${words}`).not.toBeFocused();
      await expect(text.locator('ul ul')).toHaveCount(0);
      await expect(text.locator(':scope > ul > li')).toHaveCount(2);
    }
  await to('Last', 'Home');
  await page.keyboard.press('Tab');
  await expect(text).not.toBeFocused();
  await expect(text.locator(':scope > ul > li')).toHaveText(['One', 'Two']);

  await to('Two', 'Home');
  // The editor hears a moment later where the cursor went.
  await page.waitForTimeout(100);
  await page.keyboard.press('Tab');
  await expect(text.locator('ul ul')).toHaveText('Two');
  await expect(text).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(text.locator('ul ul')).toHaveCount(0);
  await expect(text).toBeFocused();
  // In a table it goes to the next cell.
  await to('A');
  await page.keyboard.press('Tab');
  await expect(text).toBeFocused();
  expect(await text.evaluate((one) => one.textContent)).toBe(before);
});

test('and in a comment too', async ({ page }) => {
  await page.goto(`/mods/${FULL}`, { waitUntil: 'commit' });
  await view(page).getByRole('button', { name: /^\d\S* comments?$/ }).click();
  await inside(view(page), 'Add comment').click();
  const text = view(page).getByRole('region', { name: 'Comments' }).locator('.ProseMirror');
  await expect(text).toBeFocused();
  await page.keyboard.press('Control+Shift+8');
  await page.keyboard.type('One');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Two');
  await expect(text.locator('li')).toHaveCount(2);
  await page.keyboard.press('Tab');
  await expect(text).not.toBeFocused();
  await expect(text.locator('ul ul')).toHaveCount(0);
});

test('a heading to start with has a line to write on below it, also when more follow', async ({ page }) => {
  await begin(page, 'text', { body: '' });
  const starts = view(page).locator('.add-starts').first();
  for (const name of ['What it does', 'Good to know', 'What is in it']) await inside(starts, name).click();
  const parts = () => editor(page, 'Body').evaluate((text) => [...text.children].map((one) => `${one.tagName} ${one.textContent}`.trim()));
  expect(await parts()).toEqual(['H2 What it does', 'P', 'H2 Good to know', 'P', 'H2 What is in it', 'UL', 'P']);
});

for (const [width, height] of SIZES)
  test(`at ${width} pixels, a box on Check begins at its top`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await begin(page, 'check', { others: 'yes', credits: [...LEAST.credits, { id: 'i', name: 'Included Work', people: Array.from({ length: 9 }, (_, i) => person(`p${i}`, `Person ${i}`, i === 8 ? { role: '' } : {})) }], license: { id: 'own', name: '', own: '<p>Be nice</p>', rights: ['', '', '', '', '', '', ''] } });
    const open = view(page).locator('.add-open');
    await expect(open.getByRole('listitem').filter({ hasText: 'Say what Person 8 made.' })).toBeVisible();
    await view(page).locator('button[data-parts~="license"]').first().click();
    await expect(box(page).locator('select.add-license')).toBeFocused();
    expect(await inSight(box(page).getByRole('heading', { name: 'License', level: 3, exact: true }))).toBe(true);
    await box(page).getByRole('button', { name: 'Done' }).click();
    for (let i = 0; i < (await open.getByRole('button').count()); i++) {
      await open.getByRole('button').nth(i).click();
      await expect(box(page)).toBeVisible();
      await expect.poll(() => view(page).evaluate((host) => {
        const now = host.shadowRoot!.activeElement!;
        const sight = now.closest('.modal-body')!.getBoundingClientRect();
        const { top, bottom } = now.getBoundingClientRect();
        return top >= sight.top && Math.min(bottom, top + 40) <= sight.bottom;
      }), `row ${i}`).toBe(true);
      // Only what is in it scrolls, and not its title and button.
      expect(await box(page).evaluate((dialog) => dialog.scrollTop), `row ${i}`).toBe(0);
      await box(page).getByRole('button', { name: 'Done' }).click();
    }
  });

test('what is asked for is where the focus goes', async ({ page }) => {
  await begin(page, 'check', {
    others: 'yes',
    credits: [...LEAST.credits, { id: 'i', name: 'Included Work', people: [person('q', 'Ann'), person('r', 'Bo', { role: '' })] }],
    files: [{ id: 'f', name: 'f.zip', size: 5, about: 'Main', version: '' }, { id: 'f', name: 'g.zip', size: 5, about: '', version: '' }].map((one, i) => ({ ...one, id: i ? 'g' : 'f' })),
    needs: 'yes', requirements: [need('a', 'One'), need('b', 'Two', { url: 'see discord' })],
    alt: [{ name: 'Mega', url: 'https://mega.example' }, { name: 'GitHub', url: '' }],
  });
  const open = view(page).locator('.add-open');
  const line = (name: string) => open.getByRole('listitem').filter({ has: page.locator('b').getByText(name, { exact: true }) });
  const go = async (name: string) => line(name).getByRole('button').click();
  const done = () => box(page).getByRole('button', { name: 'Done' }).click();

  await expect(line('Authors')).toContainText('Say what Bo made.');
  await go('Authors');
  await expect(box(page).getByRole('listitem', { name: 'Bo', exact: true }).getByLabel('What they made or did')).toBeFocused();
  await done();
  await expect(line('Requirements')).toContainText('“see discord” is not a web address. A web address looks like https://example.com/something.');
  await go('Requirements');
  const two = box(page).getByRole('listitem', { name: 'Two', exact: true });
  await expect(two.getByLabel('Link')).toBeFocused();
  // While it is being typed it says nothing.
  await two.getByLabel('Name', { exact: true }).focus();
  await expect(two.getByRole('alert')).toHaveText('“see discord” is not a web address. A web address looks like https://example.com/something.');
  await done();
  await expect(line('Alternate File Sources')).toContainText('Add the link of GitHub, or take it out.');
  await go('Alternate File Sources');
  await expect(box(page).getByLabel('Link to the download 2', { exact: true })).toBeFocused();
  await done();
  // The second one was not kept with the post, so there is nothing to fill in.
  await expect(line('Files').getByRole('button')).toHaveText(/^Show it/);
  await go('Files');
  await expect(box(page).getByRole('listitem', { name: 'g.zip' })).toBeFocused();
});

test('on a phone what is wrong with a link has the whole width of its row', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const wide = async (row: Locator) => {
    const said = (await row.getByRole('alert').boundingBox())!;
    const field = (await row.locator('input[aria-label="Link"]').boundingBox())!;
    return [Math.round(said.x - field.x), Math.round(said.width - field.width)];
  };
  await begin(page, 'credits', { others: 'yes', credits: [...LEAST.credits, { id: 'i', name: 'Included Work', people: [person('q', 'Ann', { url: 'see discord' })] }] });
  expect(await wide(part(page, 'Authors').getByRole('listitem', { name: 'Ann' }))).toEqual([0, 0]);
  await begin(page, 'installing', { needs: 'yes', requirements: [need('a', 'One', { url: 'see discord' })] });
  expect(await wide(part(page, 'Requirements').getByRole('listitem', { name: 'One' }))).toEqual([0, 0]);
});

test('of two files the one without a description is named, and gets the focus', async ({ page }) => {
  const zip = (name: string) => ({ name, mimeType: '', buffer: Buffer.from(name) });
  await begin(page, 'files', { files: [], version: '1.0' });
  await view(page).locator('.add-drop input').setInputFiles([zip('a.zip'), zip('b.zip')]);
  await view(page).getByLabel('Description of a.zip').fill('All of it');
  await next(page).click();
  await expect(ask(page)).toContainText('Say what is in b.zip, so people know which one to take.');
  await inside(ask(page), 'Fill it in').click();
  await expect(view(page).getByLabel('Description of b.zip')).toBeFocused();
});

test('a picture that is refused is shown, and not to be filled in', async ({ page }) => {
  await begin(page, 'pictures', { media: ['https://youtu.be/acY0lgw8T2E'] });
  const picture = (name: string, width: number, height: number, at: number) => ({ name, mimeType: 'image/png', buffer: png(width, height, () => [at, 40, 90, 255]) });
  await view(page).locator('.add-drop input').setInputFiles([picture('tiny.png', 20, 20, 1)]);
  await expect(view(page).locator('.add-pic').filter({ hasText: 'tiny.png' }).getByRole('alert')).toBeVisible();
  await next(page).click();
  await expect(inside(ask(page), 'Fill it in')).toHaveCount(0);
  await inside(ask(page), 'Show it').click();
  const tile = view(page).getByRole('listitem', { name: 'tiny.png' });
  await expect(tile).toBeFocused();
  expect(await inSight(tile.locator('.add-pic-name'))).toBe(true);
});

test('a required part is done when what it needs is there', async ({ page }) => {
  await begin(page, 'credits', { who: '', credits: [], others: '' });
  const authors = part(page, 'Authors');
  const mark = authors.locator('.upd-needed, .upd-wanted, .upd-done').first();
  await expect(mark).toHaveText('Required');
  await authors.getByRole('radio', { name: 'I made it with others' }).click();
  await expect(mark).toContainText('Filled in');
  await next(page).click();
  await expect(ask(page).getByRole('listitem').filter({ hasText: 'Authors' })).toBeVisible();
});

test('no AI is only marked when that is what it says', async ({ page }) => {
  await begin(page, 'credits', { ai: {} });
  const none = inside(part(page, 'AI Usage'), 'No AI was used');
  await expect(none).toHaveAttribute('aria-pressed', 'false');
  await expect(none.locator('.icon')).toHaveCount(0);
  await none.click();
  await expect(none).toHaveAttribute('aria-pressed', 'true');
  await expect(none.locator('.icon')).toHaveCount(1);
  await part(page, 'AI Usage').getByRole('radiogroup').first().getByRole('radio').last().check();
  await expect(none).toHaveAttribute('aria-pressed', 'false');
});

test('with someone else as an author it is made with others, until a click says otherwise', async ({ page }) => {
  await begin(page, 'credits');
  const authors = part(page, 'Authors');
  const who = (name: string) => authors.getByRole('radio', { name, exact: true });
  await expect(who('I made it')).toBeChecked();
  await inside(authors, 'Add someone under Key Authors').click();
  await expect(who('I made it')).toBeChecked();
  await page.keyboard.type('Ann');
  await expect(who('I made it with others')).toBeChecked();
  await who('I made it').click();
  await expect(who('I made it')).toBeChecked();
  await expect(authors.getByRole('listitem', { name: 'Ann' })).toBeVisible();
});

test('work of others is not asked for when someone else is credited already', async ({ page }) => {
  await begin(page, 'credits', { who: 'us', others: '', credits: [{ id: 'h', name: 'Key Authors', people: [ME_ROW, person('a', 'Ann')] }, { id: 'i', name: 'Testers', people: [person('q', 'Bo')] }] });
  const authors = part(page, 'Authors');
  await authors.getByRole('radio', { name: 'Yes', exact: true }).click();
  await expect(authors.getByRole('radio', { name: 'Yes', exact: true })).toBeChecked();
  await expect(authors.locator('.add-heads > section')).toHaveCount(2);
  await openStep(page, 'Check');
  await expect(view(page).getByText('Add what others made, with their name.')).toHaveCount(0);
});

test('your own row asks what you did', async ({ page }) => {
  await begin(page, 'credits', { who: 'us', credits: [{ id: 'h', name: 'Key Authors', people: [ME_ROW, person('a', 'Ann')] }] });
  const rows = part(page, 'Authors').locator('.add-crew > li');
  await expect(rows.nth(0).getByPlaceholder('What you made or did')).toBeVisible();
  await expect(rows.nth(1).getByPlaceholder('What they made or did')).toBeVisible();
});

test('what has to be gone needs no link', async ({ page }) => {
  await begin(page, 'installing', { needs: 'yes', requirements: [need('a', 'Old one', { url: '', state: 'Uninstalled' }), need('b', 'Loader', { url: '' })] });
  const rows = part(page, 'Requirements').locator('.add-needs > li');
  await expect(rows.nth(0).getByPlaceholder('Link (optional)')).toBeVisible();
  await expect(rows.nth(1).getByPlaceholder('Link to get it')).toBeVisible();
  await expect(part(page, 'Requirements')).toContainText('Add a link for Loader, so people can find it.');
});

test('the version says it is from a name only while that file is the first', async ({ page }) => {
  const zip = (name: string) => ({ name, mimeType: '', buffer: Buffer.from(name) });
  const taken = part(page, 'Version').getByText('Taken from the name of your file');
  const choose = async () => {
    await begin(page, 'files', { files: [], version: '' });
    await view(page).locator('.add-drop input').setInputFiles([zip('mod-1.2.zip'), zip('other.zip')]);
    await expect(part(page, 'Version').getByRole('textbox')).toHaveValue('1.2');
    await expect(taken).toBeVisible();
  };
  await choose();
  await inside(view(page), /^Move mod-1.2.zip down/).click();
  await expect(taken).toHaveCount(0);
  await inside(view(page), /^Move mod-1.2.zip up/).click();
  await expect(taken).toBeVisible();
  await inside(view(page), 'Remove mod-1.2.zip').click();
  await expect(taken).toHaveCount(0);
  await expect(part(page, 'Version').getByRole('textbox')).toHaveValue('1.2');
});

test('pictures go back to the order of before they were sorted', async ({ page }) => {
  const shot = (name: string, at: number) => ({ name, mimeType: 'image/png', buffer: png(400, 100, () => [at, 40, 90, 255]) });
  await begin(page, 'pictures', { pictures: [] });
  await view(page).locator('.add-drop input').setInputFiles([shot('c.png', 1), shot('a.png', 2), shot('b.png', 3)]);
  const names = view(page).locator('.add-pic-name');
  await expect(names).toHaveText(['a.png', 'b.png', 'c.png']);
  await inside(view(page), 'Move c.png earlier, now 3 of 3').click();
  await inside(view(page), 'Sort by name').click();
  await expect(names).toHaveText(['a.png', 'b.png', 'c.png']);
  await inside(view(page), 'Back to your own order').click();
  await expect(names).toHaveText(['a.png', 'c.png', 'b.png']);
  await inside(view(page), 'Sort by name').click();
  await inside(view(page), /^Move a.png/).last().click();
  await expect(inside(view(page), 'Sort by name')).toBeVisible();
  await expect(inside(view(page), 'Back to your own order')).toHaveCount(0);
});

test('a long name keeps its end', async ({ page }) => {
  const long = (end: string) => `a-very-long-name-for-something-that-changes-all-of-the-colors-in-the-whole-game-${end}`;
  await page.setViewportSize({ width: 360, height: 740 });
  await begin(page, 'pictures', { pictures: [{ id: 'a', name: long('v1.2.png'), caption: '' }, { id: 'b', name: 'b.png', caption: '' }], files: [{ id: 'f', name: long('v1.2.zip'), size: 5, about: '', version: '' }] });
  const cut = (what: Locator) => what.evaluate((name) => name.scrollWidth > name.clientWidth || name.scrollHeight > name.clientHeight + 2);
  const picture = view(page).locator('.add-pic-name').first();
  await expect(picture).toHaveText(/^a-very-long.*….*v1\.2\.png$/);
  await expect(picture).toHaveAttribute('title', long('v1.2.png'));
  expect(await cut(picture)).toBe(false);
  await openStep(page, 'Files');
  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(view(page).locator('.add-files b')).toHaveText(long('v1.2.zip'));
    expect(await cut(view(page).locator('.add-files b'))).toBe(false);
  }
});

test('on a phone the hint in the description of a file fits', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const fits = (at: number) => view(page).locator('.add-file-in input').nth(at).evaluate((field: HTMLInputElement) => {
    const style = getComputedStyle(field);
    const pen = document.createElement('canvas').getContext('2d')!;
    pen.font = style.font;
    return pen.measureText(field.placeholder).width <= field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  });
  const file = { id: 'f', name: 'f.zip', size: 5, about: '', version: '' };
  await begin(page, 'files', { files: [file, { ...file, id: 'a', name: 'g.zip' }] });
  expect(await fits(0)).toBe(true);
  await inside(view(page), 'Remove g.zip').click();
  expect(await fits(0)).toBe(true);
});

test('a license with that choice says what the same means', async ({ page }) => {
  await begin(page, 'license');
  const said = part(page, 'License').getByText('means that they have to give others the same permission with their version.');
  await expect(said).toHaveCount(0);
  await part(page, 'License').locator('select.add-license').selectOption('by-sa');
  await expect(said).toHaveText('“If they allow the same” means that they have to give others the same permission with their version.');
});

test('a table of contents of your own choice stands on Check', async ({ page }) => {
  await begin(page, 'check');
  const row = view(page).locator('button[data-parts="toc"]');
  await expect(view(page).locator('button[data-parts="issues"]')).toBeVisible();
  await expect(row).toHaveCount(0);
  await begin(page, 'check', { plain: { TableOfContentsToggle: 'true' } });
  await expect(row).toBeVisible();
  await row.click();
  await expect(box(page)).toContainText('Table Of Contents');
});

test('a form that changed can be asked for again', async ({ page, server }) => {
  server.set('/mods/add', { body: modForm(3).replaceAll(nameOf('Name'), 'x'.repeat(32)).replace('id="Name"', 'id="Nome"') });
  await begin(page, 'text');
  await expect(view(page).getByRole('alert').first()).toContainText('GameBanana changed its form');
  server.set('/mods/add', { body: modForm(3) });
  await inside(view(page), 'Try again').click();
  await expect(view(page).getByText('GameBanana changed its form')).toHaveCount(0);
  await expect(view(page).getByRole('textbox', { name: 'Mod Title' })).toHaveValue(LEAST.title);
});

test('a text that is asked for gets the cursor, and not what stands above it', async ({ page }) => {
  await begin(page, 'check', { body: '<p>Short</p>', install: '', license: { id: 'own', name: '', own: '', rights: ['', '', '', '', '', '', ''] } });
  const line = (name: string) => view(page).locator('.add-open').getByRole('listitem').filter({ has: page.locator('b').getByText(name, { exact: true }) });
  for (const [name, label] of [['License', 'Text of your license'], ['Body', 'Body'], ['Installation Instructions', 'Installation Instructions']] as const) {
    await line(name).getByRole('button').click();
    await expect(box(page).locator(`.ProseMirror[aria-label="${label}"]`)).toBeFocused();
    await box(page).getByRole('button', { name: 'Done' }).click();
  }
  // What our editor does not know is shown as its source.
  await begin(page, 'check', { body: '<p>Short</p><marquee>x</marquee>' });
  await line('Body').getByRole('button').click();
  await expect(box(page).getByRole('textbox', { name: 'Source' })).toBeFocused();
});

test('a long line in a code block goes along with the cursor', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await begin(page, 'text', { body: '<pre><code>short</code></pre>' });
  const code = editor(page, 'Body').locator('pre');
  /** Whether the cursor is between the left and the right of the block. */
  const isSeen = () => code.evaluate((pre) => {
    const root = pre.getRootNode() as ShadowRoot & { getSelection?: () => Selection };
    const { focusNode, focusOffset } = root.getSelection?.() ?? getSelection()!;
    const range = document.createRange();
    range.setStart(focusNode!, focusOffset);
    const { left } = range.getClientRects()[0] ?? (focusNode as Element).getBoundingClientRect();
    const block = pre.getBoundingClientRect();
    return left >= block.left && left <= block.right;
  });
  await code.click();
  await page.keyboard.press('End');
  await page.keyboard.type(' and then a line that is a lot longer than a phone is wide');
  expect(await code.evaluate((pre) => pre.scrollLeft)).toBeGreaterThan(0);
  expect(await isSeen()).toBe(true);
  // The next line begins at the left.
  await page.keyboard.press('Enter');
  expect(await code.evaluate((pre) => pre.scrollLeft)).toBe(0);
  await page.keyboard.type('x');
  expect(await isSeen()).toBe(true);
});

test('after Enter in a link, what is typed next is not wrong yet', async ({ page }) => {
  await begin(page, 'files', { alt: [] });
  const sources = fold(page, 'Alternate');
  await inside(sources, /^Alternate/).click();
  await sources.getByLabel('Link to the download 1').first().click();
  await page.keyboard.type('see');
  await expect(sources.getByRole('alert')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(sources.getByRole('alert')).toBeVisible();
  await page.keyboard.type(' d');
  await expect(sources.getByRole('alert')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(sources.getByRole('alert')).toContainText('“see d” is not a web address.');
});
