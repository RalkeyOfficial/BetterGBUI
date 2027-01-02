import type { Locator, Page } from '@playwright/test';
import { FULL_FORM, FULL_SENT, LEAST, LEAST_SENT, sentWith } from '../fixtures/filled.ts';
import { modForm, nameOf, refusedForm, textForm } from '../fixtures/forms.ts';
import { png } from '../fixtures/pictures.ts';
import { ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, faint, fixture, quiet, SITE, test as base } from './extension';
import { DRAFT, forgetPosts, isPosted, keepPost, keptPosts, openDraft, postButton, press, sentFor } from './posting';

/** Another tab of the same browser. */
const test = base.extend<{ other: Page }>({
  other: async ({ browserWithExtension }, use) => {
    const other = await browserWithExtension.newPage();
    await use(other);
    if (!other.isClosed()) await other.close();
  },
});

const view = (page: Page) => page.locator('bgbui-view');
const part = (page: Page, name: string) => view(page).getByRole('region', { name, exact: true });
const fold = (page: Page, name: string) => view(page).locator('.upd-fold').filter({ has: page.getByRole('button', { name: new RegExp(`^${name}`) }) });
const unfold = (page: Page, name: string) => fold(page, name).getByRole('button').first().click();
const inside = (root: Locator, name: string) => root.getByRole('button', { name, exact: true });
const button = (page: Page, name: string) => view(page).getByRole('button', { name, exact: true });
const box = (page: Page, name: string) => view(page).getByRole('textbox', { name, exact: true });
const radio = (root: Locator, group: string | RegExp, name: string) => root.getByRole('radiogroup', { name: group }).getByRole('radio', { name, exact: true });
const next = (page: Page, name: string) => view(page).getByRole('button', { name: `Next: ${name}` }).click();
const heading = (page: Page, name: string) => view(page).getByRole('heading', { name, exact: true, level: 2 });
const note = (page: Page) => view(page).locator('.add-sent');
const open = (page: Page) => view(page).locator('.add-open li');
const modal = (page: Page, name: string | RegExp) => view(page).getByRole('dialog', { name });
const toast = (page: Page) => view(page).getByText('Posted', { exact: true });
const access = (page: Page) => view(page).getByRole('combobox', { name: 'Who can see it' });

const shot = (name: string, color: number) => ({ name, mimeType: 'image/png', buffer: png(400, 100, () => [color, 40, 90, 255]) });
const zip = (name: string) => ({ name, mimeType: '', buffer: Buffer.from(`the bytes of ${name}`) });
const now = () => Math.floor(Date.now() / 1000);
const TITLE = LEAST.title;
/** Long enough for a good post. */
const ABOUT = 'This changes the first level of the game, with other colors, more rings and a second way through the hill. Two + "three" = 5% of <b>.';

/** How often a post went out. */
const sends = (server: FakeSite) => server.count('/mods/add', 'POST');
/** Waits until nothing happens any more, and gives how often it went out and how many posts there are. */
async function made(server: FakeSite): Promise<[sends: number, posts: number]> {
  await quiet(server);
  return [sends(server), server.posted.length];
}
/** Answers a post with this, one time for each. After that GameBanana does it itself. */
const answerPost = (server: FakeSite, ...replies: Exclude<Parameters<FakeSite['set']>[1], Function>[]) => server.set('/mods/add', (_, method) => (method === 'POST' ? replies.shift() : undefined));
const draftOf = async (page: Page) => (await keptPosts(page))[`New/${DRAFT}`];
const marks = async (page: Page) => {
  const draft = await draftOf(page);
  return draft && { sent: draft.sent, went: draft.value.went !== undefined };
};
const ticketOf = (server: FakeSite, name: string) => server.arrived.find((one) => one.name === name)!.given;
/** The pictures and files as GameBanana gets them, with the tickets they got. */
const shots = (server: FakeSite, ...list: [name: string, caption: string][]) => JSON.stringify(list.flatMap(([name, value]) => [{ name: '_sCaption', value }, { name: '_sTicketId', value: ticketOf(server, name)[0] }]));
const files = (server: FakeSite, ...list: [name: string, about: string, version: string][]) => JSON.stringify(list.map(([name, about, version]) => [{ name: '_sDescription', value: about }, { name: '_sVersion', value: version }, { name: '_idFileRow', value: ticketOf(server, name)[0] }, { name: '_sUploadReceiptId', value: ticketOf(server, name)[1] }]));
/** All that went out but the token. */
const sentOnce = (server: FakeSite) => {
  expect(server.posted).toHaveLength(1);
  const { entries } = server.posted[0]!;
  expect(entries.at(-1)![0]).toBe('FormName');
  return entries.slice(0, -1);
};
/** What the browser itself asks, which gets a yes. */
const answering = (page: Page) => {
  const questions: string[] = [];
  page.on('dialog', (dialog) => (questions.push(dialog.type()), void dialog.accept()));
  return questions;
};

test.beforeEach(({ server }) => {
  server.set('/responders/us', { body: 'false' });
  server.set('/responders/sar', { body: JSON.stringify({ All: { 'Made with': ['Blender'] } }) });
  server.set('Mod/Categories', (query) => ({ body: Number(query.get('_idCategoryRow') ?? 0) ? [] : [{ _idRow: 103, _sName: 'UI & more', _nItemCount: 331, _nCategoryCount: 0, _sIconUrl: '' }] }));
});
test.afterEach(async ({ page }) => {
  await page.goto('/apps/123');
  await forgetPosts(page);
});

/** From the page to add something to the form of a mod. */
async function start(page: Page): Promise<void> {
  await page.goto('/add', { waitUntil: 'commit' });
  await view(page).locator('.add-games a').filter({ hasText: 'Celeste' }).first().click();
  await view(page).getByRole('link', { name: /^Mod / }).click();
  await expect(heading(page, 'Files')).toBeVisible();
}
const addFiles = (page: Page, ...list: { name: string; mimeType: string; buffer: Buffer }[]) => view(page).locator('.add-drop input').setInputFiles(list);

