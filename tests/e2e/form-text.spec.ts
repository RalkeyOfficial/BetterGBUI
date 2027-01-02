import type { Locator, Page } from '@playwright/test';
import type { PostValues } from '../../src/form/values';
import { LEAST } from '../fixtures/filled.ts';
import { nameOf } from '../fixtures/forms.ts';
import { record } from '../fixtures/lists.ts';
import { png } from '../fixtures/pictures.ts';
import { ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, faint, quiet, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const part = (page: Page, name: string) => view(page).getByRole('region', { name, exact: true });
/** A part that is one line. */
const fold = (page: Page, name: string) => view(page).locator('.upd-fold').filter({ has: page.getByRole('button', { name: new RegExp(`^${name}`) }) });
const unfold = (page: Page, name: string) => fold(page, name).getByRole('button').first().click();
const inside = (root: Locator, name: string) => root.getByRole('button', { name, exact: true });
const toStep = (page: Page, name: string) => view(page).getByRole('list', { name: 'Steps' }).getByRole('button', { name }).click();
const next = (page: Page) => view(page).getByRole('button', { name: /^Next: / });

const needs = (page: Page) => part(page, 'Requirements');
const rows = (page: Page) => needs(page).locator('.add-needs > li');
const yes = (page: Page) => needs(page).getByRole('radio', { name: 'Yes, it needs something' }).check();
/** Adds one of a kind, and gives its row. */
async function add(page: Page, kind: string): Promise<Locator> {
  const before = await rows(page).count();
  await needs(page).locator('.add-picks').getByRole('button', { name: new RegExp(`^${kind}`) }).click();
  const row = rows(page).nth(before);
  await expect(row.getByLabel('Name')).toBeFocused();
  return row;
}
const offers = (page: Page) => needs(page).getByRole('listbox').getByRole('option');
const names = (page: Page) => rows(page).getByLabel('Name').evaluateAll((all) => all.map((one) => (one as HTMLInputElement).value));

const category = (page: Page) => part(page, 'Category');
const tiles = (page: Page) => category(page).locator('.add-tile');
const tile = (page: Page, name: string) => tiles(page).filter({ has: page.getByText(name, { exact: true }) });
const pick = (page: Page, name: string) => tile(page, name).getByRole('button').first().click();
const look = (page: Page, name: string) => inside(category(page), `Look inside ${name}`).click();
const path = (page: Page) => category(page).getByRole('navigation', { name: 'Chosen category' });
const looking = (page: Page) => category(page).getByRole('navigation', { name: 'Looking in' });
const find = (page: Page) => category(page).getByRole('searchbox', { name: 'Search all categories' });

const tags = (page: Page) => fold(page, 'Tags');
const chosen = (page: Page) => tags(page).locator('.add-chosen-tags button');

const DRAFT = 'aaaaaaaa';
/** Begins with everything filled in, and these instead. */
async function goOn(page: Page, step: string, values: Partial<PostValues> = {}, game = 3): Promise<void> {
  await page.goto('/apps/123');
  const post = { model: 'Mod', game: { id: game, name: 'Celeste', icon: '' }, step: 0, values: { ...LEAST, ...values }, skipped: [], missing: [] };
  const bytes = { a: [...png(400, 100, () => [1, 2, 3, 255])], b: [...png(400, 100, () => [9, 8, 7, 255])], f: [1, 2, 3, 4, 5] };
  await page.evaluate(([post, bytes, me, place]) => new Promise<void>((done) => {
    const asked = indexedDB.open('bgbui', 1);
    asked.onupgradeneeded = () => asked.result.createObjectStore('drafts');
    asked.onsuccess = () => {
      const work = asked.result.transaction('drafts', 'readwrite');
      const keep = (value: unknown, where: string) => work.objectStore('drafts').put({ at: Math.floor(Date.now() / 1000), sent: false, value }, [me, where]);
      keep(post, place);
      for (const [id, all] of Object.entries(bytes)) keep(new File([new Uint8Array(all)], id === 'f' ? 'f.zip' : `${id}.png`, { type: id === 'f' ? '' : 'image/png' }), `${place}/${id}`);
      work.oncomplete = () => {
        asked.result.close();
        done();
      };
    };
  }), [post as object, bytes as Record<string, number[]>, ME, `New/${DRAFT}`] as const);
  await open(page, step, game);
}
const open = (page: Page, step: string, game = 3) => page.goto(`/mods/add?gameid=${game}&draft=${DRAFT}#${step}`, { waitUntil: 'commit' });
/** What the browser keeps of the post. */
const kept = (page: Page) => page.evaluate(([me, place]) => new Promise<PostValues>((done) => {
  const asked = indexedDB.open('bgbui', 1);
  asked.onsuccess = () => {
    const one = asked.result.transaction('drafts').objectStore('drafts').get([me, place]);
    one.onsuccess = () => {
      asked.result.close();
      done(one.result.value.values);
    };
  };
}), [ME, `New/${DRAFT}`] as const);

/** Posts what is on screen, and gives what GameBanana got for a part. */
async function post(page: Page, server: FakeSite): Promise<(id: string) => [string, string][]> {
  await page.evaluate(() => {
    delete document.documentElement.dataset.testSent;
    document.dispatchEvent(new Event('bgbui:test-post'));
  });
  await expect(page.locator('html')).toHaveAttribute('data-test-sent', /"is":"posted"/);
  const { entries } = server.posted.at(-1)!;
  return (id) => entries.flatMap(([name, value]): [string, string][] => (name.startsWith(nameOf(id)) ? [[name.slice(32), value]] : []));
}
/** One requirement as GameBanana gets it. */
const need = (name: string, url: string, level: string, state: string) => [['[_aDescriptions][]', name], ['[_aUrls][]', url], ['[_aActions][]', level], ['[_aActionRecommendations][]', state]];

const asked = (server: FakeSite, path: string, query = '') => server.hits.filter((hit) => hit.path === path && hit.query.includes(query)).length;
/** Answers a search with these, by the section. */
function offer(server: FakeSite, found: Record<string, [id: number, name: string, game: string][]>): void {
  server.set('Util/Search/Results', (query) => {
    const model = query.get('_sModelName')!;
    const all = (found[model] ?? []).filter(([, name]) => name.toLowerCase().includes(query.get('_sSearchString')!.toLowerCase()));
    return { body: { _aMetadata: { _nRecordCount: all.length, _bIsComplete: true }, _aRecords: all.map(([id, _sName, game]) => record(model, id, { _sName, _sSingularTitle: model, _sProfileUrl: `${SITE}/${model.toLowerCase()}s/${id}`, _aGame: { _idRow: 7, _sName: game, _sProfileUrl: `${SITE}/games/7` } })) } };
  });
}

/** Five levels deep, with the names of a real game. */
const TREE: Record<number, [name: string, count: number, inside: number[]]> = {
  0: ['', 0, [100, 101, 102, 103]],
  100: ['Bangboo Skins', 54, []],
  101: ['Character Skins', 5825, [110, 111]],
  102: ['Other/Misc', 290, []],
  103: ['UI', 331, [130]],
  110: ['Ellen', 310, []],
  111: ['Sunbringer', 149, [120, 121, 122]],
  120: ['Dracaene Sunbringer', 34, []],
  121: ['Eldreda Sunbringer', 79, [140]],
  122: ['Lindverne <b>Sunbringer</b>', 36, []],
  130: ['Character UI', 12, []],
  140: ['Work Clothes', 0, [150]],
  150: ['Short Sleeves', 0, []],
};
function plant(server: FakeSite, failing: number[] = []): void {
  server.set('Mod/Categories', (query) => {
    const parent = Number(query.get('_idCategoryRow') ?? 0);
    if (failing.includes(parent)) return { status: 500 };
    const level = TREE[parent]![2].map((id) => ({ _idRow: id, _sName: TREE[id]![0], _nItemCount: TREE[id]![1], _nCategoryCount: TREE[id]![2].length, _sIconUrl: id < 110 ? `${SITE}/pictures/cat-${id}.png` : '' }));
    return { body: query.get('_bShowEmpty') === 'true' ? level : level.filter((one) => one._nItemCount) };
  });
}
/** The library of two categories, and of all others. */
function stock(server: FakeSite): void {
  const software = { 'Software Used': ['Blender', 'GIMP', 'Photoshop'] };
  server.set('/responders/sar', (query) => ({ body: JSON.stringify({ ...(query.get('catid') === '103' && { Own: { Style: ['Dark', 'Small'] } }), All: software }) }));
}

test.beforeEach(({ server }) => {
  plant(server);
  stock(server);
});
test.afterEach(async ({ page }) => {
  await page.goto('/apps/123');
  await page.evaluate(() => new Promise<void>((done) => {
    const asked = indexedDB.deleteDatabase('bgbui');
    asked.onsuccess = asked.onerror = asked.onblocked = () => done();
  }));
});

test('each requirement reads as a sentence with only the words that fit it, and is posted that way', async ({ page, server }) => {
  await goOn(page, 'installing', { needs: '' });
  await expect(rows(page)).toHaveCount(0);
  await yes(page);
  const program = await add(page, 'Mod or program');
  await program.getByLabel('Name').fill('XXMI Launcher');
  await program.getByLabel('Link').fill('github.com/SpectrumQT/XXMI-Launcher');
  await expect(program.locator('.add-need-is')).toHaveText(/^\s*is\s*Required\s*Recommended\s*to be\s*Installed\s*Uninstalled\s*$/);
  await expect(program.getByRole('radio', { checked: true })).toHaveCount(2);
  await expect(program.getByRole('radio', { name: 'Required' })).toBeChecked();
  await expect(program.getByRole('radio', { name: 'Installed', exact: true })).toBeChecked();
  const file = await add(page, 'File');
  await expect(program.getByLabel('Link')).toHaveValue('https://github.com/SpectrumQT/XXMI-Launcher');
  await file.getByLabel('Name').fill('d3dx.ini');
  await file.getByRole('radio', { name: 'Absent' }).check();
  const setting = await add(page, 'Setting');
  await setting.getByLabel('Name').fill('Bloom');
  await expect(setting.getByLabel('Link')).toHaveCount(0);
  await setting.getByRole('radio', { name: 'Off' }).check();
  await setting.getByLabel('Other words').selectOption('Enabled / Disabled');
  await expect(setting.getByRole('radio', { name: 'Disabled' })).toBeChecked();
  await setting.getByLabel('Other words').selectOption('True / False');
  await expect(setting.getByRole('radio', { name: 'False' })).toBeChecked();
  const other = await add(page, 'Something else');
  await other.getByLabel('Name').fill('16 GB of memory');
  await other.getByRole('radio', { name: 'Recommended' }).check();
  await expect(other.locator('.add-need-is')).toHaveText(/^\s*is\s*Required\s*Recommended\s*$/);

  await inside(other, 'Move 16 GB of memory up, now 4 of 4').click();
  await expect(inside(rows(page).nth(2), 'Move 16 GB of memory up, now 3 of 4')).toBeFocused();
  expect(await names(page)).toEqual(['XXMI Launcher', 'd3dx.ini', '16 GB of memory', 'Bloom']);
  await rows(page).nth(1).locator('.add-need-top > .icon').dragTo(rows(page).nth(0), { targetPosition: { x: 20, y: 12 } });
  await expect.poll(() => names(page)).toEqual(['d3dx.ini', 'XXMI Launcher', '16 GB of memory', 'Bloom']);

  // An empty one is not sent, and after "No" nothing is.
  await add(page, 'File');
  const sent = await post(page, server);
  expect(sent('Requirements')).toEqual([
    ...need('d3dx.ini', '', '1', '4'),
    ...need('XXMI Launcher', 'https://github.com/SpectrumQT/XXMI-Launcher', '1', '1'),
    ...need('16 GB of memory', '', '2', '< select >'),
    ...need('Bloom', '', '1', '10'),
  ]);
  await needs(page).getByRole('radio', { name: 'No, only the game' }).check();
  await expect(rows(page)).toHaveCount(0);
  expect((await post(page, server))('Requirements')).toEqual(need('', '', '< select >', '< select >'));
  // What was filled in is still there for who made a mistake.
  await yes(page);
  await expect(rows(page)).toHaveCount(5);
  await inside(rows(page).nth(4), 'Remove File').click();
  await expect(inside(rows(page).nth(3), 'Remove Bloom')).toBeFocused();
});

test('a suggestion fills in the name and the link, with the mouse or the keyboard', async ({ page, server }) => {
  const all: Parameters<typeof offer>[1] = { Tool: [[16472, 'ORFix', 'Genshin Impact'], [21129, 'ORFix &lt;i&gt;2&lt;/i&gt;', 'Zenless Zone Zero']], Mod: [[5, 'Orfix for hats', 'Celeste']] };
  offer(server, all);
  await goOn(page, 'installing', { needs: '' });
  await expect(needs(page).getByText('Yes, it needs something')).toBeVisible();
  await quiet(server);
  expect([asked(server, 'Util/Search/Results'), asked(server, `Member/${ME}/Submissions/Sublog`)]).toEqual([0, 0]);
  await yes(page);
  const row = await add(page, 'Mod or program');
  const name = row.getByRole('combobox', { name: 'Name' });
  await page.keyboard.type('orfix', { delay: 20 });
  await expect(offers(page)).toHaveText([/^ORFix\s*Tool for Genshin Impact$/, /^ORFix <i>2<\/i>\s*Tool for Zenless Zone Zero$/, /^Orfix for hats\s*Mod for Celeste$/]);
  // Once for the tools and once for the mods, not at every key.
  expect([asked(server, 'Util/Search/Results'), asked(server, 'Util/Search/Results', '_sSearchString=orfix&')]).toEqual([2, 2]);
  await expect(name).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(offers(page)).toHaveCount(0);
  await expect(name).toHaveValue('orfix');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(offers(page).nth(1)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Enter');
  await expect(name).toHaveValue('ORFix <i>2</i>');
  await expect(name).toBeFocused();
  await expect(offers(page)).toHaveCount(0);
  await expect(row.getByLabel('Link')).toHaveValue(`${SITE}/tools/21129`);

  const second = await add(page, 'Mod or program');
  await page.keyboard.type('hats');
  await offers(page).click();
  await expect(second.getByLabel('Name')).toHaveValue('Orfix for hats');
  await expect(second.getByLabel('Name')).toBeFocused();
  // Nothing is chosen for who just types on.
  const third = await add(page, 'Mod or program');
  await page.keyboard.type('orfix');
  await expect(offers(page)).toHaveCount(3);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(third.getByLabel('Name')).toHaveValue('orfix');
  await expect(third.getByLabel('Link')).toBeFocused();
  await expect(offers(page)).toHaveCount(0);
  await expect(third.getByLabel('Link')).toHaveValue('');
  // The last ones stay while the next are on their way.
  server.set('Util/Search/Results', () => ({ delayMs: 1500, body: { _aMetadata: { _nRecordCount: 0, _bIsComplete: true }, _aRecords: [] } }));
  await third.getByLabel('Name').focus();
  await page.keyboard.press('End');
  await page.keyboard.type('e');
  const sent = asked(server, 'Util/Search/Results');
  await expect.poll(() => asked(server, 'Util/Search/Results')).toBeGreaterThan(sent);
  await expect(offers(page)).toHaveCount(3);
  await expect(offers(page)).toHaveCount(0);
  offer(server, all);
  await third.getByLabel('Name').fill('orfix');
  await expect(offers(page)).toHaveCount(3);
  // Only what is downloaded is searched for.
  const before = asked(server, 'Util/Search/Results');
  await add(page, 'Setting');
  await page.keyboard.type('orfix');
  await quiet(server);
  expect(asked(server, 'Util/Search/Results')).toBe(before);
  expect((await post(page, server))('Requirements').filter(([ending]) => /Urls|Descr/.test(ending)).map(([, value]) => value)).toEqual(['ORFix <i>2</i>', `${SITE}/tools/21129`, 'Orfix for hats', `${SITE}/mods/5`, 'orfix', '', 'orfix', '']);
});

/** An earlier post with one requirement of each sort. Of those to download, only the first has a link. */
function remember(server: FakeSite): void {
  server.set(`Member/${ME}/Submissions/Sublog`, { body: { _aMetadata: { _nRecordCount: 1, _bIsComplete: true }, _aRecords: [record('Mod', 700)] } });
  server.set('Mod/700/ProfilePage', { body: { _idRow: 700, _sName: 'Earlier', _sProfileUrl: `${SITE}/mods/700`, _aRequirements: [['XXMI Launcher', 'https://xxmi.example/get'], ['Big Numbers', '', 'Uninstalled', 'BlueColor', 'Required', 'OrangeColor'], ['Bloom', 'https://bloom.example/how', 'Off', 'BlueColor', 'Recommended', 'OrangeColor'], ['16 GB of memory', '', '', '', 'Recommended', 'OrangeColor']] } });
}

test('what earlier posts needed can be added with a click, as it was', async ({ page, server }) => {
  remember(server);
  await goOn(page, 'installing', { needs: '' });
  await yes(page);
  const earlier = needs(page).locator('.add-earlier');
  await expect(earlier.getByRole('button')).toHaveText(['XXMI Launcher', 'Big Numbers', 'Bloom', '16 GB of memory']);
  await earlier.getByRole('button', { name: 'XXMI Launcher' }).click();
  await expect(earlier.getByRole('button', { name: 'Big Numbers' })).toBeFocused();
  await earlier.getByRole('button', { name: 'Big Numbers' }).click();
  await earlier.getByRole('button', { name: 'Bloom' }).click();
  await earlier.getByRole('button', { name: '16 GB of memory' }).click();
  await expect(earlier).toHaveCount(0);
  await expect(rows(page).nth(3).locator('.add-need-is')).toHaveText(/^\s*is\s*Required\s*Recommended\s*$/);
  // A setting has no link, but this one had. Its field stays until someone leaves it.
  const link = rows(page).nth(2).getByLabel('Link');
  await link.fill('');
  await expect(link).toBeFocused();
  await page.keyboard.type('b.example');
  await expect(link).toHaveValue('b.example');
  await link.fill('');
  await page.keyboard.press('Enter');
  await expect(link).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(link).toHaveCount(0);
  // They are among the suggestions too, without asking GameBanana.
  await inside(rows(page).nth(0), 'Remove XXMI Launcher').click();
  await add(page, 'Mod or program');
  await page.keyboard.type('xx');
  await expect(offers(page).first()).toHaveText(/^XXMI Launcher\s*From your earlier posts$/);
  await offers(page).first().click();
  expect((await post(page, server))('Requirements')).toEqual([...need('Big Numbers', '', '1', '2'), ...need('Bloom', '', '2', '8'), ...need('16 GB of memory', '', '2', '< select >'), ...need('XXMI Launcher', 'https://xxmi.example/get', '1', '1')]);

  // Without a link of its own, a suggestion leaves what was typed there, but not the link of another suggestion.
  await inside(rows(page).nth(0), 'Remove Big Numbers').click();
  await inside(rows(page).nth(1), 'Remove 16 GB of memory').click();
  const last = rows(page).last();
  await last.getByLabel('Name').fill('big');
  await offers(page).first().click();
  await expect(last.getByLabel('Link')).toHaveValue('');
  await last.getByLabel('Link').fill('https://mine.example/big');
  await last.getByLabel('Name').fill('big');
  await offers(page).first().click();
  await expect(last.getByLabel('Name')).toHaveValue('Big Numbers');
  await expect(last.getByLabel('Link')).toHaveValue('https://mine.example/big');
  // "Something else" is not among them.
  await last.getByLabel('Name').fill('16 gb');
  await expect(offers(page).first()).toBeVisible();
  await expect(offers(page).filter({ hasText: 'From your earlier posts' })).toHaveCount(0);
});

test('the link that came with a suggestion goes when another is picked, and one of your own stays', async ({ page, server }) => {
  remember(server);
  const chip = (name: string) => needs(page).locator('.add-earlier').getByRole('button', { name }).click();
  const link = rows(page).first().getByLabel('Link');
  const another = async () => {
    await rows(page).first().getByLabel('Name').fill('big');
    await offers(page).first().click();
    await expect(rows(page).first().getByLabel('Name')).toHaveValue('Big Numbers');
  };
  const begin = async () => {
    await goOn(page, 'installing', { needs: 'yes' });
    await chip('XXMI Launcher');
    await expect(link).toHaveValue('https://xxmi.example/get');
  };
  const between: [what: string, act: () => Promise<unknown>][] = [
    ['at once', async () => {}],
    ['another step and back', async () => {
      await toStep(page, 'Text');
      await expect(category(page)).toBeVisible();
      await toStep(page, 'Installing');
    }],
    ['a reload', async () => {
      await expect.poll(async () => (await kept(page)).requirements.length).toBe(1);
      await page.reload({ waitUntil: 'commit' });
    }],
  ];
  for (const [what, act] of between) {
    await test.step(what, async () => {
      await begin();
      await act();
      await another();
      await expect.soft(link).toHaveValue('');
      // And one that was changed by hand, even back to what it was.
      await begin();
      await link.fill('https://xxmi.example/ge');
      await link.press('End');
      await link.press('t');
      await expect.poll(async () => (await kept(page)).requirements[0]?.url).toBe('https://xxmi.example/get');
      await act();
      await another();
      await expect.soft(link).toHaveValue('https://xxmi.example/get');
    });
  }
  expect((await post(page, server))('Requirements')).toEqual(need('Big Numbers', 'https://xxmi.example/get', '1', '2'));
});

test('on a phone, leaving a link moves nothing below it while the finger or mouse is down', async ({ page, server }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  remember(server);
  await goOn(page, 'installing', { needs: 'yes' });
  await needs(page).locator('.add-earlier').getByRole('button', { name: 'Bloom' }).click();
  const link = rows(page).first().getByLabel('Link');
  const pick = needs(page).locator('.add-picks').getByRole('button', { name: /^Setting/ });
  for (const [text, left] of [['', 0], ['no address', 1]] as const) {
    await link.fill(text);
    await pick.scrollIntoViewIfNeeded();
    const tip = needs(page).locator('.add-picks + *');
    const before = [await pick.boundingBox(), await tip.boundingBox(), await needs(page).evaluate((e) => e.clientHeight)];
    const { x, y } = (await pick.boundingBox())!;
    await page.mouse.move(x + 20, y + 5);
    await page.mouse.down();
    await expect(link).not.toBeFocused();
    expect.soft([await pick.boundingBox(), await tip.boundingBox(), await needs(page).evaluate((e) => e.clientHeight)]).toEqual(before);
    await page.mouse.up();
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).nth(1).getByLabel('Name')).toBeFocused();
    await expect(link).toHaveCount(left);
    await inside(rows(page).nth(1), 'Remove Setting').click();
    if (!left) {
      await inside(rows(page).first(), 'Remove Bloom').click();
      await needs(page).locator('.add-earlier').getByRole('button', { name: 'Bloom' }).click();
    }
  }
});

