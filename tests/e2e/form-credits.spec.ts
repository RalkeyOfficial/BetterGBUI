import type { Locator, Page } from '@playwright/test';
import type { PostValues } from '../../src/form/values';
import { LEAST } from '../fixtures/filled.ts';
import { modForm, nameOf } from '../fixtures/forms.ts';
import { png } from '../fixtures/pictures.ts';
import { ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, faint, quiet, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const part = (page: Page, name: string) => view(page).getByRole('region', { name, exact: true });
const inside = (root: Locator, name: string | RegExp) => root.getByRole('button', { name, exact: typeof name === 'string' });
const toStep = (page: Page, name: string) => view(page).getByRole('list', { name: 'Steps' }).getByRole('button', { name }).click();
const next = (page: Page) => view(page).getByRole('button', { name: /^Next: / });

const authors = (page: Page) => part(page, 'Authors');
const who = (page: Page, name: string) => authors(page).getByRole('radiogroup', { name: 'Who made it?' }).getByRole('radio', { name, exact: true });
const heads = (page: Page) => authors(page).locator('.add-heads > section');
const head = (page: Page, name: string) => authors(page).getByRole('region', { name, exact: true });
/** The rows of a heading. */
const crew = (page: Page, name: string) => head(page, name).locator('.add-crew > li');
const anyone = (page: Page, name: string) => authors(page).getByRole('listitem', { name, exact: true });
const grip = (row: Locator) => row.locator('.add-grip').first();
const pick = (page: Page, name: string) => authors(page).locator('.add-picks').getByRole('button', { name: new RegExp(`^${name}`) }).click();
const offers = (root: Locator) => root.getByRole('listbox').getByRole('option');
/** Every heading with its people, as they are on screen. */
const shown = (page: Page) => heads(page).evaluateAll((all) => all.map((one) => {
  const value = (root: Element, name: string) => root.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)?.value;
  return [value(one, 'Name of this heading'), ...[...one.querySelectorAll('li.add-dragged, .add-crew > li')].map((row) => value(row, 'Name') ?? 'You')];
}));
async function fill(row: Locator, name: string, role = '', link = ''): Promise<void> {
  if (name) await row.getByLabel('Name', { exact: true }).fill(name);
  await row.getByLabel('What they made or did').fill(role);
  if (link) await row.getByLabel('Link', { exact: true }).fill(link);
}
/** Adds someone below a heading, and gives their row. */
async function add(page: Page, heading: string): Promise<Locator> {
  await expect(head(page, heading)).toBeVisible();
  const row = crew(page, heading).nth(await crew(page, heading).count());
  await inside(head(page, heading), `Add someone under ${heading}`).click();
  await expect(row.getByLabel('Name', { exact: true })).toBeFocused();
  return row;
}
const LICENSE = 'License';
const license = (page: Page) => part(page, LICENSE);
const choose = (page: Page, name: string) => license(page).getByRole('combobox', { name: LICENSE }).selectOption({ label: name });
const right = (page: Page, question: string) => license(page).getByRole('radiogroup', { name: question });
const rights = (page: Page) => license(page).locator('.add-rights li input:checked').evaluateAll((all) => all.map((one) => (one as HTMLInputElement).value));
const licenseText = (page: Page) => license(page).locator('.add-license-text');
const helpers = (page: Page) => view(page).locator('.upd-fold').filter({ has: page.getByRole('button', { name: /^Contributing Studios/ }) });

const DRAFT = 'aaaaaaaa';
/** Begins with everything filled in, and these instead. */
async function goOn(page: Page, step: string, values: Partial<PostValues> = {}): Promise<void> {
  await page.goto('/apps/123');
  const post = { model: 'Mod', game: { id: 3, name: 'Celeste', icon: '' }, step: 0, values: { ...LEAST, ...values }, skipped: [], missing: [] };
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
  await open(page, step);
}
const open = (page: Page, step: string) => page.goto(`/mods/add?gameid=3&draft=${DRAFT}#${step}`, { waitUntil: 'commit' });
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

const press = (page: Page) => page.evaluate(() => {
  delete document.documentElement.dataset.testSent;
  document.dispatchEvent(new Event('bgbui:test-post'));
});
/** Posts what is on screen, and gives what GameBanana got for a part. */
async function post(page: Page, server: FakeSite): Promise<(id: string) => [string, string][]> {
  await press(page);
  await expect(page.locator('html')).toHaveAttribute('data-test-sent', /"is":"posted"/);
  const { entries } = server.posted.at(-1)!;
  return (id) => entries.flatMap(([name, value]): [string, string][] => (name.startsWith(nameOf(id)) ? [[name.slice(32), value]] : []));
}
/** A heading as GameBanana gets it. */
const group = (at: number, name: string, ...people: [id: string, name: string, url: string, role: string][]): [string, string][] => [
  [`[${at}][group_name]`, name],
  ...people.flatMap(([id, name, url, role]): [string, string][] => [[`[${at}][author_userids][]`, id], [`[${at}][author_names][]`, name], [`[${at}][author_offsite_urls][]`, url], [`[${at}][author_roles][]`, role]]),
];
const checklist = (...answers: string[]) => [['[_bIsEnabled]', 'true'], ...answers.map((one, i) => [`[_aOptions][${i + 1}]`, one])];
const MEMBERS: [number, string][] = [[501, 'Mika'], [502, 'MikaRigs &lt;3'], [503, 'Camellia'], [ME, 'Sam']];
/** Members by the start of their name, as GameBanana searches for them. */
const enroll = (server: FakeSite) => server.set('/responders/us', (query) => {
  const found = MEMBERS.filter(([, name]) => name.toLowerCase().startsWith(query.get('name')!.toLowerCase()));
  return { body: JSON.stringify(found.length ? found : false) };
});
const person = (id: string, name: string, more = {}) => ({ id, name, role: '', url: '', member: 0, me: false, ...more });
const SAM = person('p', 'Sam', { member: ME, me: true });
const heading = (id: string, name: string, ...people: ReturnType<typeof person>[]) => ({ id, name, people });
const NOBODY = { who: '' as const, others: '' as const, credits: [] };
/** Two headings with three and two people. */
const TWO = { credits: [heading('h1', 'Key Authors', SAM, person('a', 'Ann'), person('b', 'Bo')), heading('h2', 'Contributors', person('c', 'Cy'), person('d', 'Di'))] };