test('a mod from the first page to its own page, with something in every part', async ({ page, server }) => {
  test.setTimeout(90_000);
  await start(page);
  // One after the other, because those that come together are put in order by name.
  await addFiles(page, zip('mod.zip'));
  await addFiles(page, zip('extra.zip'));
  await box(page, 'Description of mod.zip').fill('Main');
  await box(page, 'Version of mod.zip').fill('1.0');
  await box(page, 'Description of extra.zip').fill('Without the hat');
  await part(page, 'Version').getByRole('textbox').fill('1.0');
  await unfold(page, 'Alternate File Sources');
  await box(page, 'Link to the download 1').fill('a.example/mod.zip');
  await box(page, 'Name, such as GitHub 1').fill('Mirror');
  await next(page, 'Installing');

  await part(page, 'Requirements').getByRole('radio', { name: 'Yes, it needs something' }).check();
  const needs = part(page, 'Requirements');
  await needs.locator('.add-picks').getByRole('button', { name: /^Mod or program/ }).click();
  await needs.getByLabel('Name').fill('Loader');
  await needs.getByLabel('Link').fill('https://a.example/loader');
  await needs.locator('.add-picks').getByRole('button', { name: /^Something else/ }).click();
  await needs.getByLabel('Name').nth(1).fill('16 GB');
  await box(page, 'Installation Instructions').click();
  await page.keyboard.type('Unzip');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Play');
  await unfold(page, '1-Click Support');
  await fold(page, '1-Click Support').getByRole('radio', { name: 'None' }).check();
  await next(page, 'Pictures');

  await addFiles(page, shot('b.png', 20));
  await addFiles(page, shot('a.png', 200));
  await box(page, 'Caption of a.png').fill('The "first" one');
  await unfold(page, 'Video');
  await box(page, 'Link 1').fill('https://www.youtube.com/watch?v=abcdefghijk');
  await next(page, 'Text');

  await box(page, 'Mod Title').fill(TITLE);
  await part(page, 'Category').locator('.add-tile').getByRole('button').first().click();
  await box(page, 'Subtitle').fill('Run through the hill');
  await box(page, 'Body').click();
  await page.keyboard.type(ABOUT);
  for (const name of ['Flashing Lights & Patterns', 'Alcohol Use']) await inside(part(page, 'Content Ratings'), name).click();
  await unfold(page, 'Tags');
  await inside(fold(page, 'Tags'), 'Blender').click();
  await fold(page, 'Tags').getByRole('textbox', { name: 'Your own tag' }).fill('cute');
  await page.keyboard.press('Enter');
  await unfold(page, 'DevNotes');
  await box(page, 'DevNotes').click();
  await page.keyboard.type('Notes');
  await next(page, 'Credits');

  const authors = part(page, 'Authors');
  await radio(authors, 'Who made it?', 'I made it').click();
  await authors.getByLabel('What they made or did').fill('Models');
  await radio(authors, 'Is anything in it', 'Yes').click();
  const included = authors.getByRole('region', { name: 'Included Work', exact: true });
  await included.getByLabel('Name', { exact: true }).fill('Ann');
  await included.getByLabel('What they made or did').fill('The music');
  await included.getByLabel('Link', { exact: true }).fill('https://ann.example/a?b=1&c=2');
  await part(page, 'Is this a port?').getByRole('radio', { name: 'No' }).click();
  const ai = part(page, 'AI Usage');
  await inside(ai, 'No AI was used').click();
  await radio(ai, 'Code/Logic', 'Moderate').check();
  await radio(ai, 'Audio', 'N/A').check();
  await unfold(page, 'Contributing Studios');
  await fold(page, 'Contributing Studios').getByRole('searchbox').fill('studio');
  await fold(page, 'Contributing Studios').getByRole('group', { name: 'Studios found' }).getByRole('button').first().click();
  await next(page, 'License');

  const license = part(page, 'License');
  await license.getByRole('combobox', { name: 'License' }).selectOption({ label: 'Another license, or my own text' });
  await license.getByRole('textbox', { name: 'Text of your license' }).fill('Be nice');
  await unfold(page, 'Paid Content');
  await fold(page, 'Paid Content').getByRole('radio', { name: 'Freemium' }).check();
  await next(page, 'Settings');

  for (const [name, choice] of [['Comments Mode', 'Buddies'], ['Issues', 'Disabled'], ['Donations', 'Enabled'], ['Donate Ripe Promo', 'Disabled'], ['Table Of Contents', 'Enabled']] as const) {
    await unfold(page, name);
    await fold(page, name).getByRole('radio', { name: choice }).check();
  }
  await unfold(page, 'Comment Instructions');
  await box(page, 'Comment Instructions').click();
  await page.keyboard.type('Ask');
  await unfold(page, 'Jam');
  await fold(page, 'Jam').getByRole('combobox').selectOption('Summer Jam (ID: 22)');
  await next(page, 'Check');

  await expect(open(page)).toHaveCount(0);
  await expect(view(page).getByText('Nothing is missing. This is a complete post.')).toBeVisible();
  expect(sends(server)).toBe(0);
  await postButton(page).click();
  await isPosted(page);
  await expect(toast(page)).toBeVisible();
  await expect(view(page).getByRole('heading', { name: TITLE })).toBeVisible();
  expect(await made(server)).toEqual([1, 1]);
  expect(server.hits.find((hit) => hit.method === 'POST' && hit.path === '/mods/add')).toMatchObject({ query: '?gameid=3', loggedIn: true, headers: { origin: SITE, 'content-type': 'application/x-www-form-urlencoded' } });
  // The page it goes to is only asked for, and nothing is sent to it.
  expect(server.hits.filter((hit) => hit.method === 'POST' && hit.path.startsWith('/mods/9'))).toEqual([]);
  expect(sentOnce(server)).toEqual(sentWith({
    Name: [['', TITLE]],
    Category: [['', '3'], ['_chld', '103']],
    Article: [['', `<p>${ABOUT.replace('<b>', '&lt;b&gt;')}</p>`]],
    Description: [['', 'Run through the hill']],
    CommentInstructions: [['', '<p>Ask</p>']],
    ContentRatings: [['[]', 'au'], ['[]', 'ps']],
    Ported: [['', 'false']],
    WhoIsTheCreator: [['', 'true']],
    SubmissionAuthors: [
      ['[1][group_name]', 'Key Authors'], ['[1][author_userids][]', String(ME)], ['[1][author_names][]', 'Sam'], ['[1][author_offsite_urls][]', ''], ['[1][author_roles][]', 'Models'],
      ['[2][group_name]', 'Included Work'], ['[2][author_userids][]', ''], ['[2][author_names][]', 'Ann'], ['[2][author_offsite_urls][]', 'https://ann.example/a?b=1&c=2'], ['[2][author_roles][]', 'The music'],
    ],
    ContributingStudios: [['[]', '12']],
    License: [['', '<p>Be nice</p>']],
    // None of its questions was answered.
    LicenseChecklist: [['[_bIsEnabled]', 'true'], ['[_aOptions][1]', 'ask'], ['[_aOptions][2]', 'ask'], ['[_aOptions][3]', 'ask'], ['[_aOptions][4]', 'ask'], ['[_aOptions][5]', 'ask'], ['[_aOptions][6]', 'no'], ['[_aOptions][7]', 'ask']],
    Screenshots: [['', shots(server, ['b.png', ''], ['a.png', 'The "first" one'])]],
    Files: [['', files(server, ['mod.zip', 'Main', '1.0'], ['extra.zip', 'Without the hat', ''])]],
    EmbeddedMedia: [['[]', 'https://www.youtube.com/watch?v=abcdefghijk']],
    AlternateFileSources: [['[_aUrls][]', 'https://a.example/mod.zip'], ['[_aDescriptions][]', 'Mirror']],
    Tags: [['[]', 'Made with: Blender'], ['[]', 'cute']],
    InstallationInstructions: [['', '<p>Unzip</p><p>Play</p>']],
    Requirements: [
      ['[_aDescriptions][]', 'Loader'], ['[_aUrls][]', 'https://a.example/loader'], ['[_aActions][]', '1'], ['[_aActionRecommendations][]', '1'],
      ['[_aDescriptions][]', '16 GB'], ['[_aUrls][]', ''], ['[_aActions][]', '1'], ['[_aActionRecommendations][]', '< select >'],
    ],
    AiUsage: [['[art]', 'no'], ['[code]', 'mo'], ['[audio]', 'na'], ['[concept]', 'no'], ['[profile]', 'no']],
    Version: [['', '1.0']],
    Jam: [['', '22']],
    DevNotes: [['', '<p>Notes</p>']],
    DonateToggle: [['', 'true']],
    DonateRipeToggle: [['', 'false']],
    TableOfContentsToggle: [['', 'true']],
    IssuesToggle: [['', 'false']],
    CommentsMode: [['', 'buddies']],
    PaidContent: [['', 'freemium']],
    OCMMSupport: [['[mode]', 'disable_all']],
  }));
  expect(server.arrived.map(({ name, bytes }) => [name, bytes.length]).sort()).toEqual([shot('a.png', 200), shot('b.png', 20), zip('extra.zip'), zip('mod.zip')].map(({ name, buffer }) => [name, buffer.length]));
  // Nothing of it stays behind.
  expect(await keptPosts(page)).toEqual({});
});