test('without any search, requirements are typed by hand', async ({ page, server }) => {
  server.set('Util/Search/Results', { status: 500 });
  server.set(`Member/${ME}/Submissions/Sublog`, { status: 500 });
  await goOn(page, 'installing', { needs: '' });
  await yes(page);
  const row = await add(page, 'Mod or program');
  await page.keyboard.type('Loader');
  await expect(row.getByText('Searching does not work right now. You can type it yourself.')).toBeVisible();
  await expect(row.getByLabel('Name')).toBeFocused();
  await page.keyboard.type(' 2');
  await row.getByLabel('Link').fill('no address');
  // Not while it is being typed.
  await expect(row.getByLabel('Link')).toHaveValue('no address');
  await expect(needs(page).getByRole('alert')).toHaveCount(0);
  await row.getByRole('radio', { name: 'Recommended' }).check();
  await expect(needs(page).getByText('no address is not a web address.')).toBeVisible();
  await row.getByLabel('Link').fill('https://loader.example/2');
  await expect(needs(page).getByText('is not a web address')).toHaveCount(0);
  expect((await post(page, server))('Requirements')).toEqual(need('Loader 2', 'https://loader.example/2', '2', '1'));

  await row.getByLabel('Name').fill('');
  await next(page).click();
  await expect(needs(page).getByText('Give every requirement a name.')).toBeVisible();
});

