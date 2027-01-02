import type { Page } from '@playwright/test';
import type { Unfinished } from '../../src/form/unfinished';
import type { PostValues } from '../../src/form/values';
import { brokenForm, formWithoutFile, modForm, nameOf, refusal } from '../fixtures/forms.ts';
import { ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, faint, fixture, quiet, SITE, test as base } from './extension';

/** Another tab of the same browser. */
const test = base.extend<{ other: Page }>({
  other: async ({ browserWithExtension }, use) => {
    const other = await browserWithExtension.newPage();
    await use(other);
    await other.close();
  },
});

const view = (page: Page) => page.locator('bgbui-view');
const open = (page: Page, more = '') => page.goto(`/mods/add?gameid=3${more}`, { waitUntil: 'commit' });
const heading = (page: Page, name: string) => view(page).getByRole('heading', { name, exact: true, level: 2 });
const button = (page: Page, name: string | RegExp) => view(page).getByRole('button', { name, exact: typeof name === 'string' });
const link = (page: Page, name: string) => view(page).getByRole('link', { name, exact: true });
/** A part that is open. */
const part = (page: Page, name: string) => view(page).getByRole('region', { name, exact: true });
/** A part that is one line. */
const row = (page: Page, name: string) => view(page).locator('.upd-fold').filter({ has: page.getByRole('button', { name: new RegExp(`^${name}`) }) });
const steps = (page: Page) => view(page).getByRole('list', { name: 'Steps' });
const toStep = (page: Page, name: string) => steps(page).getByRole('button', { name }).click();
const foot = (page: Page) => view(page).locator('.add-foot');
const ask = (page: Page) => foot(page).getByRole('alert');
const next = (page: Page) => foot(page).getByRole('button', { name: /^Next: / });
const title = (page: Page) => view(page).getByRole('textbox', { name: 'Mod Title' });
const version = (page: Page) => view(page).getByRole('textbox', { name: 'Version' });
const text = (page: Page, name: string) => view(page).getByRole('textbox', { name, exact: true });
const offered = (page: Page) => view(page).getByRole('list', { name: 'Unfinished posts' }).getByRole('listitem');
const kept = (page: Page) => expect(foot(page)).toContainText('Kept on this computer');
const draftIn = (page: Page) => new URL(page.url()).searchParams.get('draft');

type Kept = { place: string; account: number; at: number; sent: boolean; value: Unfinished };
/** What the browser keeps, which the page shares with the extension. */
const drafts = (page: Page) => page.evaluate(() => new Promise<Kept[]>((done) => {
  const asked = indexedDB.open('bgbui', 1);
  asked.onupgradeneeded = () => asked.result.createObjectStore('drafts');
  asked.onsuccess = () => {
    const store = asked.result.transaction('drafts').objectStore('drafts');
    const [all, names] = [store.getAll(), store.getAllKeys()];
    names.onsuccess = () => {
      asked.result.close();
      done(all.result.map((draft, i) => ({ ...draft, account: (names.result[i] as [number, string])[0], place: (names.result[i] as [number, string])[1] })));
    };
  };
}));
/** How often our page asked for the form. The browser asks for it too, when it opens the page. */
const asked = (server: FakeSite) => server.hits.filter((hit) => hit.path === '/mods/add' && hit.headers['sec-fetch-dest'] !== 'document').length;
const valuesIn = async (page: Page): Promise<PostValues> => (await drafts(page))[0]!.value.values;
const now = () => Math.floor(Date.now() / 1000);
const post = (values: object, more: object = {}) => ({ at: now(), sent: false, value: { model: 'Mod', game: { id: 3, name: 'Celeste', icon: '' }, step: 3, values, skipped: [], missing: [], ...more } });
async function keep(page: Page, ...rows: [place: string, draft: unknown, account?: number][]): Promise<void> {
  await page.goto('/apps/123');
  await page.evaluate(([rows, me]) => new Promise<void>((done) => {
    const asked = indexedDB.open('bgbui', 1);
    asked.onupgradeneeded = () => asked.result.createObjectStore('drafts');
    asked.onsuccess = () => {
      const work = asked.result.transaction('drafts', 'readwrite');
      for (const [place, draft, account] of rows) work.objectStore('drafts').put(draft, [account ?? me, place]);
      work.oncomplete = () => {
        asked.result.close();
        done();
      };
    };
  }), [rows, ME] as const);
}
/** As another tab tells it. */
const tellAccount = (page: Page) => page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'bgbui:old', newValue: '[["account"]]' })));

/** The page and the extension share the storage, so a newer one stands in the way. */
const keepNothing = (page: Page) => page.evaluate(() => new Promise<void>((done) => {
  const asked = indexedDB.open('bgbui', 99);
  asked.onsuccess = () => {
    asked.result.close();
    done();
  };
}));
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
/** Our own question before leaving. */
const leaving = (page: Page) => view(page).getByRole('dialog', { name: 'Leave this page?' });
/** For someone who can put pictures in a text. */
function withPictures(server: FakeSite): void {
  const config = fixture('Member/UiConfig');
  server.set('Member/UiConfig', { body: { ...config, _aEnabledUnlocks: [...(config._aEnabledUnlocks ?? []), 'post_images'] } });
}
const PICTURE = { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('a') };
const putIn = (page: Page, name: string) => part(page, name).getByLabel('Add pictures').setInputFiles(PICTURE);

// This stays for the next test, unlike what a tab keeps.
test.afterEach(async ({ page }) => {
  await page.goto('/apps/123');
  await page.evaluate(() => new Promise<void>((done) => {
    const asked = indexedDB.deleteDatabase('bgbui');
    asked.onsuccess = asked.onerror = asked.onblocked = () => done();
  }));
});

