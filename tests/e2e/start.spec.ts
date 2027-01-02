import type { Page } from '@playwright/test';
import { ME } from '../fixtures/posts.ts';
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
const link = (page: Page, name: string | RegExp) => view(page).getByRole('link', { name, exact: typeof name === 'string' });
const heading = (page: Page, name: string) => view(page).getByRole('heading', { name, exact: true });
const find = (page: Page) => view(page).getByRole('searchbox', { name: 'Search for a game' });
const unfinished = (page: Page) => view(page).getByRole('list', { name: 'Unfinished posts' }).getByRole('listitem');
const games = (page: Page) => view(page).locator('.add-games a');
const open = (page: Page, path = '/add') => page.goto(path, { waitUntil: 'commit' });
const hrefs = (page: Page, list: string) => view(page).locator(`${list} a`).evaluateAll((all) => all.map((a) => [a.querySelector('b')?.textContent ?? a.textContent!.trim(), a.getAttribute('href')!]));

const DAY = 86_400;
const now = () => Math.floor(Date.now() / 1000);
const post = (title: string, more: object = {}) => ({ model: 'Mod', game: { id: 3, name: 'Celeste', icon: '' }, step: 2, values: { title }, skipped: [], missing: [], ...more });

type Row = [place: string, draft: unknown, account?: number];
/** Puts these in the store of the browser, which the page shares with the extension. */
async function keep(page: Page, ...rows: Row[]): Promise<void> {
  await page.goto('/apps/123');
  await page.evaluate(([rows, me]) => new Promise<void>((done, fail) => {
    const asked = indexedDB.open('bgbui', 1);
    asked.onupgradeneeded = () => asked.result.createObjectStore('drafts');
    asked.onerror = () => fail(asked.error);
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
const places = (page: Page) => page.evaluate(() => new Promise<string[]>((done) => {
  const asked = indexedDB.open('bgbui', 1);
  asked.onsuccess = () => {
    const all = asked.result.transaction('drafts').objectStore('drafts').getAllKeys();
    all.onsuccess = () => {
      asked.result.close();
      done(all.result.map((key) => (key as [number, string]).join(':')));
    };
  };
}));
/** Lets the extension do something with an unfinished post, and gives the outcome. */
async function act(page: Page, act: string, draft: string, more: object = {}): Promise<any> {
  await page.evaluate((what) => {
    delete document.documentElement.dataset.testKept;
    document.documentElement.dataset.testKeep = JSON.stringify(what);
    document.dispatchEvent(new Event('bgbui:test-keep'));
  }, { act, account: ME, draft, ...more });
  return JSON.parse((await (await page.waitForFunction(() => document.documentElement.dataset.testKept)).jsonValue())!);
}

// This stays for the next test, unlike what a tab keeps.
test.afterEach(({ page }) =>
  page.evaluate(() => new Promise<void>((done) => {
    const asked = indexedDB.deleteDatabase('bgbui');
    asked.onsuccess = asked.onerror = asked.onblocked = () => done();
  })),
);

test('from Upload in the bar to the form, by choosing a game and a kind', async ({ page, server }) => {
  await open(page, '/games');
  await page.locator('bgbui-bar').getByRole('link', { name: 'Upload' }).click();
  await expect(page).toHaveURL(`${SITE}/add`);
  await expect(heading(page, 'Upload')).toBeFocused();
  await expect(page).toHaveTitle('Upload - GameBanana');
  await expect(heading(page, 'What do you want to add?')).toHaveCount(0);
  await link(page, 'Celeste').click();
  await expect(page).toHaveURL(`${SITE}/add?gameid=3`);
  expect(server.count('/add')).toBe(0);
  await link(page, /^Mod /).click();
  await expect(page).toHaveURL(`${SITE}/mods/add?gameid=3#files`);
  await expect(heading(page, 'Add a mod')).toBeFocused();
  await expect(heading(page, 'Version')).toBeVisible();
});

test('a game is chosen and changed with the keyboard', async ({ page }) => {
  await open(page);
  await expect(link(page, 'Celeste')).toBeVisible();
  await find(page).focus();
  await page.keyboard.type('mine');
  await expect(games(page)).toHaveText(['Minecraft']);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${SITE}/add?gameid=12`);
  await expect(heading(page, 'What do you want to add?')).toBeFocused();
  await expect(view(page).locator('.add-chosen')).toContainText('Minecraft');
  await page.keyboard.press('Tab');
  await expect(link(page, /^Mod /)).toBeFocused();
  await link(page, 'Change the game').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${SITE}/add`);
  await expect(find(page)).toBeFocused();
  await page.goBack({ waitUntil: 'commit' });
  await expect(view(page).locator('.add-chosen')).toContainText('Minecraft');
});

test('each kind opens its own form, in our groups', async ({ page }) => {
  await open(page, '/add?gameid=3');
  const forms = (...kinds: [string, string][]) => kinds.map(([name, slug]) => [name, `${SITE}/${slug}/add?gameid=3`]);
  await expect(view(page).getByRole('heading', { level: 3 })).toHaveText(['To download', 'While you make it', 'To talk and teach']);
  expect(await hrefs(page, '.add-kinds')).toEqual(forms(
    ['Mod', 'mods'], ['Tool', 'tools'], ['Sound', 'sounds'], ['Script', 'scripts'], ['Spray', 'sprays'],
    ['WiP', 'wips'], ['Concept', 'concepts'], ['Project', 'projects'], ['Request', 'requests'], ['Contest', 'contests'], ['Jam', 'jams'],
    ['Tutorial', 'tuts'], ['Question', 'questions'], ['Thread', 'threads'], ['Blog', 'blogs'], ['Article', 'articles'], ['News', 'news'], ['Poll', 'polls'], ['Event', 'events'], ['Ware', 'wares'],
  ));
  expect(await hrefs(page, '.add-chips')).toEqual(
    [['App', 'apps'], ['Bug', 'bugs'], ['Club', 'clubs'], ['Game', 'games'], ['Idea', 'ideas'], ['Model', 'models'], ['Review', 'reviews'], ['Studio', 'studios'], ['Status update', 'statusupdates'], ['Wiki', 'wikis']].map(([name, slug]) => [name, `${SITE}/${slug}/add`]),
  );
  await expect(view(page).getByText('points')).toHaveCount(0);
});

test('a new category opens its form, or the page of GameBanana with all of them', async ({ page }) => {
  await open(page, '/add?gameid=3');
  const choice = view(page).getByRole('combobox', { name: 'A new category for' });
  const go = link(page, 'Open the form');
  await expect(go).toHaveCount(0);
  await choice.selectOption('Tutorial');
  await expect(go).toHaveAttribute('href', `${SITE}/tutcats/add?gameid=3`);
  await choice.selectOption('Forum');
  await expect(go).toHaveAttribute('href', `${SITE}/add?gameid=3&bgbui=original`);
  await go.click();
  await expect(page.getByRole('heading', { name: 'Original /add' })).toBeVisible();
  await expect(view(page)).toHaveCount(0);
});

test('a kind without a form of ours keeps that of GameBanana', async ({ page }) => {
  await open(page, '/sounds/add?gameid=3');
  await expect(page.getByRole('heading', { name: 'Original /sounds/add' })).toBeVisible();
  await expect(view(page)).toHaveCount(0);
});

test('the form of a mod without a game asks for the game first', async ({ page }) => {
  await open(page, '/mods/add');
  await expect(heading(page, 'Which game is it for?')).toBeVisible();
  await expect(find(page)).toBeVisible();
});

test('the games are those you follow, then those you posted in, at most 12', async ({ page, server }) => {
  const mine = (id: number, name = `Game ${id}`) => ({ _sModelName: 'Mod', _idRow: id, _sName: `Mod ${id}`, _sProfileUrl: `${SITE}/mods/${id}`, _aGame: { _idRow: id, _sName: name, _sProfileUrl: `${SITE}/games/${id}` } });
  const followed = fixture('Member/UiConfig')._aSubscribedGames.map((game: any) => game._sName);
  const posted = Array.from({ length: 12 }, (_, i) => mine(40 + i));
  server.set(`Member/${ME}/Submissions/Sublog`, { body: { _aMetadata: { _nRecordCount: 14, _bIsComplete: true }, _aRecords: [mine(3, 'Celeste'), posted[0], ...posted] } });
  await open(page);
  await expect(games(page)).toHaveCount(12);
  await expect(view(page).getByText('You posted here or follow it')).toBeVisible();
  const names = await games(page).locator('b').allTextContents();
  expect(names.slice(0, followed.length).sort()).toEqual([...followed].sort());
  expect(names.slice(followed.length)).toEqual(Array.from({ length: 12 - followed.length }, (_, i) => `Game ${40 + i}`));
});

test('without any known game there is just the search', async ({ page, server }) => {
  server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _aSubscribedGames: [] } });
  await open(page);
  await expect(find(page)).toBeVisible();
  await quiet(server);
  await expect(games(page)).toHaveCount(0);
  await expect(view(page).getByText('You posted here or follow it')).toHaveCount(0);
});