test('a category five levels deep, chosen level by level', async ({ page, server }) => {
  await goOn(page, 'text', { category: 0 });
  await expect(tiles(page).locator('b')).toHaveText(['Character Skins', 'UI', 'Other/Misc', 'Bangboo Skins']);
  await expect(tile(page, 'UI').locator('img')).toHaveAttribute('src', `${SITE}/pictures/cat-103.png`);
  await expect(path(page)).toHaveCount(0);
  await pick(page, 'Character Skins');
  await expect(category(page).getByText('You can leave it at Character Skins, or choose one inside it if that fits better.')).toBeVisible();
  await pick(page, 'Sunbringer');
  await expect(tiles(page).locator('b')).toHaveText(['Dracaene Sunbringer', 'Eldreda Sunbringer', 'Lindverne Sunbringer']);
  await pick(page, 'Eldreda Sunbringer');
  // Empty ones can be chosen as well.
  await pick(page, 'Work Clothes');
  await pick(page, 'Short Sleeves');
  await expect(path(page).getByRole('button')).toHaveText(['All', 'Character Skins', 'Sunbringer', 'Eldreda Sunbringer', 'Work Clothes', 'Short Sleeves']);
  await expect(path(page).locator('[aria-current]')).toHaveText('Short Sleeves');
  await expect(tile(page, 'Short Sleeves').getByRole('button').first()).toHaveAttribute('aria-pressed', 'true');
  await expect(tile(page, 'Short Sleeves').getByRole('button').first()).toBeFocused();
  // Only what was opened was asked for.
  expect(server.hits.filter((hit) => hit.path === 'Mod/Categories').map((hit) => new URLSearchParams(hit.query).get('_idCategoryRow'))).toEqual([null, '101', '111', '121', '140']);
  expect((await post(page, server))('Category')).toEqual([['', '3'], ['_chld', '150']]);
});