test('the page says where the mod goes, and has every step with what belongs in it', async ({ page }) => {
  await open(page);
  await expect(view(page).getByRole('heading', { level: 1 })).toHaveText('Add a mod');
  await expect(page).toHaveTitle('Add a mod - GameBanana');
  await expect(view(page).getByRole('navigation', { name: 'Breadcrumbs' }).getByRole('link')).toHaveText(['Celeste', 'Mods', 'Add']);
  await expect(view(page).getByText('For Celeste.')).toBeVisible();
  await expect(link(page, 'Change game')).toHaveAttribute('href', `${SITE}/add`);
  await expect(link(page, 'Site rules')).toHaveAttribute('href', `${SITE}/rules`);
  await expect(page).toHaveURL(`${SITE}/mods/add?gameid=3#files`);
  const seen: Record<string, [string[], string[]]> = {};
  for (const name of ['Files', 'Installing', 'Pictures', 'Text', 'Credits', 'License', 'Settings', 'Check']) {
    await toStep(page, name);
    await expect(heading(page, name)).toBeFocused();
    await expect(steps(page).locator('[aria-current="step"]')).toContainText(name);
    if (name === 'Settings') await expect(row(page, 'Needs an unlock')).toBeVisible();
    seen[name] = [await view(page).locator('.upd-part-head h3').allTextContents(), await view(page).locator('.upd-fold > button b').allTextContents()];
  }
  expect(seen).toEqual({
    Files: [['Files', 'Version'], ['Alternate File Sources']],
    Installing: [['Requirements', 'Installation Instructions'], ['1-Click Support']],
    Pictures: [['Screenshots'], ['Video, GIFs & 3D ModelsRecommended']],
    Text: [['Mod Title', 'Category', 'Subtitle', 'Body', 'Content Ratings'], ['Tags', 'DevNotes']],
    Credits: [['Authors', 'Is this a port?', 'AI Usage'], ['Contributing Studios']],
    License: [['License'], ['Paid Content']],
    Settings: [[], ['Comments Mode', 'Comment Instructions', 'Issues', 'Donations', 'Donate Ripe Promo', 'Table Of Contents', 'Jam', 'Needs an unlock']],
    Check: [[], ['Issues', 'Donations', 'Donate Ripe Promo', 'Jam', 'Needs an unlock']],
  });
  await expect(view(page).getByRole('button', { name: 'Post', exact: true })).toHaveCount(1);
  await toStep(page, 'Settings');
  await expect(view(page).getByRole('button', { name: 'Post', exact: true })).toHaveCount(0);
});