/** Takes something by its grip, and holds it over something else. */
async function hold(page: Page, from: Locator, over: Locator, at = 0.5): Promise<void> {
  // Both have to be on screen.
  await page.setViewportSize({ width: 1280, height: 1600 });
  const middle = async (one: Locator) => {
    const box = (await one.boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height * at] as const;
  };
  await page.mouse.move(...(await middle(grip(from))));
  await page.mouse.down();
  const to = await middle(over);
  await page.mouse.move(...to, { steps: 5 });
  await page.mouse.move(to[0] + 2, to[1]);
}

test.beforeEach(({ server }) => enroll(server));
test.afterEach(async ({ page }) => {
  await page.goto('/apps/123');
  await page.evaluate(() => new Promise<void>((done) => {
    const asked = indexedDB.deleteDatabase('bgbui');
    asked.onsuccess = asked.onerror = asked.onblocked = () => done();
  }));
});

test('the credits of a whole post come out as they were filled in', async ({ page, server }) => {
  await goOn(page, 'credits', NOBODY);
  await expect(who(page, 'I made it')).toBeVisible();
  await expect(heads(page)).toHaveCount(0);
  await who(page, 'I made it').click();
  expect(await shown(page)).toEqual([['Key Authors', 'You']]);
  await expect(head(page, 'Key Authors').getByText('Who made it')).toBeVisible();
  await fill(crew(page, 'Key Authors').first(), '', 'Developer');
  await expect(crew(page, 'Key Authors').getByRole('link', { name: 'Links to your profile' })).toHaveAttribute('href', `${SITE}/members/${ME}`);

  await authors(page).getByRole('radiogroup', { name: 'Is anything in it' }).getByRole('radio', { name: 'Yes' }).click();
  await expect(crew(page, 'Included Work').getByLabel('Name', { exact: true })).toBeFocused();
  const works = [['Ivo <b>Perl</b>', '9-Zip', 'https://9zip.example'], ['Blue Rabbit', 'Character art', 'rabbit.example/press'], ['corsair', 'Shader logo', ''], ['Someone & Co', 'Assistant, for the "hard" parts', 'https://assist.example/?a=1&b=2']] as const;
  await fill(crew(page, 'Included Work').first(), works[0][0], works[0][1], works[0][2]);
  await expect(authors(page).getByText('Is anything in it made by someone else?')).toHaveCount(0);
  for (const [name, role, link] of works.slice(1)) await fill(await add(page, 'Included Work'), name, role, link);
  await pick(page, 'Original Authors');
  await fill(crew(page, 'Original Authors').first(), 'NotMe', 'The first manager', 'https://git.example/NotMe');
  await pick(page, 'Contributors');
  await pick(page, 'Your own');
  await expect(heads(page).last().getByLabel('Name of this heading')).toBeFocused();
  await page.keyboard.type('Testers');
  await fill(heads(page).last().locator('.add-crew > li'), 'Cy');
  await inside(head(page, 'Original Authors'), 'Move Original Authors up, now 3 of 5').click();
  await expect(inside(head(page, 'Original Authors'), 'Move Original Authors up, now 2 of 5')).toBeFocused();

  // An empty row and a heading without anyone are not in the way.
  await add(page, 'Included Work');
  const sent = await post(page, server);
  expect(sent('WhoIsTheCreator')).toEqual([['', 'true']]);
  expect(sent('SubmissionAuthors')).toEqual([
    ...group(1, 'Key Authors', [String(ME), 'Sam', '', 'Developer']),
    ...group(2, 'Original Authors', ['', 'NotMe', 'https://git.example/NotMe', 'The first manager']),
    ...group(3, 'Included Work', ['', works[0][0], 'https://9zip.example', '9-Zip'], ['', 'Blue Rabbit', 'https://rabbit.example/press', 'Character art'], ['', 'corsair', '', 'Shader logo'], ['', 'Someone & Co', 'https://assist.example/?a=1&b=2', 'Assistant, for the "hard" parts']),
    ...group(4, 'Testers', ['', 'Cy', '', '']),
  ]);
  // Names are text.
  await expect(authors(page).locator('b b')).toHaveCount(0);
  await page.reload({ waitUntil: 'commit' });
  await expect(heads(page)).toHaveCount(5);
  expect((await shown(page))[2]).toEqual(['Included Work', ...works.map(([name]) => name), '']);
});