test('a category with others inside can be chosen, and stays chosen while someone looks around', async ({ page, server }) => {
  await goOn(page, 'text', { category: 0 });
  await look(page, 'Character Skins');
  await expect(looking(page)).toContainText('Character Skins');
  await expect(path(page)).toHaveCount(0);
  expect((await kept(page)).category).toBe(0);
  await pick(page, 'Sunbringer');
  await expect(looking(page)).toHaveCount(0);
  await expect(path(page).getByRole('button')).toHaveText(['All', 'Character Skins', 'Sunbringer']);

  await inside(path(page), 'All').click();
  await expect(tiles(page).locator('b')).toHaveText(['Character Skins', 'UI', 'Other/Misc', 'Bangboo Skins']);
  await look(page, 'UI');
  await expect(tiles(page).locator('b')).toHaveText(['Character UI']);
  await expect(inside(looking(page), 'UI')).toBeFocused();
  await expect(path(page).locator('[aria-current]')).toHaveText('Sunbringer');
  expect((await kept(page)).category).toBe(111);
  await inside(category(page), 'Back to Sunbringer').click();
  await expect(tiles(page).locator('b')).toHaveText(['Dracaene Sunbringer', 'Eldreda Sunbringer', 'Lindverne Sunbringer']);
  await expect(inside(path(page), 'Sunbringer')).toBeFocused();
  expect((await post(page, server))('Category')).toEqual([['', '3'], ['_chld', '111']]);

  // One above it, which was not chosen on the way.
  await inside(path(page), 'Character Skins').click();
  await inside(category(page), 'Choose Character Skins').click();
  await expect(path(page).getByRole('button')).toHaveText(['All', 'Character Skins']);
  expect((await post(page, server))('Category')).toEqual([['', '3'], ['_chld', '101']]);
});