test('what is filled in comes back after a reload, in the same step and without another place in the history', async ({ page }) => {
  await open(page);
  await expect(version(page)).toBeVisible();
  await expect(foot(page)).not.toContainText('Kept on this computer');
  const before = await page.evaluate(() => history.length);
  await button(page, '1.0, this is the first version').click();
  await expect(version(page)).toHaveValue('1.0');
  await expect(version(page)).toBeFocused();
  await expect(button(page, '1.0, this is the first version')).toHaveCount(0);
  await kept(page);
  await expect(page).toHaveURL(/\/mods\/add\?gameid=3&draft=[a-z\d]{8}#files$/);
  expect(await page.evaluate(() => history.length)).toBe(before);

  await toStep(page, 'Installing');
  await button(page, 'By hand').click();
  await page.keyboard.type('First: ');
  await toStep(page, 'Text');
  await title(page).fill('Ellen');
  await expect(part(page, 'Mod Title')).toContainText('5 of 50');
  await text(page, 'Subtitle').fill('In her work clothes');
  await text(page, 'Body').click();
  await page.keyboard.type('Made for work');
  await row(page, 'DevNotes').getByRole('button').first().click();
  await text(page, 'DevNotes').click();
  await page.keyboard.type('Made in Blender');
  await toStep(page, 'License');
  await row(page, 'Paid Content').getByRole('button').click();
  await view(page).getByRole('radio', { name: 'Freemium' }).check();
  await toStep(page, 'Settings');
  await row(page, 'Comments Mode').getByRole('button').click();
  await expect(view(page).getByRole('radio', { name: 'Open' })).toBeChecked();
  await view(page).getByRole('radio', { name: 'Authors' }).check();
  await expect(row(page, 'Comments Mode')).toContainText('Only you, the people you credited, and the studio of a studio mod.');
  await row(page, 'Comment Instructions').getByRole('button').first().click();
  await text(page, 'Comment Instructions').click();
  await page.keyboard.type('Say what you think');
  for (const [name, choice] of [['Issues', 'Disabled'], ['Donations', 'Enabled'], ['Donate Ripe Promo', 'Disabled'], ['Table Of Contents', 'Enabled']] as const) {
    await row(page, name).getByRole('button').click();
    await row(page, name).getByRole('radio', { name: choice }).check();
  }
  await row(page, 'Jam').getByRole('button').click();
  await row(page, 'Jam').getByRole('combobox').selectOption('(OPEN) Winter Jam (ID: 21)');
  // At once, without waiting for anything.
  await page.reload({ waitUntil: 'commit' });

  await expect(heading(page, 'Settings')).toBeVisible();
  await expect(view(page).locator('.upd-fold > button span:not(.icon)')).toHaveText(['Authors', 'Say what you think', 'Disabled', 'Enabled', 'Disabled', 'Enabled', '(OPEN) Winter Jam (ID: 21)', 'Portfolio, Analytics, Download Log']);
  await toStep(page, 'Files');
  await expect(version(page)).toHaveValue('1.0');
  await toStep(page, 'Text');
  await expect(title(page)).toHaveValue('Ellen');
  await expect(text(page, 'Body')).toHaveText('Made for work');
  await expect(offered(page)).toHaveCount(0);
  expect(await drafts(page)).toHaveLength(1);
  expect(await valuesIn(page)).toMatchObject({
    title: 'Ellen', subtitle: 'In her work clothes', version: '1.0', body: '<p>Made for work</p>', notes: '<p>Made in Blender</p>', asks: '<p>Say what you think</p>',
    install: '<h2>By hand</h2><ol><li><p>First: Download the file and unpack it.</p></li><li><p>Put the folder in [the Mods folder].</p></li><li><p>Start the game, or press [F10] when it is already running.</p></li></ol><p></p>',
    plain: { PaidContent: 'freemium', CommentsMode: 'creator', IssuesToggle: 'false', DonateToggle: 'true', DonateRipeToggle: 'false', TableOfContentsToggle: 'true', Jam: '21' },
  });
});

test('only looking around keeps nothing, and settings that nobody touched are not kept either', async ({ page }) => {
  await open(page);
  for (const name of ['Text', 'Settings', 'Check']) await toStep(page, name);
  await toStep(page, 'Settings');
  await row(page, 'Issues').getByRole('button').click();
  await expect(row(page, 'Issues').getByRole('radio', { name: 'Enabled' })).toBeChecked();
  expect(await drafts(page)).toEqual([]);
  expect(draftIn(page)).toBeNull();
  await row(page, 'Issues').getByRole('radio', { name: 'Disabled' }).check();
  await kept(page);
  expect((await valuesIn(page)).plain).toEqual({ IssuesToggle: 'false' });
});

test('Back and Forward go through the steps, with what was filled in', async ({ page }) => {
  await open(page);
  await version(page).fill('2.0');
  await kept(page);
  const draft = draftIn(page);
  await toStep(page, 'Text');
  await title(page).fill('Ellen');
  await toStep(page, 'Settings');
  await expect(page).toHaveURL(`${SITE}/mods/add?gameid=3&draft=${draft}#settings`);
  await page.goBack({ waitUntil: 'commit' });
  await expect(heading(page, 'Text')).toBeFocused();
  await expect(title(page)).toHaveValue('Ellen');
  await page.goBack({ waitUntil: 'commit' });
  await expect(version(page)).toHaveValue('2.0');
  await expect(page).toHaveURL(`${SITE}/mods/add?gameid=3&draft=${draft}#files`);
  await page.goForward({ waitUntil: 'commit' });
  await expect(title(page)).toHaveValue('Ellen');
  await toStep(page, 'Files');
  await page.evaluate(() => (location.hash = '#settings'));
  await expect(heading(page, 'Settings')).toBeVisible();
  expect(await drafts(page)).toHaveLength(1);
});

test('steps from before anything was filled in belong to the same post, also after a reload', async ({ page }) => {
  await open(page);
  await toStep(page, 'Text');
  await title(page).fill('Ellen');
  await kept(page);
  await page.reload({ waitUntil: 'commit' });
  await expect(title(page)).toHaveValue('Ellen');
  await page.goBack({ waitUntil: 'commit' });
  await version(page).fill('2.0');
  await expect.poll(async () => (await valuesIn(page)).version).toBe('2.0');
  expect(await drafts(page)).toHaveLength(1);
  await expect(page).toHaveURL(/draft=[a-z\d]{8}#files$/);
});

test('an address with the id of a part opens its step and the part itself', async ({ page }) => {
  await open(page, '#CommentsMode');
  await expect(row(page, 'Comments Mode').getByRole('button')).toHaveAttribute('aria-expanded', 'true');
  await expect(view(page).getByRole('radio', { name: 'Open' })).toBeFocused();
  await expect(page).toHaveURL(/#settings$/);
  await open(page, '#PaidContent');
  await expect(view(page).getByRole('radio', { name: 'Free', exact: true })).toBeFocused();
  await open(page, '#Requirements');
  await expect(heading(page, 'Installing')).toBeVisible();
  await expect(part(page, 'Requirements')).toBeInViewport();
  await open(page, '#AnalyticsToggle');
  await expect(row(page, 'Needs an unlock')).toContainText('Views and downloads per day.');
  await expect(link(page, 'See what they cost')).toHaveAttribute('href', `${SITE}/members/settings/unlocks/${ME}`);
  await open(page, '#Status');
  await expect(heading(page, 'Check')).toBeVisible();
  await page.goto('/apps/123');
  await open(page, '#nonsense');
  await expect(version(page)).toBeVisible();
});

test('Next stops once at what is still open, and remembers what was left out', async ({ page }) => {
  await open(page, '#installing');
  await next(page).click();
  await expect(ask(page).getByRole('heading')).toHaveText('Before you go on');
  await expect(ask(page).getByRole('listitem')).toHaveText([/^Requirements.*Say whether people need something else first/, /^Installation Instructions.*Say how to install it/]);
  await expect(button(page, 'Fill it in')).toBeFocused();
  await expect(part(page, 'Requirements')).toContainText('Say whether people need something else first.');
  await ask(page).getByRole('button', { name: 'Installation Instructions' }).click();
  await expect(text(page, 'Installation Instructions')).toBeFocused();
  await expect(ask(page)).toHaveCount(0);
  await page.keyboard.type('Unpack it');
  await next(page).click();
  await expect(ask(page).getByRole('listitem')).toHaveCount(1);
  await button(page, 'Leave it out').click();
  await expect(heading(page, 'Pictures')).toBeFocused();
  await expect.poll(async () => (await drafts(page))[0]!.value).toMatchObject({ step: 2, skipped: ['reqs'] });
  await page.reload({ waitUntil: 'commit' });
  await toStep(page, 'Installing');
  await next(page).click();
  await expect(heading(page, 'Pictures')).toBeVisible();
});

test('what GameBanana needs can wait, but is not forgotten', async ({ page }) => {
  await open(page);
  await expect(foot(page).getByRole('paragraph').first()).toHaveText('Still needed: a file, 2 pictures, a title and 5 more');
  await next(page).click();
  await expect(ask(page).getByRole('listitem').first()).toContainText('Needed before you can post.');
  await button(page, 'Go on, I will do it later').click();
  await expect(heading(page, 'Installing')).toBeVisible();
  await expect(steps(page).getByRole('button', { name: 'Files' })).toHaveAccessibleDescription('Something is still open here');
  // The version was left out, and the file was not.
  await toStep(page, 'Files');
  await next(page).click();
  await expect(ask(page).getByRole('listitem')).toHaveCount(1);
  await next(page).click();
  await expect(heading(page, 'Installing')).toBeVisible();
  await foot(page).getByRole('button', { name: 'a title' }).click();
  await expect(title(page)).toBeFocused();
  await title(page).fill('Ellen');
  await expect(foot(page)).toContainText('Still needed: a file, 2 pictures, a category and 4 more');
  await expect(part(page, 'Mod Title')).toContainText('Filled in');
  await toStep(page, 'Settings');
  await next(page).click();
  await expect(heading(page, 'Check')).toBeVisible();
});

test('the steps at the top never stop anyone', async ({ page }) => {
  await open(page);
  await toStep(page, 'License');
  await expect(heading(page, 'License')).toBeVisible();
  await foot(page).getByRole('button', { name: 'Back' }).click();
  await expect(heading(page, 'Credits')).toBeVisible();
  await expect(ask(page)).toHaveCount(0);
});

test('Check names all that is missing, and what would make it better', async ({ page }) => {
  await open(page, '#check');
  const list = view(page).locator('.add-open li');
  await expect(list.locator('b')).toHaveText(['Files', 'Screenshots', 'Mod Title', 'Category', 'Body', 'Authors', 'Is this a port?', 'AI Usage', 'Version', 'Requirements', 'Installation Instructions', 'Subtitle', 'Content Ratings', 'License']);
  await expect(view(page).getByRole('heading', { name: 'Not ready yet' })).toBeVisible();
  const box = view(page).getByRole('dialog', { name: 'Subtitle' });
  await button(page, 'Fill in Subtitle').click();
  await expect(box.getByRole('textbox', { name: 'Subtitle' })).toBeFocused();
  await expect(page).toHaveURL(/#check$/);
  await page.keyboard.press('Escape');
  await expect(box).toHaveCount(0);
  await expect(button(page, 'Fill in Subtitle')).toBeFocused();
  // Without the line that opened it, the focus goes to the same part of the post.
  await button(page, 'Fill in Subtitle').click();
  await page.keyboard.type('In her work clothes');
  await box.getByRole('button', { name: 'Done' }).click();
  await expect(list.locator('b').filter({ hasText: 'Subtitle' })).toHaveCount(0);
  await expect(button(page, 'Change Subtitle: In her work clothes')).toBeFocused();
});

test('someone types before the form of GameBanana is there, and nothing moves under their hands', async ({ page, server }) => {
  server.set('/mods/add', { body: modForm(3), delayMs: 1500 });
  await open(page, '#settings');
  await expect(row(page, 'Issues')).toContainText('Enabled');
  await expect(row(page, 'Jam')).toHaveCount(0);
  await row(page, 'Comments Mode').getByRole('button').click();
  await view(page).getByRole('radio', { name: 'Buddies' }).check();
  await row(page, 'Comment Instructions').getByRole('button').first().click();
  await text(page, 'Comment Instructions').click();
  await page.keyboard.type('Before');
  await expect(row(page, 'Jam')).toBeVisible();
  await page.keyboard.type(' and after');
  await expect(text(page, 'Comment Instructions')).toHaveText('Before and after');
  await expect(view(page).getByRole('radio', { name: 'Buddies' })).toBeChecked();
  expect(asked(server)).toBe(1);
});

test('what GameBanana says instead of a form stands on the page, and what was typed stays', async ({ page, server }) => {
  server.set('/mods/add', { body: refusal('Add Mod', 'You need <a href="/wikis/99">a verified email</a> to post.'), delayMs: 500 });
  await open(page);
  await version(page).fill('2.0');
  await expect(view(page).getByRole('alert')).toContainText('You need a verified email to post.');
  await expect(link(page, 'a verified email')).toHaveAttribute('href', `${SITE}/wikis/99`);
  await expect(version(page)).toHaveValue('2.0');
  await expect(version(page)).toBeFocused();
});

for (const [what, form] of [['a file with its scripts did not load', formWithoutFile], ['one of its scripts stops halfway', brokenForm]] as const)
  test(`a form is not trusted when ${what}, and can be tried again`, async ({ page, server }) => {
    server.set('/mods/add', { body: form() });
    await open(page, '#settings');
    await expect(view(page).getByRole('alert')).toContainText("GameBanana's form could not be loaded.");
    await expect(link(page, "Use GameBanana's own form")).toHaveAttribute('href', `${SITE}/mods/add?gameid=3&bgbui=original`);
    await expect(row(page, 'Jam')).toHaveCount(0);
    await expect(page.locator('iframe')).toHaveCount(0);
    server.set('/mods/add', { body: modForm(3) });
    await button(page, 'Try again').click();
    await expect(row(page, 'Jam')).toBeVisible();
    await expect(view(page).getByRole('alert')).toHaveCount(0);
  });

test('a form with something we do not know that is required is left to GameBanana', async ({ page, server }) => {
  const more = `<fieldset id="NewThing" class="RequiredInput"><legend><span class="Title">New thing</span></legend><input type="text" name="${nameOf('NewThing')}" maxlength="20"></fieldset><fieldset class="Submit">`;
  server.set('/mods/add', { body: modForm(3).replace('<fieldset class="Submit">', more) });
  await keep(page, ['New/aaaaaaaa', post({ title: 'Ellen' })]);
  await open(page, '&draft=aaaaaaaa');
  await expect(view(page).getByRole('alert')).toContainText('GameBanana changed its form');
  await expect(link(page, "Use GameBanana's own form")).toBeVisible();
  await expect(title(page)).toHaveValue('Ellen');
});

test('optional parts we do not know stand in Settings with the words of GameBanana', async ({ page, server }) => {
  const set = (id: string, body: string) => `<fieldset id="${id}" class="OptionalInput"><legend><span class="Title">${id}</span></legend><div class="InputHelp">About ${id}.</div>${body}</fieldset>`;
  const more = [
    set('Mood', `<select name="${nameOf('Mood')}"><option value="0" selected>Any</option><option value="1">Happy</option></select>`),
    set('Motto', `<input type="text" name="${nameOf('Motto')}" maxlength="20">`),
    set('Grid', `<input type="text" name="${nameOf('Grid')}[a]"><input type="text" name="${nameOf('Grid')}[b]">`),
  ].join('');
  server.set('/mods/add', { body: modForm(3).replace('<fieldset class="Submit">', `${more}$&`) });
  await open(page, '#settings');
  await row(page, 'Mood').getByRole('button').click();
  await expect(row(page, 'Mood')).toContainText('About Mood.');
  await row(page, 'Mood').getByRole('combobox').selectOption('Happy');
  await row(page, 'Motto').getByRole('button').click();
  await row(page, 'Motto').getByRole('textbox').fill('Onwards');
  await row(page, 'Grid').getByRole('button').click();
  await expect(row(page, 'Grid').getByRole('link', { name: "GameBanana's own form" })).toBeVisible();
  await kept(page);
  expect((await valuesIn(page)).plain).toEqual({ Mood: '1', Motto: 'Onwards' });
});

test('only the scripts of the form run behind the page, also for someone whose ad blocker blocks the file that looks for it', async ({ page, server }) => {
  server.set('/js/Bab.js', { status: 404 });
  // From a page of ours, so the browser itself never opens GameBanana's page.
  await page.goto('/add?gameid=3', { waitUntil: 'commit' });
  await view(page).getByRole('link', { name: /^Mod / }).click();
  await toStep(page, 'Settings');
  await expect(row(page, 'Jam')).toBeVisible();
  await quiet(server);
  const paths = server.hits.map((hit) => hit.path);
  expect(paths).toContain('webfiles.localhost/js/Generic.js');
  expect(paths.filter((path) => /statistics|advertisements|StrangeBerry|Main\.css|logo|Bab\.js/.test(path))).toEqual([]);
  expect(asked(server)).toBe(1);
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('a post that is open in another tab is not opened twice', async ({ page, other }) => {
  await open(page);
  await version(page).fill('1.0');
  await kept(page);
  const draft = draftIn(page);
  await open(other, `&draft=${draft}`);
  await expect(view(other).getByRole('alert')).toContainText('This post is open in another tab.');
  await expect(version(other)).toHaveCount(0);
  await button(other, 'Start another post').click();
  await version(other).fill('9.0');
  await kept(other);
  expect(draftIn(other)).not.toBe(draft);
  await version(page).fill('1.1');
  await expect.poll(async () => (await drafts(page)).map((one) => one.value.values.version).sort()).toEqual(['1.1', '9.0']);

  await open(other, `&draft=${draft}`);
  await expect(view(other).getByRole('alert')).toBeVisible();
  await page.goto('/apps/123');
  await button(other, 'Try again').click();
  await expect(version(other)).toHaveValue('1.1');
});

test('an unfinished post for this game is offered, until another one begins', async ({ page }) => {
  await keep(page, ['New/aaaaaaaa', post({ title: 'Ellen' })], ['New/bbbbbbbb', { ...post({ title: 'For another game' }), value: { ...post({}).value, game: { id: 4, name: 'Hades', icon: '' } } }], ['New/cccccccc', post({ title: 'Theirs' }), 5]);
  await open(page);
  await expect(offered(page).locator('b')).toHaveText(['Ellen']);
  await expect(offered(page)).toContainText('Mod for Celeste. You stopped 1 minute ago at Text.');
  await offered(page).getByRole('link', { name: 'Go on with Ellen' }).click();
  await expect(page).toHaveURL(`${SITE}/mods/add?gameid=3&draft=aaaaaaaa#text`);
  await expect(title(page)).toHaveValue('Ellen');
  await expect(offered(page)).toHaveCount(0);
  await page.goBack({ waitUntil: 'commit' });
  await expect(offered(page)).toHaveCount(1);
  await version(page).fill('3.0');
  await expect(offered(page)).toHaveCount(0);
});

test('a post that is gone starts empty and says so', async ({ page }) => {
  await open(page, '&draft=aaaaaaaa#text');
  await expect(view(page).getByText('This unfinished post is no longer there, or it belongs to another account of yours.')).toBeVisible();
  await expect(title(page)).toHaveValue('');
  await expect(page).toHaveURL(`${SITE}/mods/add?gameid=3#text`);
  await title(page).fill('New one');
  await kept(page);
  expect(draftIn(page)).not.toBe('aaaaaaaa');
});

test('older places in the history with a post that is gone belong to the new one, also after a reload', async ({ page }) => {
  await keep(page, ['New/aaaaaaaa', post({ title: 'Ellen' })]);
  await open(page, '&draft=aaaaaaaa');
  await expect(title(page)).toHaveValue('Ellen');
  await toStep(page, 'Files');
  await toStep(page, 'License');
  await page.evaluate(() => new Promise<void>((done) => {
    const asked = indexedDB.open('bgbui', 1);
    asked.onsuccess = () => {
      const work = asked.result.transaction('drafts', 'readwrite');
      work.objectStore('drafts').clear();
      work.oncomplete = () => {
        asked.result.close();
        done();
      };
    };
  }));
  await page.reload({ waitUntil: 'commit' });
  await expect(view(page).getByText('This unfinished post is no longer there')).toBeVisible();
  await page.goBack({ waitUntil: 'commit' });
  await version(page).fill('2.0');
  await kept(page);
  const draft = draftIn(page);
  expect(draft).not.toBe('aaaaaaaa');
  await page.goBack({ waitUntil: 'commit' });
  await expect(title(page)).toHaveValue('');
  await expect(page).toHaveURL(`${SITE}/mods/add?gameid=3&draft=${draft}#text`);
  await page.goForward({ waitUntil: 'commit' });
  await expect(version(page)).toHaveValue('2.0');
  expect(await drafts(page)).toHaveLength(1);
});

test('a post the browser does not give is not replaced by a new one', async ({ page }) => {
  await keep(page, ['New/aaaaaaaa', post({ title: 'Ellen' })]);
  await keepNothing(page);
  await open(page, '&draft=aaaaaaaa');
  await expect(view(page).getByRole('alert')).toContainText('This browser could not read your unfinished post');
  await expect(title(page)).toHaveCount(0);
  expect(draftIn(page)).toBe('aaaaaaaa');
  await button(page, 'Try again').click();
  await expect(view(page).getByRole('alert')).toContainText('This browser could not read your unfinished post');
  await button(page, 'Start another post').click();
  await expect(version(page)).toBeVisible();
  expect(draftIn(page)).toBeNull();
});

test('a post that was on its way keeps that mark while it is changed', async ({ page }) => {
  const sent = { ...post({ title: 'Ellen' }), sent: true, at: 1_700_000_000 };
  await keep(page, ['New/aaaaaaaa', sent]);
  await open(page, '&draft=aaaaaaaa');
  await title(page).fill('Ellen 2');
  await expect.poll(async () => (await valuesIn(page)).title).toBe('Ellen 2');
  expect((await drafts(page))[0]).toMatchObject({ sent: true, at: 1_700_000_000 });
});

test('a login that is gone says so, and the post stays with the account that began it', async ({ page, server }) => {
  await open(page);
  await version(page).fill('1.0');
  await kept(page);
  asGuest(server);
  await tellAccount(page);
  await expect(view(page).getByRole('alert')).toContainText('You are logged out.');
  await expect(link(page, 'Log in')).toHaveAttribute('target', '_blank');
  await version(page).fill('1.1');

  server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _idMemberRow: 5 } });
  await button(page, 'I am logged in').click();
  await expect(view(page).getByRole('alert')).toContainText('You are logged in with another account now.');
  await version(page).fill('1.2');
  await expect.poll(async () => (await valuesIn(page)).version).toBe('1.2');
  expect((await drafts(page)).map((one) => one.account)).toEqual([ME]);

  server.set('Member/UiConfig', { body: fixture('Member/UiConfig') });
  await tellAccount(page);
  await expect(view(page).getByRole('alert')).toHaveCount(0);
  await expect(version(page)).toHaveValue('1.2');

  server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _idMemberRow: 5 } });
  await tellAccount(page);
  await button(page, 'Start a new post').click();
  await expect(version(page)).toHaveValue('');
  await version(page).fill('5.0');
  await kept(page);
  expect((await drafts(page)).map((one) => [one.account, one.value.values.version]).sort()).toEqual([[ME, '1.2'], [5, '5.0']]);
});