test('who made it puts the user in or out, with what they typed', async ({ page, server }) => {
  await goOn(page, 'credits', NOBODY);
  await who(page, 'I made it with others').check();
  expect(await shown(page)).toEqual([['Key Authors', 'You', '']]);
  await fill(crew(page, 'Key Authors').first(), '', 'Code');
  await fill(crew(page, 'Key Authors').nth(1), 'Ann', 'Models');
  await who(page, 'Someone else made it').check();
  await expect(who(page, 'Someone else made it')).toBeFocused();
  expect(await shown(page)).toEqual([['Key Authors', 'Ann']]);
  const sent = await post(page, server);
  expect([sent('WhoIsTheCreator'), sent('SubmissionAuthors')]).toEqual([[['', 'false']], group(1, 'Key Authors', ['', 'Ann', '', 'Models'])]);
  await page.keyboard.press('ArrowUp');
  await expect(who(page, 'I made it with others')).toBeChecked();
  await expect(crew(page, 'Key Authors').first().getByLabel('What they made or did')).toHaveValue('Code');
  expect((await post(page, server))('SubmissionAuthors')).toEqual(group(1, 'Key Authors', [String(ME), 'Sam', '', 'Code'], ['', 'Ann', '', 'Models']));

  // Without the heading they were under, they can come back.
  await inside(head(page, 'Key Authors'), 'Remove Key Authors').click();
  await inside(head(page, 'Key Authors'), 'Remove with 2 names').click();
  await expect(heads(page)).toHaveCount(0);
  await expect(authors(page).getByText('You made it, but you are not in the credits.')).toBeVisible();
  await inside(authors(page), 'Add yourself').click();
  expect(await shown(page)).toEqual([['Key Authors', 'You', '']]);

  // The arrow keys only go through the answers, so nothing takes someone away from them.
  const others = authors(page).getByRole('radiogroup', { name: 'Is anything in it' });
  await others.getByRole('radio', { name: 'No, all of it' }).check();
  await page.keyboard.press('ArrowDown');
  await expect(crew(page, 'Included Work')).toHaveCount(1);
  await expect(others.getByRole('radio', { name: 'Yes' })).toBeFocused();
});

test('without the name of the account the credits say so, and it can be tried again', async ({ page, server }) => {
  server.set(`Member/${ME}/ProfilePage`, { status: 500 });
  await goOn(page, 'credits', NOBODY);
  await who(page, 'I made it').check();
  await expect(authors(page).getByText('Your own name could not be loaded')).toBeVisible();
  await press(page);
  await expect(page.locator('html')).toHaveAttribute('data-test-sent', /Your own name was not loaded yet/);
  server.set(`Member/${ME}/ProfilePage`, { body: { _idRow: ME, _sName: 'Sam &amp; I' } });
  await inside(authors(page), 'Try again').click();
  await expect(authors(page).getByText('Your own name could not be loaded')).toHaveCount(0);
  await expect.poll(async () => (await kept(page)).credits[0]!.people[0]!.name).toBe('Sam & I');
  expect((await post(page, server))('SubmissionAuthors')).toEqual(group(1, 'Key Authors', [String(ME), 'Sam & I', '', '']));
});

test('a member is found by name, and another name is no member any more', async ({ page, server }) => {
  await goOn(page, 'credits', { ...LEAST });
  const row = await add(page, 'Key Authors');
  await page.keyboard.type('mik', { delay: 20 });
  await expect(offers(row)).toHaveText([/^Mika\s*Member of GameBanana$/, /^MikaRigs <3\s*Member of GameBanana$/]);
  expect(server.hits.filter((hit) => hit.path === '/responders/us').map((hit) => hit.query)).toEqual(['?name=mik']);
  await offers(row).nth(1).click();
  await expect(row.getByRole('link', { name: 'Links to their profile' })).toHaveAttribute('href', `${SITE}/members/502`);
  await expect(row.getByLabel('Link', { exact: true })).toHaveCount(0);
  await row.getByLabel('What they made or did').fill('Rig');
  const other = await add(page, 'Key Authors');
  await page.keyboard.type('mika');
  await expect(offers(other)).toHaveCount(2);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(other.getByRole('link', { name: 'Links to their profile' })).toBeVisible();
  expect((await post(page, server))('SubmissionAuthors')).toEqual(group(1, 'Key Authors', [String(ME), 'Sam', '', ''], ['502', 'MikaRigs <3', '', 'Rig'], ['501', 'Mika', '', '']));
  await row.getByLabel('Name', { exact: true }).fill('MikaRigs');
  await expect(row.getByLabel('Link', { exact: true })).toBeVisible();
  // Typing a name that a member has does not make it that member.
  await other.getByLabel('Name', { exact: true }).fill('Mik');
  await other.getByLabel('Name', { exact: true }).pressSequentially('a');
  await page.keyboard.press('Tab');
  expect((await post(page, server))('SubmissionAuthors').filter(([ending]) => /userids|names/.test(ending)).map(([, value]) => value)).toEqual([String(ME), 'Sam', '', 'MikaRigs', '', 'Mika']);
  server.set('/responders/us', { status: 500 });
  await other.getByLabel('Name', { exact: true }).fill('Camel');
  await expect(other.getByText('Searching does not work right now. You can type it yourself.')).toBeVisible();
});