test('a search without an answer or without a game says so', async ({ page, server }) => {
  await open(page);
  await find(page).fill('zzz');
  await expect(view(page).getByText('No game with this name.')).toBeVisible();
  await expect(link(page, 'Add it to GameBanana')).toHaveAttribute('href', `${SITE}/games/add`);
  await expect(games(page)).toHaveCount(0);
  server.set('Util/Game/NameMatch', { status: 500 });
  await find(page).fill('mine');
  await expect(view(page).getByRole('alert')).toContainText('Games could not be loaded.');
  server.set('Util/Game/NameMatch', () => undefined);
  await view(page).getByRole('button', { name: 'Try again' }).click();
  await expect(games(page)).toHaveText(['Minecraft']);
  await find(page).fill('');
  await expect(link(page, 'Celeste')).toBeVisible();
});

test('a game from the address is looked up, and can fail without the rest', async ({ page, server }) => {
  server.set('Game/12/ProfilePage', { status: 500 });
  await open(page, '/add?gameid=12');
  await expect(view(page).getByRole('alert')).toContainText('This game could not be loaded.');
  await expect(link(page, /^Mod /)).toHaveAttribute('href', `${SITE}/mods/add?gameid=12`);
  server.set('Game/12/ProfilePage', () => undefined);
  await view(page).getByRole('button', { name: 'Try again' }).click();
  await expect(view(page).locator('.add-chosen')).toContainText('Minecraft');
});