test('as long as nothing is filled in, the page follows who is logged in', async ({ page, server }) => {
  await keep(page, ['New/aaaaaaaa', post({ title: 'Mine' })], ['New/bbbbbbbb', post({ title: 'Theirs' }), 5]);
  await open(page);
  await expect(offered(page).locator('b')).toHaveText(['Mine']);
  server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _idMemberRow: 5 } });
  await tellAccount(page);
  await expect(offered(page).locator('b')).toHaveText(['Theirs']);
  await expect(view(page).getByRole('alert')).toHaveCount(0);
});

test('a guest goes to the login page', async ({ page, server }) => {
  asGuest(server);
  await open(page);
  await expect(page).toHaveURL(`${SITE}/members/account/login`);
});

test('a choice GameBanana no longer has says so, and can be taken out', async ({ page }) => {
  await keep(page, ['New/aaaaaaaa', post({ title: 'Ellen', plain: { Jam: '99' } }, { step: 6 })]);
  await open(page, '&draft=aaaaaaaa');
  await expect(row(page, 'Jam')).toContainText('Choose again');
  await row(page, 'Jam').getByRole('button').click();
  await expect(row(page, 'Jam').getByRole('alert')).toContainText('Choose again, because this one is no longer there.');
  await row(page, 'Jam').getByRole('button', { name: 'Take it out' }).click();
  await row(page, 'Jam').getByRole('button', { name: 'Really take it out?' }).click();
  await expect(row(page, 'Jam').getByRole('button').first()).toContainText('Non-jam');
  await expect.poll(async () => (await valuesIn(page)).plain).toEqual({});
  await toStep(page, 'Check');
  await expect(view(page).locator('.add-open li b').filter({ hasText: 'Jam' })).toHaveCount(0);
});