test('a category of which only the number is known gets its name', async ({ page, server }) => {
  server.set('ModCategory/121/ProfilePage', { body: { _idRow: 121, _sName: 'Eldreda Sunbringer' } });
  await goOn(page, 'text', { category: 121, way: [] });
  await expect(path(page)).toHaveText(/^\s*All\s*Eldreda Sunbringer\s*$/);
});

test('a search goes through all categories, and says where each one is', async ({ page, server }) => {
  await goOn(page, 'text', { category: 0 });
  await expect(tiles(page)).toHaveCount(4);
  await quiet(server);
  expect(asked(server, 'Mod/Categories')).toBe(1);
  await find(page).fill('s');
  await expect(tile(page, 'Short Sleeves')).toContainText('Character Skins > Sunbringer > Eldreda Sunbringer > Work Clothes');
  await find(page).fill('SUNBRINGER');
  await expect(tiles(page).locator('b')).toHaveText(['Sunbringer', 'Dracaene Sunbringer', 'Eldreda Sunbringer', 'Lindverne Sunbringer']);
  await expect(tiles(page).locator('small')).toHaveText(['Character Skins', 'Character Skins > Sunbringer', 'Character Skins > Sunbringer', 'Character Skins > Sunbringer']);
  await find(page).fill('nothing like it');
  await expect(category(page).getByText('No category with this name.')).toBeVisible();
  await find(page).fill('sleeves');
  await pick(page, 'Short Sleeves');
  await expect(find(page)).toHaveValue('');
  await expect(tile(page, 'Short Sleeves').getByRole('button').first()).toBeFocused();
  await expect(path(page).getByRole('button')).toHaveText(['All', 'Character Skins', 'Sunbringer', 'Eldreda Sunbringer', 'Work Clothes', 'Short Sleeves']);
  expect((await kept(page)).category).toBe(150);

  // The way is still known, without looking for it.
  server.hits.length = 0;
  await page.reload({ waitUntil: 'commit' });
  await expect(path(page).getByRole('button')).toHaveText(['All', 'Character Skins', 'Sunbringer', 'Eldreda Sunbringer', 'Work Clothes', 'Short Sleeves']);
  await expect(tile(page, 'Short Sleeves')).toBeVisible();
  expect(server.hits.filter((hit) => /Categor/.test(hit.path)).map((hit) => new URLSearchParams(hit.query).get('_idCategoryRow'))).toEqual(['140']);
  expect((await post(page, server))('Category')).toEqual([['', '3'], ['_chld', '150']]);
});