test('a guest goes to the login page', async ({ page, server }) => {
  asGuest(server);
  await open(page, '/add?gameid=3');
  await expect(page).toHaveURL(`${SITE}/members/account/login`);
});

test('unfinished posts stand first, the newest on top, and go on where they stopped', async ({ page }) => {
  await keep(page,
    ['New/aaaaaaaa', { at: now() - 3 * DAY, sent: false, value: post('', { step: 0 }) }],
    ['New/bbbbbbbb', { at: now() - DAY, sent: false, value: post('Ellen in her work clothes') }],
    ['New/cccccccc', { at: now() - 2 * DAY, sent: true, value: post('<b>On its way</b>') }],
    // From another version of the extension.
    ['New/dddddddd', { at: now(), sent: false, value: { model: 'Mod', pages: [] } }],
    ['New/eeeeeeee', 'nothing'],
    ['New/ffffffff', { at: now() - 4 * DAY, sent: false, value: { model: 'Mod', game: { id: 3 }, step: 40, values: { mood: 'good' } } }],
  );
  await open(page);
  await expect(unfinished(page).locator('b')).toHaveText(['Ellen in her work clothes', '<b>On its way</b>', 'A mod without a title yet', 'A mod without a title yet']);
  await expect(unfinished(page).locator('small')).toHaveText([
    'Mod for Celeste. You stopped 1 day ago at Pictures.',
    'Mod for Celeste. It was on its way 2 days ago, without an answer.',
    'Mod for Celeste. You stopped 3 days ago at Files.',
    'Mod. You stopped 4 days ago.',
  ]);
  await expect(link(page, 'Go on with Ellen in her work clothes')).toHaveAttribute('href', `${SITE}/mods/add?gameid=3&draft=bbbbbbbb`);
});