test('a picture inside a text comes where the cursor is', async ({ page, server }) => {
  withPictures(server);
  server.set('Post/ImageUpload', { body: { _sFile: 'up.png', _sBaseUrl: `${SITE}/pictures` } });
  await open(page, '#text');
  await text(page, 'Body').click();
  await page.keyboard.type('Look');
  await putIn(page, 'Body');
  await expect(text(page, 'Body').locator('img[src]')).toHaveAttribute('src', `${SITE}/pictures/up.png`);
  await expect.poll(async () => (await valuesIn(page)).body).toBe(`<p>Look<img src="${SITE}/pictures/up.png"></p>`);
  server.set('Post/ImageUpload', { status: 500 });
  await putIn(page, 'Body');
  await expect(part(page, 'Body').getByRole('alert')).toContainText('a.png was not added.');
});

test('a picture finds its text when the step was left and opened again meanwhile', async ({ page, server }) => {
  withPictures(server);
  server.set('Post/ImageUpload', { body: { _sFile: 'up.png', _sBaseUrl: `${SITE}/pictures` }, delayMs: 1000 });
  await open(page, '#text');
  await text(page, 'Body').click();
  await page.keyboard.type('Look');
  await putIn(page, 'Body');
  await toStep(page, 'Files');
  await toStep(page, 'Text');
  await expect(part(page, 'Body').getByRole('status')).toHaveText('Uploading 1…');
  await expect(text(page, 'Body').locator('img[src]')).toHaveAttribute('src', `${SITE}/pictures/up.png`);
  await expect(part(page, 'Body').getByRole('status')).toHaveCount(0);
  await text(page, 'Body').press('End');
  await page.keyboard.type(' here');
  await expect.poll(async () => (await valuesIn(page)).body).toBe(`<p>Look<img src="${SITE}/pictures/up.png"> here</p>`);

  // And when it is still away.
  await putIn(page, 'Body');
  await toStep(page, 'Files');
  await expect.poll(async () => (await valuesIn(page)).body.match(/<img/g)?.length).toBe(2);
  await toStep(page, 'Text');
  await expect(text(page, 'Body').locator('img[src]')).toHaveCount(2);
});