test('a mod with only what GameBanana needs', async ({ page, server }) => {
  await start(page);
  await press(page);
  const stops = view(page).locator('.add-lacks');
  // It goes to the first one, and names them all.
  await expect(heading(page, 'Files')).toBeVisible();
  await expect(stops).toHaveText(/^It is not posted yet\. It still needs a file, 2 pictures, a title, a category, a text, who made it, whether it is a port and AI use\./);
  await expect(view(page).getByText('Still needed: a file, 2 pictures, a title and 5 more')).toBeVisible();
  await addFiles(page, zip('mod.zip'));
  await inside(stops, '2 pictures').click();
  await addFiles(page, shot('a.png', 20), shot('b.png', 200));
  await inside(stops, 'a title').click();
  await expect(box(page, 'Mod Title')).toBeFocused();
  await page.keyboard.type('Least');
  await part(page, 'Category').locator('.add-tile').getByRole('button').first().click();
  await box(page, 'Body').click();
  await page.keyboard.type('Hello');
  await press(page);
  await expect(heading(page, 'Credits')).toBeVisible();
  await radio(part(page, 'Authors'), 'Who made it?', 'I made it').click();
  await part(page, 'Is this a port?').getByRole('radio', { name: 'No' }).click();
  await inside(part(page, 'AI Usage'), 'No AI was used').click();
  await expect(stops).toHaveCount(0);
  expect(await made(server)).toEqual([0, 0]);

  // Nothing that only makes it better is in the way.
  await view(page).getByRole('list', { name: 'Steps' }).getByRole('button', { name: 'Check' }).click();
  await expect(view(page).getByRole('heading', { name: 'You can post this, and it can still be better' })).toBeVisible();
  await expect(open(page).locator('b')).toContainText(['Version', 'Requirements', 'Installation Instructions']);
  await postButton(page).click();
  await isPosted(page);
  expect(await made(server)).toEqual([1, 1]);
  expect(sentOnce(server)).toEqual(sentWith({
    Name: [['', 'Least']],
    Category: [['', '3'], ['_chld', '103']],
    Article: [['', '<p>Hello</p>']],
    Ported: [['', 'false']],
    WhoIsTheCreator: [['', 'true']],
    SubmissionAuthors: [['[1][group_name]', 'Key Authors'], ['[1][author_userids][]', String(ME)], ['[1][author_names][]', 'Sam'], ['[1][author_offsite_urls][]', ''], ['[1][author_roles][]', '']],
    Screenshots: [['', shots(server, ['a.png', ''], ['b.png', ''])]],
    Files: [['', files(server, ['mod.zip', '', ''])]],
    AiUsage: [['[art]', 'no'], ['[code]', 'no'], ['[audio]', 'no'], ['[concept]', 'no'], ['[profile]', 'no']],
  }));
});