test('headings have any name, and go away with their people only after a question', async ({ page }) => {
  await goOn(page, 'credits', { credits: [...TWO.credits, heading('h3', '', person('e', ''))] });
  const own = heads(page).nth(2);
  await own.getByLabel('Name of this heading').pressSequentially('tha');
  await expect(offers(own)).toHaveText([/^Special Thanks\s*Anyone else you want to thank$/]);
  await offers(own).click();
  await expect(head(page, 'Special Thanks').locator('.add-head-about')).toHaveText('Anyone else you want to thank');
  await expect(authors(page).locator('.add-picks b')).toHaveText(['Original Authors', 'Included Work', 'Your own']);
  await own.getByLabel('Name of this heading').fill('');
  await fill(own.locator('.add-crew > li'), 'Edi');
  await next(page).click();
  await expect(authors(page).getByText('Give every heading a name.')).toBeVisible();
  await own.getByLabel('Name of this heading').fill('Friends');
  await expect(authors(page).getByText('Give every heading a name.')).toHaveCount(0);

  await inside(head(page, 'Contributors'), 'Remove Contributors').click();
  await expect(inside(head(page, 'Contributors'), 'Remove with 2 names')).toBeFocused();
  // Someone who goes on with something else did not mean it.
  await page.keyboard.press('Tab');
  await expect(heads(page)).toHaveCount(3);
  await inside(head(page, 'Contributors'), 'Remove Contributors').click();
  await inside(head(page, 'Contributors'), 'Remove with 2 names').click();
  await expect(inside(head(page, 'Friends'), 'Remove Friends')).toBeFocused();
  await inside(anyone(page, 'Edi'), 'Remove Edi').click();
  await expect(inside(head(page, 'Friends'), 'Add someone under Friends')).toBeFocused();
  await inside(head(page, 'Friends'), 'Remove Friends').click();
  await expect(heads(page)).toHaveCount(1);
  expect(await shown(page)).toEqual([['Key Authors', 'You', 'Ann', 'Bo']]);
});

test('the mouse puts people in order, also under another heading', async ({ page, server }) => {
  await goOn(page, 'credits', { credits: [...TWO.credits, heading('h3', 'Special Thanks')] });
  const isDone = () => expect(view(page).locator('.add-dragged')).toHaveCount(0);
  await hold(page, anyone(page, 'Ann'), anyone(page, 'Bo'));
  await expect(view(page).locator('.add-dragged')).toHaveCount(1);
  await page.mouse.up();
  await isDone();
  expect(await shown(page)).toEqual([['Key Authors', 'You', 'Bo', 'Ann'], ['Contributors', 'Cy', 'Di'], ['Special Thanks']]);
  await hold(page, anyone(page, 'Bo'), anyone(page, 'Di'));
  await expect(anyone(page, 'Bo')).toHaveClass(/add-dragged/);
  await page.mouse.up();
  await page.mouse.move(5, 300);
  await isDone();
  expect(await shown(page)).toEqual([['Key Authors', 'You', 'Ann'], ['Contributors', 'Cy', 'Bo', 'Di'], ['Special Thanks']]);
  await hold(page, anyone(page, 'Cy'), head(page, 'Special Thanks'));
  await page.mouse.up();
  await page.mouse.move(5, 300);
  await isDone();
  const after = [['Key Authors', 'You', 'Ann'], ['Contributors', 'Bo', 'Di'], ['Special Thanks', 'Cy']];
  expect(await shown(page)).toEqual(after);
  // Another one can be dragged after that, and Esc puts it back where it was.
  await hold(page, anyone(page, 'Ann'), anyone(page, 'Di'));
  await expect.poll(() => shown(page)).toEqual([['Key Authors', 'You'], ['Contributors', 'Bo', 'Ann', 'Di'], ['Special Thanks', 'Cy']]);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await page.mouse.move(5, 300);
  await expect.poll(() => shown(page)).toEqual(after);
  await isDone();
  expect((await post(page, server))('SubmissionAuthors').filter(([ending]) => /group|names/.test(ending)).map(([, value]) => value)).toEqual(['Key Authors', 'Sam', 'Ann', 'Contributors', 'Bo', 'Di', 'Special Thanks', 'Cy']);
});

test('the mouse puts headings in order, and letters in a field can still be chosen', async ({ page }) => {
  await goOn(page, 'credits', TWO);
  await hold(page, head(page, 'Contributors'), head(page, 'Key Authors'), 0.3);
  await page.mouse.up();
  expect(await shown(page)).toEqual([['Contributors', 'Cy', 'Di'], ['Key Authors', 'You', 'Ann', 'Bo']]);
  await expect(view(page).locator('.add-dragged')).toHaveCount(0);
  // The same way through a field chooses letters.
  const field = anyone(page, 'Ann').getByLabel('Name', { exact: true });
  const box = (await field.boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 4, box.y + 20, { steps: 4 });
  await page.mouse.up();
  expect(await field.evaluate((one: HTMLInputElement) => one.value.slice(one.selectionStart!, one.selectionEnd!))).toBe('Ann');
  expect((await shown(page))[1]).toEqual(['Key Authors', 'You', 'Ann', 'Bo']);
});