test('pictures that were refused while another step was on screen are still named', async ({ page, server }) => {
  withPictures(server);
  server.set('Post/ImageUpload', { status: 500, delayMs: 500 });
  await open(page, '#text');
  await part(page, 'Body').getByLabel('Add pictures').setInputFiles([PICTURE, { ...PICTURE, name: 'b.png' }]);
  await toStep(page, 'Files');
  await expect.poll(() => server.hits.filter((hit) => hit.path.endsWith('Post/ImageUpload')).length).toBe(2);
  await quiet(server);
  await toStep(page, 'Text');
  await expect(part(page, 'Body').getByRole('alert')).toHaveText([/^a\.png was not added\./, /^b\.png was not added\./]);
  await expect(part(page, 'Body').getByRole('status')).toHaveCount(0);
});

test('leaving the form for another page of ours and coming back finds the post free', async ({ page }) => {
  await open(page);
  await version(page).fill('1.0');
  await kept(page);
  await page.evaluate(() => Object.assign(window, { isSame: true }));
  for (const at of ['1.0', '1.1']) {
    await link(page, 'Change game').click();
    await view(page).getByRole('link', { name: /^Go on/ }).click();
    await expect(version(page)).toHaveValue(at);
    await version(page).fill('1.1');
    await expect.poll(async () => (await valuesIn(page)).version).toBe('1.1');
  }
  expect(await page.evaluate(() => 'isSame' in window)).toBe(true);
});

test('what was filled in for a part that left the form is shown, and can be taken out', async ({ page }) => {
  await keep(page, ['New/aaaaaaaa', post({ title: 'Ellen', plain: { Motto: 'Onwards', Contest: '99', Status: 'public' } }, { step: 6 })]);
  await open(page, '&draft=aaaaaaaa');
  await expect(row(page, 'Motto').getByRole('button')).toContainText('Onwards');
  for (const [name, why] of [['Motto', 'GameBanana has no place for this on its form right now.'], ['Contest', 'Choose again, because this one is no longer there.']] as const) {
    await row(page, name).getByRole('button').click();
    await expect(row(page, name).getByRole('alert')).toContainText(why);
    await row(page, name).getByRole('button', { name: 'Take it out' }).click();
    await row(page, name).getByRole('button', { name: 'Really take it out?' }).click();
    await expect(row(page, name)).toHaveCount(0);
    await expect(heading(page, 'Settings')).toBeFocused();
  }
  await expect(row(page, 'Status')).toHaveCount(0);
  await expect.poll(async () => (await valuesIn(page)).plain).toEqual({ Status: 'public' });
});