test('categories that cannot be loaded say so, and can be tried again', async ({ page, server }) => {
  plant(server, [0]);
  await goOn(page, 'text', { category: 0 });
  await expect(category(page).getByRole('alert')).toContainText('The categories could not be loaded.');
  plant(server, [111]);
  await inside(category(page), 'Try again').click();
  await expect(tiles(page)).toHaveCount(4);
  await find(page).fill('sunbringer');
  await expect(tiles(page).locator('b')).toHaveText(['Sunbringer']);
  await expect(category(page).getByText('Some categories could not be loaded, so they are not in here.')).toBeVisible();
  plant(server);
  await inside(category(page), 'Try again').click();
  await expect(tiles(page)).toHaveCount(4);
  await expect(category(page).getByText('Some categories could not be loaded')).toHaveCount(0);
  await pick(page, 'Dracaene Sunbringer');
  await expect.poll(async () => (await kept(page)).category).toBe(120);
});

test('a search that is stopped and begun again has each category once', async ({ page, server }) => {
  await goOn(page, 'installing');
  await expect(needs(page)).toBeVisible();
  server.set('Mod/Categories', (query) => ({ delayMs: query.has('_idCategoryRow') ? 0 : 1500, body: query.has('_idCategoryRow') ? [] : [{ _idRow: 103, _sName: 'UI', _nItemCount: 1, _nCategoryCount: 0, _sIconUrl: '' }] }));
  await toStep(page, 'Text');
  for (const text of ['u', '', 'ui']) {
    await find(page).fill(text);
    await page.waitForTimeout(300);
  }
  await expect(tiles(page).first()).toBeVisible();
  await expect(category(page).getByText('Looking through all categories…')).toHaveCount(0);
  await expect(tiles(page)).toHaveCount(1);
});