test('another account does not see them, also when it logs in meanwhile', async ({ page, server }) => {
  const now = Math.floor(Date.now() / 1000);
  await keep(page, ['New/aaaaaaaa', { at: now, sent: false, value: post('Mine') }], ['New/bbbbbbbb', { at: now, sent: false, value: post('Theirs') }, 5]);
  // The tab still thinks of the first account.
  server.set('Member/UiConfig', { body: { ...fixture('Member/UiConfig'), _idMemberRow: 5 }, delayMs: 500 });
  await open(page);
  await expect(find(page)).toBeVisible();
  await expect(unfinished(page)).toHaveCount(0);
  await expect(unfinished(page).locator('b')).toHaveText(['Theirs']);
  server.set('Member/UiConfig', { body: fixture('Member/UiConfig') });
  // As another tab tells it.
  await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'bgbui:old', newValue: '[["account"]]' })));
  await expect(unfinished(page).locator('b')).toHaveText(['Mine']);
});

test('removing one asks once more, and takes its files along', async ({ page }) => {
  const draft = (title: string) => ({ at: now(), sent: false, value: post(title) });
  await keep(page, ['New/aaaaaaaa', draft('One')], ['New/aaaaaaaa/f1', draft('file')], ['New/aaaaaaaab', draft('Close by')], ['New/bbbbbbbb', draft('Two')], ['New/bbbbbbbb/f1', draft('file')], ['New/aaaaaaaa', draft('Theirs'), 5]);
  await open(page);
  await expect(unfinished(page)).toHaveCount(3);
  await view(page).getByRole('button', { name: 'Remove One' }).click();
  await expect(unfinished(page)).toHaveCount(3);
  await view(page).getByRole('button', { name: 'Really remove it?' }).click();
  await expect(unfinished(page)).toHaveCount(2);
  await expect(heading(page, 'Upload')).toBeFocused();
  expect(await places(page)).toEqual(['5:New/aaaaaaaa', `${ME}:New/aaaaaaaab`, `${ME}:New/bbbbbbbb`, `${ME}:New/bbbbbbbb/f1`]);
});

test('one that is open in another tab is not removed', async ({ page, other }) => {
  await keep(page, ['New/aaaaaaaa', { at: now(), sent: false, value: post('One') }]);
  await open(other, '/games');
  expect(await act(other, 'claim', 'aaaaaaaa')).toBe(true);
  await open(page);
  const remove = async () => {
    await view(page).getByRole('button', { name: 'Remove One' }).click();
    await view(page).getByRole('button', { name: 'Really remove it?' }).click();
  };
  await remove();
  await expect(unfinished(page).getByRole('alert')).toHaveText('This is open in another tab. Close it there first.');
  expect(await places(page)).toEqual([`${ME}:New/aaaaaaaa`]);
  await act(other, 'free', 'aaaaaaaa');
  await remove();
  await expect(unfinished(page)).toHaveCount(0);
  expect(await places(page)).toEqual([]);
});

test('one that the browser does not remove stays, and says so', async ({ page }) => {
  await keep(page, ['New/aaaaaaaa', { at: now(), sent: false, value: post('One') }]);
  await open(page);
  await expect(unfinished(page)).toHaveCount(1);
  // The page and the extension share the storage, so a newer one stands in the way.
  await page.evaluate(() => new Promise<void>((done) => {
    const asked = indexedDB.open('bgbui', 99);
    asked.onsuccess = () => {
      asked.result.close();
      done();
    };
  }));
  await view(page).getByRole('button', { name: 'Remove One' }).click();
  await view(page).getByRole('button', { name: 'Really remove it?' }).click();
  await expect(unfinished(page).getByRole('alert')).toHaveText('This browser could not remove it. Try again in a moment.');
  await expect(unfinished(page).locator('b')).toHaveText(['One']);
});