test('a field says by itself what its part says about it', async ({ page }) => {
  await open(page, '#text');
  await expect(title(page)).toHaveAttribute('aria-required', 'true');
  await expect(text(page, 'Body')).toHaveAttribute('aria-required', 'true');
  await expect(text(page, 'Subtitle')).not.toHaveAttribute('aria-required');
  await expect(title(page)).toHaveAccessibleDescription('0 of 50');
  await title(page).fill('THE BEST MOD');
  await expect(title(page)).toHaveAccessibleDescription('A title in capitals is hard to read in a list. 12 of 50');
  await text(page, 'Body').click();
  await page.keyboard.type('Short');
  await expect(text(page, 'Body')).toHaveAccessibleDescription(/^This is short\./);
  await part(page, 'Body').getByRole('button', { name: 'Source' }).or(part(page, 'Body').getByText('Source', { exact: true })).first().click();
  await expect(text(page, 'Source')).toHaveAccessibleDescription(/^This is short\./);
  await expect(text(page, 'Source')).toHaveAttribute('aria-required', 'true');

  await keep(page, ['New/aaaaaaaa', post({ title: 'Ellen', plain: { Jam: '99', CommentsMode: 'nobody' } }, { step: 6 })]);
  await open(page, '&draft=aaaaaaaa');
  await row(page, 'Jam').getByRole('button').click();
  await expect(row(page, 'Jam').getByRole('combobox')).toHaveAccessibleDescription('Choose again, because this one is no longer there.');
  await row(page, 'Comments Mode').getByRole('button').click();
  await expect(row(page, 'Comments Mode').getByRole('radiogroup')).toHaveAccessibleDescription('Choose again, because this one is no longer there.');
});

test('leaving asks first when the browser keeps nothing', async ({ page }) => {
  await page.goto('/games', { waitUntil: 'commit' });
  await open(page);
  await expect(version(page)).toBeVisible();
  await link(page, 'Change game').click();
  await expect(view(page).getByRole('heading', { level: 1 })).not.toHaveText('Add a mod');
  await page.goBack({ waitUntil: 'commit' });
  await expect(version(page)).toBeVisible();
  await keepNothing(page);
  const asked = answering(page, false);
  await version(page).fill('1.0');
  await expect(foot(page)).toContainText('This browser keeps nothing for GameBanana');

  // The steps are no other page.
  await toStep(page, 'Text');
  await page.goBack({ waitUntil: 'commit' });
  await expect(version(page)).toHaveValue('1.0');
  await expect(leaving(page)).toHaveCount(0);

  await link(page, 'Change game').click();
  await expect(leaving(page)).toContainText('This browser keeps nothing for GameBanana, so what you filled in is gone when you leave.');
  await expect(leaving(page).getByRole('button', { name: 'Stay here' })).toBeFocused();
  await leaving(page).getByRole('button', { name: 'Stay here' }).click();
  await expect(leaving(page)).toHaveCount(0);
  await expect(version(page)).toHaveValue('1.0');
  await expect(page).toHaveURL(`${SITE}/mods/add?gameid=3#files`);
  // Closing or reloading the tab is for the browser to ask.
  expect(asked).toEqual([]);
  await page.evaluate(() => location.reload()).catch(() => {});
  await expect.poll(() => asked).toEqual(['beforeunload']);
  await expect(version(page)).toHaveValue('1.0');

  await link(page, 'Change game').click();
  await leaving(page).getByRole('button', { name: 'Leave' }).click();
  await expect(version(page)).toHaveCount(0);
  await expect(page).toHaveURL(`${SITE}/add`);
  // Nothing is asked once the form is gone.
  await page.reload({ waitUntil: 'commit' });
  expect(asked).toEqual(['beforeunload']);
});

/** The form between two other pages of ours, with something in it that is gone after leaving. */
async function between(page: Page): Promise<void> {
  await page.goto('/add', { waitUntil: 'commit' });
  await view(page).locator('.add-games a').filter({ hasText: 'Celeste' }).first().click();
  await expect(page).toHaveURL(`${SITE}/add?gameid=3`);
  await view(page).getByRole('link', { name: /^Mod / }).click();
  await expect(version(page)).toBeVisible();
  await link(page, 'Change game').click();
  await expect(page).toHaveURL(`${SITE}/add`);
  await page.evaluate(() => history.back());
  await expect(version(page)).toBeVisible();
  await keepNothing(page);
  await version(page).fill('1.0');
  await expect(foot(page)).toContainText('This browser keeps nothing for GameBanana');
}

test('Back and Forward ask too, and nothing in the history is lost when the answer is no', async ({ page }) => {
  await between(page);
  const places = await page.evaluate(() => history.length);
  for (const way of ['forward', 'back'] as const) {
    await page.evaluate((way) => history[way](), way);
    await expect(leaving(page)).toBeVisible();
    await expect(page).toHaveURL(`${SITE}/mods/add?gameid=3#files`);
    await page.keyboard.press('Escape');
    // It closes at once, and the page hears of it a moment later.
    await expect(view(page).locator('dialog')).toHaveCount(0);
    await expect(version(page)).toHaveValue('1.0');
  }
  expect(await page.evaluate(() => history.length)).toBe(places);
  // Twice in a row is still one question.
  await page.evaluate(() => (history.back(), setTimeout(() => history.back(), 20)));
  await expect(leaving(page)).toHaveCount(1);
  await expect(page).toHaveURL(`${SITE}/mods/add?gameid=3#files`);
  await leaving(page).getByRole('button', { name: 'Stay here' }).click();

  await page.evaluate(() => history.forward());
  await leaving(page).getByRole('button', { name: 'Leave' }).click();
  await expect(version(page)).toHaveCount(0);
  await expect(page).toHaveURL(`${SITE}/add`);
  await page.evaluate(() => history.back());
  await expect(version(page)).toBeVisible();
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(`${SITE}/add?gameid=3`);
});