test('among many categories the chosen one is in sight, and a search starts at its top', async ({ page, server }) => {
  const all = Array.from({ length: 60 }, (_, i) => ({ _idRow: i + 1, _sName: `Character ${i + 1}`, _nItemCount: 60 - i, _nCategoryCount: 0, _sIconUrl: '' }));
  server.set('Mod/Categories', { body: all });
  await goOn(page, 'text', { category: 40, way: [{ id: 40, name: 'Character 40', inside: 0 }] });
  const inGrid = (name: string) => tile(page, name).evaluate((e) => {
    const [box, grid] = [e.getBoundingClientRect(), e.parentElement!.getBoundingClientRect()];
    return box.top >= grid.top && box.bottom <= grid.bottom;
  });
  await expect(tiles(page)).toHaveCount(60);
  await expect.poll(() => inGrid('Character 40')).toBe(true);
  await find(page).fill('character');
  await expect(tiles(page)).toHaveCount(30);
  await expect(category(page).getByText('And 30 more. Type more of the name to find yours.')).toBeVisible();
  await expect.poll(() => inGrid('Character 1')).toBe(true);
});

test('content ratings, or none of them', async ({ page, server }) => {
  await goOn(page, 'text', { unrated: false });
  const ratings = part(page, 'Content Ratings');
  const isOn = (name: string) => expect(inside(ratings, name)).toHaveAttribute('aria-pressed', 'true');
  await expect(ratings.getByRole('button')).toHaveCount(16);
  await expect(ratings.locator('[aria-pressed=true]')).toHaveCount(0);
  await inside(ratings, 'None of these').click();
  await isOn('None of these');
  expect(await kept(page)).toMatchObject({ unrated: true, ratings: [] });
  for (const name of ['Flashing Lights & Patterns', 'Alcohol Use', 'Skimpy Attire']) await inside(ratings, name).click();
  await isOn('Alcohol Use');
  await expect(ratings.locator('[aria-pressed=true]')).toHaveCount(3);
  await inside(ratings, 'Skimpy Attire').click();
  expect((await post(page, server))('ContentRatings')).toEqual([['[]', 'au'], ['[]', 'ps']]);
  await inside(ratings, 'None of these').click();
  await expect(ratings.locator('[aria-pressed=true]')).toHaveText(['None of these']);
  expect((await post(page, server))('ContentRatings')).toEqual([]);
});