/** The entries of a post that was kept, for this game and with the tickets its files got now. */
const asKept = (server: FakeSite, all: [string, string][]) => all.map(([name, value]): [string, string] => [name, name === nameOf('Category') ? '3' : name === nameOf('Screenshots') ? shots(server, ['b.png', ''], ['a.png', 'The "first" one']) : name === nameOf('Files') ? files(server, ['f.zip', 'Main', '1.0']) : value]);
test('a post that was kept goes out as it was filled in, and what was not goes as the form has it', async ({ page, server }) => {
  for (const [values, sent] of [[FULL_FORM, FULL_SENT], [LEAST, LEAST_SENT]] as const) {
    server.arrived.length = 0;
    await keepPost(page, values);
    await openDraft(page);
    await expect(access(page)).toBeVisible();
    await postButton(page).click();
    await isPosted(page);
    expect(server.posted.at(-1)!.entries.slice(0, -1)).toEqual(asKept(server, sent));
  }
  expect(await made(server)).toEqual([2, 2]);
  // The made-up site shows both on their pages, and with the member only the one that is not private.
  await page.goto('/mods/900001', { waitUntil: 'commit' });
  await expect(view(page).getByRole('heading', { name: TITLE })).toBeVisible();
  await page.goto(`/members/submissions/sublog/${ME}`, { waitUntil: 'commit' });
  await expect(view(page).locator('.tile')).toHaveCount(1);
  await expect(view(page).locator('.tile')).toContainText(TITLE);
});

test('a text that GameBanana starts with keeps the empty line in front of it', async ({ page, server }) => {
  await keepPost(page);
  server.set('/mods/add', (_, method) => (method === 'GET' ? { body: textForm() } : undefined));
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  await postButton(page).click();
  await expect(note(page)).toBeVisible();
  await quiet(server);
  const sent = server.hits.find((hit) => hit.method === 'POST' && hit.path === '/mods/add')!;
  expect(new URLSearchParams(sent.body).get(nameOf('DevNotes'))).toBe('\r\nAfter an empty line');
  expect(await made(server)).toEqual([1, 0]);
});

test('two clicks, Enter and a click, and keys that are held down send one post', async ({ page, server }) => {
  const ways: [string, () => Promise<unknown>][] = [
    ['two clicks', () => postButton(page).dblclick()],
    ['Enter and a click', async () => {
      await postButton(page).focus();
      await page.keyboard.press('Enter');
      await postButton(page).click({ force: true });
    }],
    ['three clicks in one go', () => postButton(page).evaluate((one: HTMLElement) => (one.click(), one.click(), one.click()))],
    ['a key that is held down', async () => {
      await postButton(page).focus();
      for (let i = 0; i < 5; i++) await page.keyboard.down('Enter');
      await page.keyboard.up('Enter');
    }],
  ];
  for (const [i, [what, act]] of ways.entries()) {
    await keepPost(page, { title: what });
    await openDraft(page);
    await expect(access(page)).toBeVisible();
    // Long enough to click while it is on its way.
    answerPost(server, { delayMs: 400 });
    await act();
    await expect(postButton(page)).toHaveAttribute('aria-busy', 'true');
    await postButton(page).click({ force: true });
    await isPosted(page);
    expect(await made(server), what).toEqual([i + 1, i + 1]);
  }
});

test('while it sends, nothing can be changed, the page says what it waits for, and leaving asks first', async ({ page, server }) => {
  await keepPost(page);
  // The file goes up as soon as the form opens.
  server.set('/responders/jfuare', { delayMs: 2500 });
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  const questions = answering(page);
  answerPost(server, { delayMs: 2500 });
  await postButton(page).click();
  const foot = view(page).locator('.add-foot');
  await expect(foot).toContainText('Waiting for your uploads. Your post goes out after that.');
  expect((await draftOf(page))!.sent).toBe(false);
  await expect(foot).toContainText('Waiting for GameBanana. Keep this page open.');
  // It is marked before anything goes out.
  await expect.poll(() => sends(server)).toBe(1);
  expect(await marks(page)).toEqual({ sent: true, went: true });
  await expect(view(page).locator('.add-step')).toHaveAttribute('inert', '');
  await expect(view(page).locator('.add-steps')).toHaveAttribute('inert', '');
  await expect(inside(foot, 'Back')).toBeDisabled();
  // Files that are dropped now go nowhere, and the browser does not open them either.
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(['late'], 'late.zip'));
    document.querySelector('bgbui-view')!.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true, composed: true }));
  });
  await page.locator('bgbui-bar a.logo').click();
  await expect(modal(page, 'Leave this page?')).toContainText('Your post is on its way to GameBanana. When you leave now, you do not see whether it worked.');
  await inside(modal(page, 'Leave this page?'), 'Stay here').click();
  expect(server.posted).toHaveLength(0);
  await isPosted(page);
  await expect(toast(page)).toBeVisible();
  expect(await made(server)).toEqual([1, 1]);
  expect(server.arrived.map(({ name }) => name)).not.toContain('late.zip');
  expect(questions).toEqual([]);
});

test('waiting for uploads can be stopped, and an upload that fails sends nothing', async ({ page, server }) => {
  await keepPost(page);
  server.set('/responders/jfuare', { delayMs: 60_000 });
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  await postButton(page).click();
  await button(page, 'Stop waiting').click();
  await expect(postButton(page)).not.toHaveAttribute('aria-busy', 'true');
  await expect(view(page).locator('.add-step')).not.toHaveAttribute('inert', '');
  expect(await marks(page)).toEqual({ sent: false, went: false });

  server.set('/responders/jfuare', { body: { files: [{ error: 'This file is not allowed' }] } });
  await page.reload({ waitUntil: 'commit' });
  await press(page);
  await expect(view(page).getByText('This file is not allowed').first()).toBeVisible();
  expect(await marks(page)).toEqual({ sent: false, went: false });
  expect(await made(server)).toEqual([0, 0]);
});