test('buttons and the arrow keys do the same as the mouse', async ({ page }) => {
  await goOn(page, 'credits', TWO);
  await expect(inside(anyone(page, 'yourself'), /^Move yourself up/)).toBeDisabled();
  await inside(anyone(page, 'Bo'), 'Move Bo down, now 3 of 3 under Key Authors').click();
  await expect(inside(anyone(page, 'Bo'), 'Move Bo down, now 1 of 3 under Contributors')).toBeFocused();
  for (const at of [2, 3]) {
    await page.keyboard.press('Enter');
    await expect(anyone(page, 'Bo').getByRole('button', { name: `now ${at} of 3 under Contributors` }).nth(1)).toBeVisible();
  }
  // Nothing comes after it.
  await expect(inside(anyone(page, 'Bo'), 'Move Bo up, now 3 of 3 under Contributors')).toBeFocused();
  expect(await shown(page)).toEqual([['Key Authors', 'You', 'Ann'], ['Contributors', 'Cy', 'Di', 'Bo']]);
  await grip(anyone(page, 'Cy')).focus();
  await page.keyboard.press('ArrowUp');
  await expect(inside(anyone(page, 'Cy'), 'Move Cy with the arrow keys, now 3 of 3 under Key Authors')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  expect(await shown(page)).toEqual([['Key Authors', 'Cy', 'You', 'Ann'], ['Contributors', 'Di', 'Bo']]);
  await grip(head(page, 'Contributors')).focus();
  await page.keyboard.press('ArrowUp');
  await expect(grip(head(page, 'Contributors'))).toBeFocused();
  expect(await shown(page)).toEqual([['Contributors', 'Di', 'Bo'], ['Key Authors', 'Cy', 'You', 'Ann']]);
});

test('a pasted list shows how it is understood before it goes in, and is never lost', async ({ page, server }) => {
  await goOn(page, 'credits', { credits: [heading('h1', 'Key Authors', SAM), heading('h2', 'Included Work', person('e', ''))] });
  const works = head(page, 'Included Work');
  const LIST = 'Ivo Perl, 9-Zip, https://9zip.example\nBlue Rabbit - Character art\n• corsair (www.corsair.example)\n\n<i>Someone</i>, Assistant; also for tests';
  await inside(works, 'Paste a list under Included Work').click();
  const list = works.getByRole('textbox', { name: 'One per line: name, what they made or did, link' });
  await expect(list).toBeFocused();
  await list.fill(LIST);
  await expect(works.locator('.add-seen li')).toHaveText([/^Ivo Perl\s*9-Zip\s*https:\/\/9zip\.example$/, /^Blue Rabbit\s*Character art$/, /^corsair\s*https:\/\/www\.corsair\.example$/, /^<i>Someone<\/i>\s*Assistant; also for tests$/]);
  await expect(crew(page, 'Included Work')).toHaveCount(1);
  // It is there after another step and after a reload, and nothing is posted without it.
  await toStep(page, 'License');
  await toStep(page, 'Credits');
  await expect(list).toHaveValue(LIST);
  await page.reload({ waitUntil: 'commit' });
  await expect(list).toHaveValue(LIST);
  await next(page).click();
  await expect(authors(page).getByText('Add the list you pasted, or close it.')).toBeVisible();
  await press(page);
  await expect(page.locator('html')).toHaveAttribute('data-test-sent', /Add the list you pasted/);
  expect(server.posted).toHaveLength(0);
  await inside(works, 'Close').click();
  await expect(inside(works, 'Throw this list away?')).toBeVisible();
  await list.focus();
  await expect(list).toHaveValue(LIST);

  await inside(works, 'Add them').click();
  await expect(list).toHaveCount(0);
  await expect(crew(page, 'Included Work').first().getByLabel('Name', { exact: true })).toBeFocused();
  expect((await post(page, server))('SubmissionAuthors')).toEqual([
    ...group(1, 'Key Authors', [String(ME), 'Sam', '', '']),
    ...group(2, 'Included Work', ['', 'Ivo Perl', 'https://9zip.example', '9-Zip'], ['', 'Blue Rabbit', '', 'Character art'], ['', 'corsair', 'https://www.corsair.example', ''], ['', '<i>Someone</i>', '', 'Assistant; also for tests']),
  ]);
  // Closing an empty one asks nothing.
  await inside(works, 'Paste a list under Included Work').click();
  await inside(works, 'Close').click();
  await expect(inside(works, 'Add someone under Included Work')).toBeFocused();
});

test('a list that is pasted in the field for a name does not become one name', async ({ page }) => {
  await goOn(page, 'credits');
  const row = await add(page, 'Key Authors');
  const paste = (text: string) => row.getByLabel('Name', { exact: true }).evaluate((field, text) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', text);
    return field.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, composed: true, cancelable: true }));
  }, text);
  // One line goes in as always.
  expect(await paste('Ann\n')).toBe(true);
  await expect(head(page, 'Key Authors').locator('.add-seen')).toHaveCount(0);
  expect(await paste('Ann, Models\nBo, Sound\n')).toBe(false);
  await expect(head(page, 'Key Authors').locator('.add-seen li')).toHaveText([/^Ann\s*Models$/, /^Bo\s*Sound$/]);
  const list = head(page, 'Key Authors').getByRole('textbox', { name: 'One per line: name, what they made or did, link' });
  await expect(list).toBeFocused();
  // Also when the list is there already.
  expect(await paste('Cy\nDi')).toBe(false);
  await expect(list).toBeFocused();
  await expect(list).toHaveValue('Ann, Models\nBo, Sound\nCy\nDi');
});