test('only one of two tabs can have an unfinished post, and closing it lets go', async ({ page, browserWithExtension }) => {
  await open(page, '/games');
  const second = await browserWithExtension.newPage();
  await open(second, '/games');
  expect(await act(second, 'claim', 'aaaaaaaa')).toBe(true);
  expect(await act(page, 'claim', 'aaaaaaaa')).toBe(false);
  expect(await act(page, 'claim', 'bbbbbbbb')).toBe(true);
  await second.close();
  await expect.poll(() => act(page, 'claim', 'aaaaaaaa')).toBe(true);
});

test('what another tab did with one shows on coming back', async ({ page, other }) => {
  await keep(page, ['New/aaaaaaaa', { at: now(), sent: false, value: post('One') }]);
  await open(page);
  await expect(unfinished(page)).toHaveCount(1);
  await open(other, '/games');
  expect(await act(other, 'drop', 'aaaaaaaa')).toBe(true);
  // A browser without a window never hides a tab.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(unfinished(page)).toHaveCount(0);
});

test('a kept file is the same after a reload', async ({ page }) => {
  const bytes = Array.from({ length: 5000 }, (_, i) => (i * 7) % 256);
  await open(page, '/games');
  const choose = (name: string) => page.evaluate(([bytes, name]) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', id: 'test-upload' });
    const given = new DataTransfer();
    given.items.add(new File([new Uint8Array(bytes)], name, { type: 'application/zip' }));
    input.files = given.files;
    document.body.append(input);
  }, [bytes, name] as const);
  await choose('試作 "v2".zip');
  expect(await act(page, 'post', 'aaaaaaaa', { post: post('One') })).toBe(true);
  expect(await act(page, 'file', 'aaaaaaaa')).toBe(true);
  await page.reload({ waitUntil: 'commit' });
  await expect(heading(page, 'Games')).toBeVisible();
  expect(await act(page, 'read', 'aaaaaaaa')).toEqual([{ id: 'f1', name: '試作 "v2".zip', type: 'application/zip', bytes }]);
  await open(page);
  await expect(unfinished(page).locator('b')).toHaveText(['One']);
});

test('a file never comes back once one that is too large took its place', async ({ page }) => {
  await open(page, '/games');
  const choose = (size: number) => page.evaluate((size) => {
    document.querySelector('#test-upload')?.remove();
    const input = Object.assign(document.createElement('input'), { type: 'file', id: 'test-upload' });
    const given = new DataTransfer();
    given.items.add(new File([new Uint8Array(size)], `${size}.zip`));
    input.files = given.files;
    document.body.append(input);
  }, size);
  await choose(10);
  expect(await act(page, 'file', 'aaaaaaaa')).toBe(true);
  expect(await act(page, 'read', 'aaaaaaaa')).toMatchObject([{ name: '10.zip' }]);
  await choose(100_000_001);
  expect(await act(page, 'file', 'aaaaaaaa')).toBe(false);
  expect(await act(page, 'read', 'aaaaaaaa')).toEqual([]);
});

test('on a narrow phone nothing sticks out, and everything can be read', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await keep(page, ['New/aaaaaaaa', { at: now(), sent: false, value: post('Averyveryverylongtitlewithoutanyspacesinit as it can be') }]);
  for (const path of ['/add', '/add?gameid=3']) {
    await open(page, path);
    await expect(unfinished(page)).toHaveCount(1);
    await expect(view(page).locator('.add-chosen b, .add-games b').first()).toBeVisible();
    await view(page).getByRole('button', { name: /^Remove/ }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    const outside = await view(page).locator('.add-page :is(a, b, small, button, input, select)').evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().right > 344.5 || e.getBoundingClientRect().left < 11.5).map((e) => e.textContent));
    expect(outside).toEqual([]);
    expect(await view(page).locator('.add-page').evaluate(faint)).toEqual([]);
  }
});