test('what GameBanana refuses stands at its part, the others at the top, and then it is posted', async ({ page, server }) => {
  await keepPost(page);
  const said = { Name: 'This name is taken', Status: 'You cannot hide this', Motto: 'Too short' };
  const more = `<fieldset id="Motto" class="OptionalInput"><legend><span class="Title">Your motto</span></legend><div class="InputHelp">A line.</div><input type="text" name="${nameOf('Motto')}" maxlength="20"></fieldset><fieldset class="Submit">`;
  const withMotto = (form: string) => form.replace('<fieldset class="Submit">', more);
  const form = withMotto(refusedForm(3, 'x', said)).replace('<fieldset id="Motto" class="OptionalInput">', '$&<p class="InputError RedColor">Too short</p>').replace('Please check the form</li>', '$&<li class="RedColor">You post too often</li>');
  let isRefused = true;
  server.set('/mods/add', (_, method) => (method === 'POST' ? (isRefused ? { body: form } : undefined) : undefined));
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  await postButton(page).click();
  await expect(box(page, 'Mod Title')).toBeFocused();
  await expect(part(page, 'Mod Title').getByRole('alert')).toHaveText('This name is taken');
  await expect(part(page, 'Mod Title').getByText('Filled in')).toHaveCount(0);
  await expect(part(page, 'Subtitle').getByText('Filled in')).toHaveCount(0);
  await expect(part(page, 'Category').getByText('Filled in')).toHaveCount(1);
  await expect(note(page).getByRole('listitem')).toHaveText(['Mod Title: This name is taken', 'Who can see it: You cannot hide this', /Motto.*: Too short/, 'You post too often']);
  expect(await made(server)).toEqual([1, 0]);
  // The draft is as it was, and the browser still knows that it went out once.
  expect(await marks(page)).toEqual({ sent: false, went: true });
  expect((await draftOf(page))!.value.values.title).toBe(TITLE);
  // Nothing stops someone who sends it again, and what was changed says no more.
  await box(page, 'Mod Title').fill('Another name');
  await expect(part(page, 'Mod Title').getByRole('alert')).toHaveCount(0);
  isRefused = false;
  await press(page);
  await isPosted(page);
  expect(await made(server)).toEqual([2, 1]);
  expect(sentFor(server)('Name')).toEqual([['', 'Another name']]);
  expect(await keptPosts(page)).toEqual({});
});

test('without an answer the new post is looked up, and opens when it is there', async ({ page, server }) => {
  await keepPost(page);
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  // The browser tries again by itself, so every one of them breaks.
  server.set('/mods/add', (_, method) => (method === 'POST' ? { drop: true } : undefined));
  await postButton(page).click();
  await isPosted(page);
  await expect(toast(page)).toBeVisible();
  const [, posts] = await made(server);
  expect(posts).toBe(1);
  expect(await keptPosts(page)).toEqual({});
});

test('a connection that breaks after the post was made, and a browser that sends it again, is one post', async ({ page, server }) => {
  await keepPost(page);
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  answerPost(server, { drop: true });
  await postButton(page).click();
  await isPosted(page);
  await expect(toast(page)).toBeVisible();
  // The second one is from the browser itself, and its token was used.
  expect(await made(server)).toEqual([2, 1]);
  expect(await keptPosts(page)).toEqual({});
});

test('without an answer and without a post the page says so, and sends again only after a click', async ({ page, server }) => {
  await keepPost(page);
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  answerPost(server, { status: 500, body: 'Oops' });
  await postButton(page).click();
  await expect(note(page)).toContainText('GameBanana gave no answer, so it may be posted.');
  await expect(note(page)).toBeFocused();
  await expect(note(page).getByRole('link', { name: 'Your submissions' })).toHaveAttribute('href', new RegExp(`/members/submissions/sublog/${ME}`));
  expect(await made(server)).toEqual([1, 0]);
  expect(await marks(page)).toEqual({ sent: true, went: true });
  const looked = server.count(`Member/${ME}/Submissions/Sublog`);
  await inside(note(page), 'Try again').click();
  await isPosted(page);
  expect(server.count(`Member/${ME}/Submissions/Sublog`)).toBeGreaterThan(looked);
  expect(await made(server)).toEqual([2, 1]);
  expect(await keptPosts(page)).toEqual({});
});

test('a post that appears late is shown before anything is sent again', async ({ page, server }) => {
  await keepPost(page);
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  let isThere = false;
  server.set('/mods/add', (_, method) => (method === 'POST' ? { drop: true } : undefined));
  server.set(`Member/${ME}/Submissions/Sublog`, () => (isThere ? undefined : { body: { _aMetadata: { _nRecordCount: 0, _bIsComplete: true }, _aRecords: [] } }));
  await postButton(page).click();
  await expect(note(page)).toContainText('so it may be posted');
  const before = await made(server);
  expect(before[1]).toBe(1);
  isThere = true;
  server.set('/mods/add', () => undefined);
  await inside(note(page), 'Try again').click();
  await expect(note(page)).toContainText('Nothing was sent this time. There is already a mod of yours with this title.');
  await expect(note(page).getByRole('link', { name: 'See that post' })).toHaveAttribute('href', `${SITE}/mods/900001`);
  expect(await made(server)).toEqual(before);
  await inside(note(page), 'That is this post, open it').click();
  await expect(page).toHaveURL(`${SITE}/mods/900001`);
  expect(await made(server)).toEqual(before);
  expect(await keptPosts(page)).toEqual({});
});

test('a post of an earlier try never takes away what was changed since', async ({ page, server }) => {
  await keepPost(page);
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  let [isThere, isSecond] = [false, false];
  server.set(`Member/${ME}/Submissions/Sublog`, () => (isThere ? undefined : { body: { _aMetadata: { _nRecordCount: 0, _bIsComplete: true }, _aRecords: [] } }));
  server.set('/mods/add', (_, method) => {
    if (method !== 'POST') return undefined;
    isThere = isSecond;
    return isSecond ? { status: 500, body: 'Oops' } : { drop: true };
  });
  await postButton(page).click();
  await expect(note(page)).toContainText('so it may be posted');
  expect((await made(server))[1]).toBe(1);
  await view(page).getByRole('list', { name: 'Steps' }).getByRole('button', { name: 'Text' }).click();
  await box(page, 'Body').click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Much better words');
  await view(page).getByRole('list', { name: 'Steps' }).getByRole('button', { name: 'Check' }).click();
  isSecond = true;
  await inside(note(page), 'Try again').click();
  await expect(note(page)).toContainText('Is this the one? When you open it as this one, your unfinished post is removed, with everything you changed since.');
  expect((await draftOf(page))!.value.values.body).toBe('<p>Much better words</p>');
  expect((await made(server))[1]).toBe(1);

  // With something wrong in it now, the page does not say that nothing was posted.
  await view(page).getByRole('list', { name: 'Steps' }).getByRole('button', { name: 'Text' }).click();
  await box(page, 'Mod Title').fill('');
  await press(page);
  await expect(view(page).locator('.add-lacks')).toContainText('Nothing was sent this time. It still needs a title. You sent it before without an answer, so that one may be posted.');
  await expect(view(page).locator('.add-lacks').getByRole('link', { name: 'your submissions' })).toBeVisible();
});