test('Back to a place from before we counted them asks too, and a no does not go further back', async ({ page }) => {
  await between(page);
  await page.evaluate(() => history.back());
  await leaving(page).getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL(`${SITE}/add?gameid=3`);
  await page.evaluate(() => {
    history.replaceState(null, '');
    history.back();
  });
  await expect(page).toHaveURL(`${SITE}/add`);
  await page.evaluate(() => {
    history.replaceState(null, '');
    history.go(2);
  });
  await expect(version(page)).toBeVisible();
  await version(page).fill('1.0');
  await expect(foot(page)).toContainText('This browser keeps nothing for GameBanana');
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => history.back());
    await expect(leaving(page)).toBeVisible();
    await leaving(page).getByRole('button', { name: 'Stay here' }).click();
    // Also a moment later.
    await page.waitForTimeout(150);
    await expect(page).toHaveURL(`${SITE}/mods/add?gameid=3#files`);
    await expect(version(page)).toHaveValue('1.0');
  }
  await page.evaluate(() => history.back());
  await leaving(page).getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL(`${SITE}/add?gameid=3`);
  await expect(version(page)).toHaveCount(0);
  await expect(view(page).getByRole('link', { name: /^Mod / })).toBeVisible();
});

test('leaving with Back after a yes goes to the page that was asked for', async ({ page }) => {
  await between(page);
  await page.evaluate(() => history.back());
  await leaving(page).getByRole('button', { name: 'Leave' }).click();
  await expect(version(page)).toHaveCount(0);
  await expect(page).toHaveURL(`${SITE}/add?gameid=3`);
  await page.evaluate(() => history.go(2));
  await expect(page).toHaveURL(`${SITE}/add`);
});

test("GameBanana's own page is only chosen once someone really leaves", async ({ page }) => {
  await between(page);
  const original = async () => {
    await page.locator('bgbui-bar').getByRole('button', { name: /^Your account/ }).click();
    await page.locator('bgbui-bar').getByRole('button', { name: 'View original page' }).click();
  };
  await original();
  await expect(leaving(page)).toBeVisible();
  await leaving(page).getByRole('button', { name: 'Stay here' }).click();
  await expect(version(page)).toHaveValue('1.0');
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('original');
});

test('a browser that keeps nothing says so, and typing goes on', async ({ page }) => {
  await open(page);
  await expect(version(page)).toBeVisible();
  await keepNothing(page);
  await version(page).fill('1.0');
  await expect(foot(page)).toContainText('This browser keeps nothing for GameBanana, so this is gone when you close it.');
  await toStep(page, 'Text');
  await toStep(page, 'Files');
  await expect(version(page)).toHaveValue('1.0');
  expect(draftIn(page)).toBeNull();
});

test('all of it can be done with the keyboard, and the bar never hides where you are', async ({ page }) => {
  await open(page);
  await expect(version(page)).toBeVisible();
  const at = () => page.evaluate(() => {
    const host = document.querySelector('bgbui-view')!.shadowRoot!;
    const now = host.activeElement;
    if (!now) return null;
    const [box, bar] = [now.getBoundingClientRect(), host.querySelector('.add-foot')!.getBoundingClientRect()];
    return { name: now.getAttribute('aria-label') ?? now.textContent!.trim(), isHidden: !now.closest('.add-foot') && (box.top >= bar.top - 1 || box.bottom < 57) };
  });
  const tabTo = async (name: string | RegExp) => {
    for (let i = 0; i < 90; i++) {
      await page.keyboard.press('Tab');
      const here = await at();
      expect(here?.isHidden ?? false, `${here?.name} is behind a bar`).toBe(false);
      if (here && (typeof name === 'string' ? here.name === name : name.test(here.name))) return;
    }
    throw new Error(`Tab never came to ${name}`);
  };
  await tabTo('Version');
  await page.keyboard.type('1.0');
  await tabTo(/^Next/);
  await page.keyboard.press('Enter');
  await expect(button(page, 'Fill it in')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(next(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await tabTo('Go on, I will do it later');
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Installing')).toBeFocused();
  await tabTo('By hand');
  await page.keyboard.press('Enter');
  await page.keyboard.type('First: ');
  await expect(text(page, 'Installation Instructions')).toContainText('First: Download the file');
  await page.evaluate(() => (location.hash = '#settings'));
  await expect(heading(page, 'Settings')).toBeFocused();
  await tabTo(/^Comments Mode/);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowDown');
  await expect(view(page).getByRole('radio', { name: 'Buddies' })).toBeChecked();
  await tabTo(/^Next/);
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Check')).toBeFocused();
});

test('on a narrow phone nothing sticks out, and everything can be read', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const title = 'Averyveryverylongtitlewithoutanyspacesinitasitcanbe';
  await keep(page, ['New/aaaaaaaa', post({ title, subtitle: title, notes: `<p>${title}${title}</p>`, asks: `<p>${title}${title}</p>` })], ['New/bbbbbbbb', post({ title })]);
  const look = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    expect(await view(page).locator('.add-page').evaluate((root) => [...root.querySelectorAll('a, b, p, small, button, input, select, textarea, h3')].filter((e) => !e.closest('.add-steps, .crumbs, .sr') && e.getBoundingClientRect().width && (e.getBoundingClientRect().right > 344.5 || e.getBoundingClientRect().left < 11.5)).map((e) => e.textContent))).toEqual([]);
    expect(await view(page).locator('.add-page').evaluate(faint)).toEqual([]);
  };
  await open(page);
  await expect(offered(page)).toHaveCount(2);
  await look();
  await open(page, '&draft=aaaaaaaa');
  for (const name of ['Files', 'Installing', 'Pictures', 'Text', 'Credits', 'License', 'Settings', 'Check']) {
    await toStep(page, name);
    await expect(heading(page, name)).toBeVisible();
    await expect(steps(page).locator('[aria-current="step"]')).toBeInViewport({ ratio: 0.99 });
    if (name === 'Settings') await expect(row(page, 'Jam')).toBeVisible();
    if (name !== 'Check') for (const fold of await view(page).locator('.upd-fold > button').all()) await fold.click();
    await look();
    // The end of the page is not behind the bar.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    expect(await view(page).evaluate((host) => {
      const root = host.shadowRoot!;
      return root.querySelector('.add-step')!.getBoundingClientRect().bottom <= root.querySelector('.add-foot')!.getBoundingClientRect().top;
    })).toBe(true);
    if (name !== 'Check') {
      await next(page).click();
      if (await ask(page).count()) await look();
    }
  }
});