test('the user is nobody else under a heading for work of others, and the name that was kept stays', async ({ page, server }) => {
  server.set(`Member/${ME}/ProfilePage`, { status: 500 });
  await goOn(page, 'credits', { others: '', credits: [heading('h1', 'Key Authors', person('a', 'Ann')), heading('h2', 'Included Work', SAM)] });
  const asked = authors(page).getByRole('radiogroup', { name: 'Is anything in it' });
  await asked.getByRole('radio', { name: 'Yes' }).click();
  await expect(crew(page, 'Included Work')).toHaveCount(2);
  await expect(crew(page, 'Included Work').nth(1).getByLabel('Name', { exact: true })).toBeFocused();
  await page.keyboard.type('Bo');
  await expect(asked).toHaveCount(0);
  await who(page, 'I made it with others').check();
  expect((await post(page, server))('SubmissionAuthors').filter(([ending]) => /names/.test(ending)).map(([, value]) => value)).toEqual(['Sam', 'Ann', 'Bo']);
});

test('whether it is a port, and where AI was used', async ({ page, server }) => {
  await goOn(page, 'credits', { port: '', ai: {} });
  const port = part(page, 'Is this a port?');
  await expect(port.getByRole('link', { name: 'Games you may port from' })).toHaveAttribute('href', `${SITE}/wikis/755`);
  await expect(port.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(port.getByRole('radiogroup')).toHaveAttribute('aria-required', 'true');
  await port.getByRole('radio', { name: 'Yes' }).click();
  const ai = part(page, 'AI Usage');
  const level = (area: string, name: string) => ai.getByRole('radiogroup', { name: area }).getByRole('radio', { name, exact: true });
  await expect(ai.getByText('Required').first()).toBeAttached();
  await level('Audio', 'N/A').check();
  await inside(ai, 'No AI was used').click();
  await expect(ai.getByRole('radio', { checked: true })).toHaveCount(5);
  // What is not in the mod stays that way.
  await expect(level('Audio', 'N/A')).toBeChecked();
  await level('Code/Logic', 'Moderate').check();
  const sent = await post(page, server);
  expect(sent('Ported')).toEqual([['', 'true']]);
  expect(sent('AiUsage')).toEqual([['[art]', 'no'], ['[code]', 'mo'], ['[audio]', 'na'], ['[concept]', 'no'], ['[profile]', 'no']]);
  await port.getByRole('radio', { name: 'No' }).check();
  expect((await post(page, server))('Ported')).toEqual([['', 'false']]);
});

test('studios that helped are found among thousands, without putting all of them on the page', async ({ page, server }) => {
  const studios = Array.from({ length: 2976 }, (_, i) => `<option value="${i + 100}">Studio ${i + 1}</option>`).join('');
  const form = modForm(3).replace('<option value="13" >', `${studios}$&`);
  expect(form.length).toBeGreaterThan(modForm(3).length + 50_000);
  server.set('/mods/add', { body: form });
  await goOn(page, 'credits', { helpers: ['12', '9'] });
  await inside(helpers(page), /^Contributing Studios/).click();
  const chosen = helpers(page).getByRole('group', { name: 'Chosen studios' }).getByRole('button');
  await expect(chosen).toHaveText(['Studio <3', 'Studio 9, which is no longer there']);
  await expect(helpers(page).getByText('One of these is no longer there.')).toBeVisible();
  await inside(helpers(page), 'Remove Studio 9, which is no longer there').click();
  await expect(chosen).toBeFocused();
  const find = helpers(page).getByRole('searchbox', { name: 'Search for a studio' });
  const found = helpers(page).getByRole('group', { name: 'Studios found' }).getByRole('button');
  await find.fill('studio');
  await expect(found).toHaveCount(12);
  await expect(helpers(page).getByText('And 2964 more. Type more of the name to find yours.')).toBeVisible();
  await find.fill('MAKE');
  await expect(found).toHaveText(['"Pixel" Makers']);
  await expect(helpers(page).getByRole('status')).toHaveText('One studio found.');
  await find.fill('studio 297');
  await expect(helpers(page).getByRole('status')).toHaveText('8 studios found.');
  await find.fill('MAKE');
  await expect(found).toHaveCount(1);
  await found.click();
  await expect(find).toBeFocused();
  await expect(find).toHaveValue('');
  await expect(found).toHaveCount(0);
  await expect(chosen).toHaveText(['Studio <3', '"Pixel" Makers']);
  await find.fill('pixel');
  await expect(helpers(page).getByText('No studio with this name.')).toBeVisible();
  await expect(helpers(page).getByRole('button').first()).toContainText('Studio <3, "Pixel" Makers');
  // Only a form that the server made itself can be sent.
  server.set('/mods/add', () => undefined);
  await page.reload({ waitUntil: 'commit' });
  await expect(inside(helpers(page), /^Contributing Studios/)).toContainText('Studio <3, "Pixel" Makers');
  expect((await post(page, server))('ContributingStudios')).toEqual([['[]', '11'], ['[]', '12']]);
});

test('studios wait for the form of GameBanana, and those that were chosen stay', async ({ page, server }) => {
  server.set('/mods/add', { status: 500 });
  await goOn(page, 'credits', { helpers: ['12'] });
  await inside(helpers(page), /^Contributing Studios/).click();
  await helpers(page).getByRole('searchbox').fill('team');
  await expect(helpers(page).getByText("The studios come with GameBanana's form, which is not there now.")).toBeVisible();
  await expect(inside(helpers(page), 'Remove Studio 12')).toBeVisible();
  server.set('/mods/add', { body: modForm(3) });
  await inside(view(page).locator('.upd-note'), 'Try again').click();
  await expect(inside(helpers(page), 'Remove Studio <3')).toBeVisible();
  await expect(inside(helpers(page), 'Team Blue')).toBeVisible();
});

test('GPL 3.0 comes with its text and its answers, of which one can differ', async ({ page, server }) => {
  await goOn(page, 'license', { credits: [heading('h1', 'Key Authors', SAM), heading('h2', 'Included Work', person('a', 'Ann <3'), person('b', 'Bo'), person('c', 'Cy'))] });
  const loads: string[] = [];
  page.on('request', (request) => request.url().includes('/licenses/') && loads.push(new URL(request.url()).pathname));
  await expect(license(page).getByText('Without your own choice it gets CC BY-NC-ND 4.0')).toBeVisible();
  await expect(license(page).getByText('Ann <3 and Bo and 1 more in your credits have their own rules, and those can decide which license you may choose.')).toBeVisible();
  const before = await post(page, server);
  expect([before('License'), before('LicenseChecklist')[0]]).toEqual([[['', '']], ['[_aOptions][1]', 'ask']]);
  expect(loads).toEqual([]);

  await choose(page, 'GPL 3.0');
  await expect(license(page).getByText('Without your own choice')).toHaveCount(0);
  await expect(license(page).getByText('Others may change and share it, as long as their version is GPL 3.0 too and comes with its source code.')).toBeVisible();
  await expect.poll(() => loads).toEqual(['/licenses/gpl3.txt']);
  await expect(license(page).getByLabel('Name in the license')).toHaveCount(0);
  // It is closed until someone wants to read it.
  await expect(license(page).getByText('END OF TERMS AND CONDITIONS')).toHaveCount(0);
  await licenseText(page).getByText('The text that goes on your post (complete)').click();
  await expect(licenseText(page).getByText('GNU GENERAL PUBLIC LICENSE').first()).toBeVisible();
  await expect(licenseText(page).getByText('END OF TERMS AND CONDITIONS')).toBeAttached();
  expect(await rights(page)).toEqual(['yes', 'only_if_same', 'only_if_same', 'only_if_same', 'only_if_same', 'yes', 'yes']);
  await expect(right(page, 'Share it on other sites').getByRole('radio')).toHaveCount(3);

  await right(page, 'Use it to make money').getByRole('radio', { name: 'No' }).check();
  await expect(license(page).getByText('GPL 3.0 says: Yes')).toBeVisible();
  await expect(license(page).getByText('One answer differs from GPL 3.0. People will not know which one counts.')).toBeVisible();
  const sent = await post(page, server);
  const [[, text]] = sent('License') as [[string, string]];
  expect(text).toMatch(/^<p>GNU GENERAL PUBLIC LICENSE<br>/);
  expect(text.length).toBeGreaterThan(34_000);
  expect(text).toContain('END OF TERMS AND CONDITIONS');
  expect(sent('LicenseChecklist')).toEqual(checklist('yes', 'only_if_same', 'only_if_same', 'only_if_same', 'only_if_same', 'no', 'yes'));
  await right(page, 'Share it on other sites').getByRole('radio', { name: 'Ask me' }).check();
  await expect(license(page).getByText('2 answers differ from GPL 3.0.')).toBeVisible();
  await inside(license(page), 'Put back what the license says').click();
  await expect(license(page).getByText(/answers? differs?/)).toHaveCount(0);
  await expect(license(page).getByRole('heading', { name: 'License Checklist' })).toBeFocused();

  // Another license sets them anew, and without one GameBanana fills in its own.
  await right(page, 'Use it to make money').getByRole('radio', { name: 'No' }).check();
  await choose(page, 'Ask me first');
  expect(await rights(page)).toEqual(['ask', 'ask', 'ask', 'ask', 'ask', 'no', 'ask']);
  await choose(page, 'Choose a license');
  await expect(license(page).getByText('Without your own choice it gets CC BY-NC-ND 4.0')).toBeVisible();
  await expect(license(page).getByRole('radio')).toHaveCount(0);
  const after = await post(page, server);
  expect([after('License'), after('LicenseChecklist')]).toEqual([before('License'), before('LicenseChecklist')]);
});

test('the name in a license is that of the account, until it is changed', async ({ page, server }) => {
  await goOn(page, 'license');
  await choose(page, 'MIT');
  const name = license(page).getByLabel('Name in the license');
  await expect(name).toHaveValue('Sam');
  await licenseText(page).locator('summary').click();
  const year = new Date().getFullYear();
  await expect(licenseText(page).getByText(`Copyright (c) ${year} Sam`, { exact: true })).toBeVisible();
  await name.fill('Sam & <b>Bo</b>');
  await expect(licenseText(page).getByText(`Copyright (c) ${year} Sam & <b>Bo</b>`, { exact: true })).toBeVisible();
  expect((await post(page, server))('License')[0]![1]).toContain(`<p>Copyright (c) ${year} Sam &amp; &lt;b&gt;Bo&lt;/b&gt;</p>`);
  // It stays for another license.
  await choose(page, 'CC BY 4.0');
  await expect(name).toHaveValue('Sam & <b>Bo</b>');
  await expect(licenseText(page).locator('summary')).toHaveText('The text that goes on your post');
  await name.fill(' ');
  await name.blur();
  await expect(name).toHaveValue('Sam');
});

test('a text of your own, with answers of your own', async ({ page, server }) => {
  await goOn(page, 'license');
  await choose(page, 'GPL 3.0');
  await choose(page, 'Another license, or my own text');
  expect(await rights(page)).toEqual([]);
  await expect(license(page).getByText('Where you choose nothing, your post says "Ask", and "No" to making money with it.')).toBeVisible();
  await next(page).click();
  await view(page).getByRole('button', { name: 'Fill it in' }).click();
  await expect(license(page).getByText('Write or paste the text of your license.')).toBeVisible();
  await license(page).getByRole('textbox', { name: 'Text of your license' }).fill('Be <nice> to it');
  await expect(license(page).getByText('Write or paste the text of your license.')).toHaveCount(0);
  await right(page, 'Change it and share that on GameBanana').getByRole('radio', { name: 'If they allow the same' }).check();
  const sent = await post(page, server);
  expect(sent('License')).toEqual([['', '<p>Be &lt;nice&gt; to it</p>']]);
  expect(sent('LicenseChecklist')).toEqual(checklist('ask', 'only_if_same', 'ask', 'ask', 'ask', 'no', 'ask'));
  // It is still there after looking at another one.
  await choose(page, 'MIT');
  await choose(page, 'Another license, or my own text');
  await expect(license(page).getByRole('textbox', { name: 'Text of your license' })).toHaveText('Be <nice> to it');
  expect(await rights(page)).toEqual(['only_if_same']);
  // Also after another step and a reload, and a license from the list still has its own.
  await choose(page, 'Choose a license');
  await choose(page, 'GPL 3.0');
  expect(await rights(page)).toEqual(['yes', 'only_if_same', 'only_if_same', 'only_if_same', 'only_if_same', 'yes', 'yes']);
  await expect.poll(async () => (await kept(page)).license.id).toBe('gpl3');
  await page.reload({ waitUntil: 'commit' });
  await choose(page, 'Another license, or my own text');
  expect(await rights(page)).toEqual(['only_if_same']);
});

test('a license whose text does not load says so, can be tried again, and is never posted without it', async ({ page, server }) => {
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Network.setBlockedURLs', { urls: ['*/licenses/*'] });
  await goOn(page, 'license');
  await choose(page, 'GPL 3.0');
  await expect(license(page).getByText('The text of GPL 3.0 could not be loaded. Without it you cannot post with this license.')).toBeVisible();
  await press(page);
  await expect(page.locator('html')).toHaveAttribute('data-test-sent', /"is":"stopped".*The text of the license could not be loaded/);
  expect(server.posted).toHaveLength(0);
  await session.send('Network.setBlockedURLs', { urls: [] });
  await inside(license(page), 'Try again').click();
  await expect(license(page).getByText('could not be loaded')).toHaveCount(0);
  expect((await post(page, server))('License')[0]![1]).toContain('GNU GENERAL PUBLIC LICENSE');
});

test('on a narrow phone nothing sticks out, and everything can be read', async ({ page, server }) => {
  const LONG = 'W'.repeat(60);
  await page.setViewportSize({ width: 360, height: 740 });
  const fits = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    expect(await view(page).evaluateHandle((e) => e.shadowRoot!.querySelector('.add-step')!).then((e) => e.evaluate(faint))).toEqual([]);
  };
  await goOn(page, 'credits', { who: 'us', helpers: ['11', '12'], credits: [heading('h1', 'Key Authors', SAM, person('a', LONG, { role: LONG, url: `https://${LONG}.example/` }), person('m', 'Mika', { member: 501 })), heading('h2', LONG, person('b', 'Bo'))] });
  await expect(heads(page)).toHaveCount(2);
  await inside(head(page, LONG), `Paste a list under ${LONG}`).click();
  await head(page, LONG).getByRole('textbox', { name: /^One per line/ }).fill(`${LONG}, ${LONG}, https://${LONG}.example`);
  await inside(helpers(page), /^Contributing Studios/).click();
  await helpers(page).getByRole('searchbox').fill('e');
  await expect(inside(helpers(page), 'Team Blue')).toBeVisible();
  await fits();
  await inside(head(page, 'Key Authors'), 'Remove Key Authors').click();
  await anyone(page, 'Bo').getByLabel('Name', { exact: true }).fill('mik');
  await expect(offers(anyone(page, 'mik'))).toHaveCount(2);
  await fits();
  await toStep(page, 'License');
  await choose(page, 'CC BY-SA 4.0');
  await licenseText(page).locator('summary').click();
  await right(page, 'Use it to make money').getByRole('radio', { name: 'No' }).check();
  await fits();
  await choose(page, 'Another license, or my own text');
  await fits();
  await quiet(server);
});