test('after a try without an answer, a refusal and a lost login only speak of this one', async ({ page, server }) => {
  const at = now() - 1000;
  await keepPost(page, {}, { went: { at, titles: [TITLE], known: [], isPrivate: false } }, at);
  await openDraft(page);
  await expect(note(page)).toContainText('We did not find it among your submissions.');
  answerPost(server, { body: refusedForm(3, 'x', { Status: 'You cannot hide this' }) });
  await postButton(page).click();
  await expect(note(page)).toContainText('GameBanana did not take it this time. GameBanana says:');
  await expect(note(page)).toContainText('You sent it before without an answer, so that one may be posted.');
  await expect(note(page).getByRole('link', { name: 'your submissions' })).toBeVisible();
  // Only this was refused, and it stands in the bar.
  await expect(access(page)).toBeFocused();
  expect((await marks(page))!.sent).toBe(true);
  asGuest(server);
  await postButton(page).click();
  await expect(note(page)).toContainText('Nothing was posted this time. Sam began this post, and nobody is logged in now.');
  await expect(note(page)).toContainText('that one may be posted');
  expect(await made(server)).toEqual([1, 0]);
});

test('Post waits for the form of GameBanana, which says who can see the post', async ({ page, server }) => {
  await keepPost(page);
  server.set('/mods/add', (_, method) => (method === 'GET' ? { delayMs: 1500 } : undefined));
  await openDraft(page);
  const foot = view(page).locator('.add-foot');
  await expect(foot).toContainText("Waiting for GameBanana's form.");
  await postButton(page).click({ force: true });
  await expect(postButton(page)).toHaveAttribute('aria-disabled', 'true');
  await expect(access(page)).toBeVisible();
  expect(await made(server)).toEqual([0, 0]);
  server.set('/mods/add', (_, method) => (method === 'GET' ? { status: 500, body: 'Oops' } : undefined));
  await page.reload({ waitUntil: 'commit' });
  await expect(foot).toContainText("It can only be posted with GameBanana's form.");
  await expect(view(page).getByRole('link', { name: "Use GameBanana's own form" })).toBeVisible();
  await postButton(page).click({ force: true });
  expect(await made(server)).toEqual([0, 0]);
  server.set('/mods/add', () => undefined);
  await button(page, 'Try again').click();
  await postButton(page).click();
  await isPosted(page);
  expect(await made(server)).toEqual([1, 1]);
});

test('a post from just before asks whether it is the one, and another one is sent only after that', async ({ page, server }) => {
  await keepPost(page);
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  // The clock of the computer can be off, so this is not sure.
  const entries: [string, string][] = [[nameOf('Name'), TITLE]];
  server.posted.push({ id: 900001, game: 3, at: now() - 100, entries });
  answerPost(server, { status: 502, body: 'Oops' });
  await postButton(page).click();
  await expect(note(page)).toContainText('there is a mod of yours with this title. Is this the one?');
  expect(await made(server)).toEqual([1, 1]);
  await inside(note(page), 'No, that is another one').click();
  await expect(note(page)).toContainText('so it may be posted');
  expect(await made(server)).toEqual([1, 1]);
  expect(await marks(page)).toEqual({ sent: true, went: true });
  await inside(note(page), 'Try again').click();
  await expect(page).toHaveURL(`${SITE}/mods/900002`, { timeout: 15_000 });
  expect(await made(server)).toEqual([2, 2]);
});

test('when the page cannot look, sending it again is a click with that knowledge', async ({ page, server }) => {
  await keepPost(page);
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  server.set(`Member/${ME}/Submissions/Sublog`, { status: 500 });
  answerPost(server, { status: 500, body: 'Oops' });
  await postButton(page).click();
  await expect(note(page)).toContainText('Your submissions could not be loaded just now, so we do not know.', { timeout: 15_000 });
  expect(await made(server)).toEqual([1, 0]);
  await postButton(page).click();
  await expect(postButton(page)).not.toHaveAttribute('aria-busy', 'true', { timeout: 15_000 });
  await expect(note(page)).toContainText('we do not know');
  expect(await made(server)).toEqual([1, 0]);
  await inside(note(page), 'Post it anyway').click();
  await isPosted(page);
  expect(await made(server)).toEqual([2, 1]);
});

test('without a login, or with another one, nothing is sent and the post waits', async ({ page, server }) => {
  const as = (id: number) => server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _idMemberRow: id } });
  await keepPost(page);
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  asGuest(server);
  await postButton(page).click();
  await expect(note(page)).toContainText('Nothing was posted. Sam began this post, and nobody is logged in now. Log in as Sam in another tab');
  const login = note(page).getByRole('link', { name: 'Log in' });
  await expect(login).toHaveAttribute('href', `${SITE}/members/account/login`);
  await expect(login).toHaveAttribute('target', '_blank');
  expect(await made(server)).toEqual([0, 0]);
  expect((await marks(page))!.sent).toBe(false);

  as(ME);
  await inside(note(page), 'I am logged in').click();
  await expect(note(page)).toHaveCount(0);
  // The account changes after the click, while the form is opened.
  server.set('/mods/add', (_, method) => {
    if (method === 'GET') as(1000002);
    return undefined;
  });
  await postButton(page).click();
  await expect(note(page)).toContainText(/^\s*Nothing was posted\. Sam began this post, and .+ is logged in now\./);
  await expect(note(page)).not.toContainText('nobody');
  expect(await made(server)).toEqual([0, 0]);
  expect((await draftOf(page))!.value.values.title).toBe(TITLE);

  server.set('/mods/add', () => undefined);
  as(ME);
  await inside(note(page), 'I am logged in').click();
  await expect(note(page)).toHaveCount(0);
  await postButton(page).click();
  await isPosted(page);
  expect(await made(server)).toEqual([1, 1]);
});