test('tags from the library and of your own, each once', async ({ page, server }) => {
  await goOn(page, 'text', { category: 103 });
  await expect(tags(page)).toBeVisible();
  await quiet(server);
  expect(asked(server, '/responders/sar')).toBe(0);
  await unfold(page, 'Tags');
  const own = tags(page).getByRole('textbox', { name: 'Your own tag' });
  await inside(tags(page), 'Blender').click();
  await expect(inside(tags(page), 'GIMP')).toBeFocused();
  expect(asked(server, '/responders/sar', 'catid=103')).toBe(1);
  await own.pressSequentially('damage numbers that are too long');
  await expect(tags(page).getByText('This has 32 letters, and a tag can have 25.')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(own).toHaveValue('damage numbers that are too long');
  await expect(chosen(page)).toHaveCount(1);
  await own.fill('Software Used: My Own Little Program');
  await page.keyboard.press('Enter');
  await inside(tags(page), 'Remove Software Used: My Own Little Program').click();
  await own.fill('  UI  ');
  await page.keyboard.press('Enter');
  await expect(own).toHaveValue('');
  await expect(own).toBeFocused();
  await own.fill('ui');
  await inside(tags(page), 'Add').click();
  await expect(tags(page).getByText('"ui" is there already.')).toBeVisible();
  await expect(own).toBeFocused();
  // Also for who forgets to press "Add".
  await own.fill('<i>odd</i>');
  await inside(tags(page), 'Dark').click();
  await own.fill('last');
  await unfold(page, 'DevNotes');
  await expect(fold(page, 'DevNotes').getByRole('button').first()).toHaveAttribute('aria-expanded', 'true');
  await inside(tags(page), 'Remove last').click();
  await expect(chosen(page)).toHaveText(['Software Used: Blender', 'UI', '<i>odd</i>', 'Style: Dark']);
  await inside(tags(page), 'Remove UI').click();
  await expect(inside(tags(page), 'Remove <i>odd</i>')).toBeFocused();
  await own.fill('software used: gimp');
  await page.keyboard.press('Enter');
  await expect(inside(tags(page), 'GIMP')).toHaveCount(0);
  await inside(tags(page), 'Remove software used: gimp').click();
  await expect(inside(tags(page), 'GIMP')).toBeVisible();
  await own.fill('not added');
  await toStep(page, 'Credits');
  await toStep(page, 'Text');
  await inside(tags(page), 'Remove not added').click();
  expect((await post(page, server))('Tags')).toEqual([['[]', 'Software Used: Blender'], ['[]', '<i>odd</i>'], ['[]', 'Style: Dark']]);
});

test('a tag that is not done yet comes back, and a click lands where it was aimed', async ({ page, server }) => {
  await goOn(page, 'text', { category: 103 });
  await unfold(page, 'Tags');
  const own = tags(page).getByRole('textbox', { name: 'Your own tag' });
  await own.fill('cut');
  await expect.poll(async () => (await kept(page)).typedTag).toBe('cut');
  expect((await post(page, server))('Tags')).toEqual([]);
  await page.reload({ waitUntil: 'commit' });
  await expect(own).toHaveValue('cut');
  await own.press('End');
  await own.pressSequentially('e');
  const at = (await inside(tags(page), 'Blender').boundingBox())!;
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await expect(own).not.toBeFocused();
  await page.mouse.up();
  await expect(chosen(page)).toHaveText(['cute', 'Software Used: Blender']);
  await expect(own).toHaveValue('');
  await expect.poll(async () => (await kept(page)).typedTag).toBe('');
});

test('another category keeps the tags, and names those that do not fit any more', async ({ page, server }) => {
  await goOn(page, 'text', { category: 0 });
  await pick(page, 'UI');
  await unfold(page, 'Tags');
  for (const name of ['Blender', 'Dark']) await inside(tags(page), name).click();
  await tags(page).getByRole('textbox', { name: 'Your own tag' }).fill('Style: Mine');
  await page.keyboard.press('Enter');
  await page.reload({ waitUntil: 'commit' });
  await expect(path(page)).toBeVisible();
  await expect(category(page).getByRole('status')).toHaveCount(0);
  await inside(path(page), 'All').click();
  await pick(page, 'Other/Misc');
  await expect(category(page).getByRole('status')).toContainText('Your tag "Style: Dark" belongs to another category.');
  expect((await kept(page)).tags).toEqual(['Software Used: Blender', 'Style: Dark', 'Style: Mine']);
  await inside(category(page), 'Look at your tags').click();
  await expect(tags(page).getByText('"Style: Dark" belongs to another category, but is still on your post.')).toBeVisible();
  await inside(tags(page), 'Take it out').click();
  await expect(chosen(page)).toHaveText(['Software Used: Blender', 'Style: Mine']);
  await expect(category(page).getByRole('status')).toHaveCount(0);
  expect((await post(page, server))('Tags')).toEqual([['[]', 'Software Used: Blender'], ['[]', 'Style: Mine']]);
});

test('without the library of tags, your own still work', async ({ page, server }) => {
  server.set('/responders/sar', { body: '<html>Busy</html>' });
  await goOn(page, 'text');
  await unfold(page, 'Tags');
  await expect(tags(page).getByText('The tags to choose from could not be loaded, but your own work too.')).toBeVisible();
  await tags(page).getByRole('textbox', { name: 'Your own tag' }).fill('cute');
  await inside(tags(page), 'Add').click();
  await expect(chosen(page)).toHaveText(['cute']);
  stock(server);
  await inside(tags(page), 'Try again').click();
  await expect(inside(tags(page), 'Blender')).toBeVisible();
  expect((await post(page, server))('Tags')).toEqual([['[]', 'cute']]);
});

test('1-Click Support is not chosen for anyone, and offers managers only when there are some', async ({ page, server }) => {
  await goOn(page, 'installing');
  const support = fold(page, '1-Click Support');
  await expect(support).toContainText('Not chosen');
  await unfold(page, '1-Click Support');
  await expect(support.getByRole('radio')).toHaveCount(2);
  await expect(support.getByRole('radio', { checked: true })).toHaveCount(0);
  expect((await post(page, server))('OCMMSupport')).toEqual([]);
  await support.getByRole('radio', { name: 'None' }).check();
  expect((await post(page, server))('OCMMSupport')).toEqual([['[mode]', 'disable_all']]);

  await goOn(page, 'installing', {}, 11);
  await unfold(page, '1-Click Support');
  await support.getByRole('radio', { name: 'Only these' }).check();
  await expect(support.getByText('Choose at least one, otherwise nobody gets an install button.')).toBeVisible();
  for (const name of ['JASM+', 'Blue Manager', "Ann's <Folder>"]) await inside(support, name).click();
  await inside(support, 'Blue Manager').click();
  await expect(support.getByText('Choose at least one')).toHaveCount(0);
  await expect(support.getByRole('button').first()).toContainText("JASM+, Ann's <Folder>");
  expect((await post(page, server))('OCMMSupport')).toEqual([['[mode]', 'enable_specific'], ['[managers][]', 'mm2'], ['[managers][]', 'mm3']]);
  await support.getByRole('radio', { name: 'All' }).check();
  await expect(inside(support, 'JASM+')).toHaveCount(0);
  expect((await post(page, server))('OCMMSupport')).toEqual([['[mode]', 'enable_all']]);
});

test('on a narrow phone nothing sticks out, and everything can be read', async ({ page, server }) => {
  offer(server, { Tool: [[16472, 'AVeryLongNameOfAToolWithoutAnySpacesInItThatGoesOnAndOn', 'Genshin Impact']] });
  await page.setViewportSize({ width: 360, height: 740 });
  const LONG = 'W'.repeat(60);
  const fits = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    expect(await view(page).evaluateHandle((e) => e.shadowRoot!.querySelector('.add-step')!).then((e) => e.evaluate(faint))).toEqual([]);
  };
  await goOn(page, 'installing', {
    needs: 'yes',
    requirements: [
      { id: 'n', kind: 'mod', name: LONG, url: `https://${LONG}.example/`, level: 'Required', state: 'Uninstalled' },
      { id: 'o', kind: 'setting', name: 'Bloom', url: '', level: 'Recommended', state: 'Enabled' },
    ],
  });
  await expect(rows(page)).toHaveCount(2);
  await add(page, 'Mod or program');
  await page.keyboard.type('avery');
  await expect(offers(page)).toBeVisible();
  await fits();
  await toStep(page, 'Text');
  await expect(tiles(page).first()).toBeVisible();
  await fits();
  for (const name of ['Character Skins', 'Sunbringer', 'Eldreda Sunbringer', 'Work Clothes', 'Short Sleeves']) await pick(page, name);
  await unfold(page, 'Tags');
  await inside(tags(page), 'Blender').click();
  await fits();
  await inside(path(page), 'All').click();
  await look(page, 'UI');
  await fits();
  await find(page).fill('s');
  await expect(tile(page, 'Short Sleeves')).toBeVisible();
  await fits();
});