test('a form that changed meanwhile or does not open sends nothing, and shows the way to that of GameBanana', async ({ page, server }) => {
  await keepPost(page);
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  const required = `<fieldset id="NewThing" class="RequiredInput"><legend><span class="Title">New thing</span></legend><input type="text" name="${nameOf('NewThing')}" maxlength="20"></fieldset><fieldset class="Submit">`;
  for (const [reply, said] of [[{ body: modForm(3).replace('<fieldset class="Submit">', required) }, 'GameBanana changed its form'], [{ status: 500, body: 'Oops' }, 'GameBanana did not open its form']] as const) {
    server.set('/mods/add', (_, method) => (method === 'GET' ? reply : undefined));
    await postButton(page).click();
    await expect(note(page)).toContainText(`Nothing was sent. ${said}`);
    await expect(note(page).getByRole('link', { name: "Use GameBanana's own form" })).toHaveAttribute('href', `${SITE}/mods/add?gameid=3&bgbui=original`);
    await expect(postButton(page)).not.toHaveAttribute('aria-busy', 'true');
    expect(await made(server)).toEqual([0, 0]);
    expect(await marks(page)).toEqual({ sent: false, went: false });
  }
  server.set('/mods/add', () => undefined);
  await postButton(page).click();
  await isPosted(page);
  expect(await made(server)).toEqual([1, 1]);
});

test('a token that is too old posts nothing, and trying again takes a new one', async ({ page, server }) => {
  await keepPost(page);
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  server.set('/mods/add', (_, method) => (method === 'GET' ? { body: modForm(3, 'from-yesterday') } : undefined));
  await postButton(page).click();
  await expect(note(page)).toContainText('so it may be posted. It says: Woops - something went wrong.');
  expect(await made(server)).toEqual([1, 0]);
  server.set('/mods/add', () => undefined);
  await inside(note(page), 'Try again').click();
  await isPosted(page);
  expect(await made(server)).toEqual([2, 1]);
});

test('a tab that is closed while it sends leaves a post that is found when it is opened again', async ({ page, other, server }) => {
  await keepPost(page);
  await openDraft(other);
  await expect(access(other)).toBeVisible();
  answerPost(server, { delayMs: 800 });
  await postButton(other).click();
  await expect.poll(() => sends(server)).toBe(1);
  await other.close();
  expect(await marks(page)).toEqual({ sent: true, went: true });
  await expect.poll(() => server.posted.length).toBe(1);

  // It looks by itself, but only says what it found.
  await openDraft(page);
  await expect(note(page)).toContainText('GameBanana gave no answer, but there is a mod of yours with this title. Is this the one?');
  expect(await made(server)).toEqual([1, 1]);
  // Whoever clicks on Post without reading does not post it twice.
  await postButton(page).click();
  await expect(note(page)).toContainText('Nothing was sent this time. There is already a mod of yours with this title.');
  expect(await made(server)).toEqual([1, 1]);
  await inside(note(page), 'That is this post, open it').click();
  await isPosted(page);
  expect(await made(server)).toEqual([1, 1]);
  expect(await keptPosts(page)).toEqual({});
});

test('a draft that went out a day ago is looked up before it can go out again', async ({ page, server }) => {
  const at = now() - 86_400;
  await keepPost(page, {}, { went: { at, titles: [TITLE], known: [], isPrivate: false } }, at);
  await openDraft(page);
  await expect(note(page)).toContainText('GameBanana gave no answer, so it may be posted.');
  expect(await made(server)).toEqual([0, 0]);
  // It was posted in the meantime, under the name it had then.
  server.posted.push({ id: 900001, game: 3, at: at + 60, entries: [[nameOf('Name'), TITLE]] });
  await view(page).getByRole('list', { name: 'Steps' }).getByRole('button', { name: 'Text' }).click();
  await box(page, 'Mod Title').fill('Another name');
  await press(page);
  await expect(note(page)).toContainText('There is already a mod of yours with the title of this post, or one it had before.');
  expect(await made(server)).toEqual([0, 1]);
  await inside(note(page), 'Post another one').click();
  await expect(page).toHaveURL(`${SITE}/mods/900002`, { timeout: 15_000 });
  expect(await made(server)).toEqual([1, 2]);
});

test('one draft in two tabs is posted once', async ({ page, other, server }) => {
  await keepPost(page);
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  await openDraft(other);
  await expect(view(other).getByRole('alert')).toContainText('This post is open in another tab.');
  await expect(postButton(other)).toHaveCount(0);
  answerPost(server, { delayMs: 800 });
  await postButton(page).click();
  await expect.poll(() => sends(server)).toBe(1);
  await button(other, 'Try again').click();
  await expect(postButton(other)).toHaveCount(0);
  await isPosted(page);
  await button(other, 'Try again').click();
  await expect(view(other).getByText('This unfinished post is no longer there')).toBeVisible();
  expect(await made(server)).toEqual([1, 1]);
});

test('Back after it was posted opens an empty form', async ({ page, server }) => {
  await keepPost(page);
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  await postButton(page).click();
  await isPosted(page);
  for (const way of ['goBack', 'goForward', 'goBack'] as const) {
    await page[way]({ waitUntil: 'commit' });
    if (way === 'goForward') await isPosted(page);
    else await expect(view(page).getByRole('list', { name: 'Steps' })).toBeVisible();
  }
  await press(page);
  await expect(view(page).locator('.add-lacks')).toBeVisible();
  await page.reload({ waitUntil: 'commit' });
  await expect(view(page).getByRole('list', { name: 'Steps' })).toBeVisible();
  expect(await made(server)).toEqual([1, 1]);
});

test('a post only you can see says so before and after, and its parts can be changed', async ({ page, server }) => {
  await keepPost(page);
  await openDraft(page);
  await expect(access(page)).toHaveValue('0');
  expect((await draftOf(page))!.value.values.plain).toEqual({});
  await access(page).selectOption('Only I can see it for now');
  await expect(view(page).getByText('At first only you can see it')).toBeVisible();
  answerPost(server, { status: 500, body: 'Oops' });
  await postButton(page).click();
  await expect(note(page)).toContainText('GameBanana may leave posts that only you can see out of that list.');
  expect(await made(server)).toEqual([1, 0]);
  await inside(note(page), 'Try again').click();
  await isPosted(page);
  expect(await made(server)).toEqual([2, 1]);
  expect(sentFor(server)('Status')).toEqual([['', '2']]);
});

test('an optional part we do not know goes along as it was filled in, and can be opened on Check', async ({ page, server }) => {
  await keepPost(page);
  const set = `<fieldset id="Motto" class="OptionalInput"><legend><span class="Title">Your motto</span></legend><div class="InputHelp">A line.</div><input type="text" name="${nameOf('Motto')}" maxlength="20"></fieldset><fieldset id="Grid" class="OptionalInput"><legend><span class="Title">Grid</span></legend><input type="text" name="${nameOf('Grid')}[a]" value="left"><input type="text" name="${nameOf('Grid')}[b]"></fieldset><fieldset class="Submit">`;
  let token = '';
  server.set('/mods/add', (_, method) => (method === 'GET' ? { body: modForm(3, (token = crypto.randomUUID())).replace('<fieldset class="Submit">', set) } : { status: 500, body: token }));
  await openDraft(page);
  await unfold(page, 'Your motto');
  await modal(page, 'Your motto').getByRole('textbox').fill('Onwards & up');
  await inside(modal(page, 'Your motto'), 'Done').click();
  await expect(fold(page, 'Your motto').getByRole('button')).toBeFocused();
  await expect(fold(page, 'Your motto')).toContainText('Onwards & up');
  await expect(fold(page, 'Grid')).toContainText('As GameBanana has it');
  await postButton(page).click();
  await expect(note(page)).toContainText('so it may be posted');
  expect(await made(server)).toEqual([1, 0]);
  const sent = [...new URLSearchParams(server.hits.find((hit) => hit.method === 'POST' && hit.path === '/mods/add')!.body)];
  expect(sent.slice(-4)).toEqual([[nameOf('Motto'), 'Onwards & up'], [`${nameOf('Grid')}[a]`, 'left'], [`${nameOf('Grid')}[b]`, ''], ['FormName', token]]);
});

test('Check names what is open, shows the post, and opens everything in a box', async ({ page, server }) => {
  await keepPost(page, { title: '', subtitle: 'Hi <b>there</b>', typedTag: 'almost', body: '<p>Some <strong>bold</strong> words</p><img src="x" onerror="document.body.dataset.bad = 1">' }, { skipped: ['install'] });
  await openDraft(page);
  await expect(view(page).getByRole('heading', { name: 'Not ready yet' })).toBeVisible();
  await expect(open(page).first()).toContainText('Mod Title');
  // Also what was left out before.
  await expect(open(page).filter({ hasText: 'Installation Instructions' })).toHaveCount(1);
  await expect(open(page).filter({ hasText: '"almost" is not added yet' })).toHaveCount(1);
  const preview = view(page).locator('.add-preview');
  await expect(preview).toContainText('Hi <b>there</b>');
  await expect(preview).toContainText('f.zip, 5 B, version 1.0: Main');
  await expect(preview.getByText('The "first" one')).toBeVisible();
  await expect(preview.locator('strong')).toHaveText('bold');
  expect(await page.evaluate(() => document.body.dataset.bad)).toBeUndefined();
  await expect(preview).not.toContainText('almost');

  const fill = open(page).first().getByRole('button');
  await fill.click();
  await expect(modal(page, 'Mod Title').getByRole('textbox')).toBeFocused();
  await page.keyboard.type('Ellen');
  await page.keyboard.press('Escape');
  await expect(modal(page, 'Mod Title')).toHaveCount(0);
  // Its line is gone, so the focus goes to where the title stands now.
  await expect(preview.getByRole('button', { name: 'Change Title: Ellen' })).toBeFocused();
  await expect(view(page).getByRole('heading', { name: 'Not ready yet' })).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp('#check$'));

  await preview.getByRole('button', { name: /^Change Files/ }).scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  await preview.getByRole('button', { name: /^Change Files/ }).click();
  await expect(modal(page, /^Files/)).toBeVisible();
  await inside(modal(page, /^Files/), 'Done').click();
  await expect(preview.getByRole('button', { name: /^Change Files/ })).toBeFocused();
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(5);
  expect(await made(server)).toEqual([0, 0]);
});

test('on a narrow phone nothing of Check sticks out, and everything can be read', async ({ page, server }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const looks = async (what: string) => {
    expect(await wide(), what).toBeLessThanOrEqual(0);
    expect(await view(page).evaluate(faint), what).toEqual([]);
  };
  const LONG = 'AVeryLongWordWithoutAnySpacesInItThatGoesOnAndOnAndOn';
  await keepPost(page, { title: LONG.slice(0, 50), subtitle: LONG + LONG, body: `<p>${LONG}${LONG}</p>`, license: { id: 'own', name: '', own: `<p>${LONG}</p>`, rights: ['', '', '', '', '', '', ''] } });
  await openDraft(page);
  await expect(access(page)).toBeVisible();
  await looks('complete');
  await view(page).locator('.add-preview').getByRole('button', { name: /^Change Files/ }).click();
  await looks('a part in the box');
  await page.keyboard.press('Escape');
  answerPost(server, { status: 500, body: 'Oops' });
  await postButton(page).click();
  await expect(note(page)).toBeVisible();
  await looks('without an answer');
  await keepPost(page, { title: '', pictures: [], files: [], body: '' });
  await openDraft(page);
  await expect(open(page).first()).toBeVisible();
  await looks('with open points');
  expect(await made(server)).toEqual([1, 0]);
});
