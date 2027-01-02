import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { Key } from 'selenium-webdriver';
import { FULL_FORM, FULL_SENT, LEAST, sentWith } from '../fixtures/filled.ts';
import { nameOf } from '../fixtures/forms.ts';
import { png } from '../fixtures/pictures.ts';
import { ME } from '../fixtures/posts.ts';
import { SITE, startServer } from '../fixtures/server.ts';
import { begin, choose, forget, post, press } from './files.mjs';
import { startFirefox } from './firefox.mjs';

let site;
let ff;

before(async () => {
  site = await startServer();
  ff = await startFirefox();
});
after(async () => {
  await ff?.driver.quit();
  await site?.close();
});
beforeEach(() => {
  site.reset();
  site.set('/responders/us', { body: 'false' });
});
afterEach(async () => {
  await ff.open('/apps/123');
  await forget(ff.driver);
});

const inForm = (selector) => ff.inShadow('bgbui-view', selector);
const until = (act, what, ...given) => ff.driver.wait(() => ff.driver.executeScript(act, ...given).catch(() => null), 8000, what);
/** In the middle of the screen, because the buttons at the bottom lie over the page. */
async function click(one) {
  await ff.driver.executeScript((el) => el.scrollIntoView({ block: 'center' }), one);
  await one.click();
}
/** What someone can click on with this name, inside the part or the line with this title. */
const named = (part, name) =>
  until((part, name) => {
    const view = document.querySelector('bgbui-view').shadowRoot;
    const root = [...view.querySelectorAll('.upd-part, .upd-fold')].find((one) => (one.querySelector('h3, b')?.textContent ?? '').trim().startsWith(part));
    return [...(root?.querySelectorAll('button, input') ?? [])].find((one) => (one.ariaLabel || one.closest('label')?.textContent || one.textContent).trim().startsWith(name)) ?? null;
  }, `${name} of ${part} did not appear`, part, name);
const tap = async (part, name) => click(await named(part, name));
const type = async (label, ...keys) => {
  const field = await inForm(`[aria-label="${label}"]:is(input, textarea, [contenteditable])`);
  await click(field);
  await field.sendKeys(...keys);
};
/** A group of one answer, by its name. */
const answer = async (group, name) =>
  click(await until((group, name) => {
    const root = [...document.querySelector('bgbui-view').shadowRoot.querySelectorAll('[role=radiogroup]')].find((one) => one.ariaLabel?.startsWith(group));
    return [...(root?.querySelectorAll('input') ?? [])].find((one) => (one.ariaLabel || one.closest('label').textContent).trim() === name) ?? null;
  }, `${name} of ${group} did not appear`, group, name));
const next = async (name) => {
  await (await inForm('.add-bar .main')).click();
  await until((name) => document.querySelector('bgbui-view').shadowRoot.querySelector('.add-step h2')?.textContent === name, `${name} did not open`, name);
};
const sends = () => site.count('/mods/add', 'POST');
const said = (text) => until((text) => document.querySelector('bgbui-view').shadowRoot.querySelector('.add-sent')?.textContent.includes(text), `it never said ${text}`, text);
const noteButton = async (name) => click(await until((name) => [...document.querySelector('bgbui-view').shadowRoot.querySelectorAll('.add-sent button')].find((one) => one.textContent === name) ?? null, `${name} did not appear`, name));
const isOpen = (id) => ff.driver.wait(async () => (await ff.driver.getCurrentUrl()) === `${SITE}/mods/${id}`, 15_000, 'the new post did not open');
const open = async () => {
  await ff.open('/mods/add?gameid=3&draft=aaaaaaaa#check');
  await inForm('select.add-access');
};
const ticket = (name) => site.arrived.find((one) => one.name === name).given;
/** Nothing comes after it. */
const calm = () => ff.driver.sleep(700);

test('a mod from the first page to its own page, with something in every part', async () => {
  site.set('/responders/sar', { body: JSON.stringify({ All: { 'Made with': ['Blender'] } }) });
  site.set('Mod/Categories', (query) => ({ body: Number(query.get('_idCategoryRow') ?? 0) ? [] : [{ _idRow: 103, _sName: 'UI', _nItemCount: 331, _nCategoryCount: 0, _sIconUrl: '' }] }));
  const files = async (all) => choose(await inForm('.add-drop input'), all, () => until((count) => {
    const view = document.querySelector('bgbui-view').shadowRoot;
    return view.querySelectorAll('.add-pic, .add-files > li').length === count && !view.querySelector('[role=progressbar]');
  }, 'the uploads did not end', Object.keys(all).length));
  await ff.open('/add?gameid=3');
  await (await inForm('.add-kinds a')).click();
  await files({ 'mod.zip': Buffer.from('mod') });
  await type('Description of mod.zip', 'Main');
  await type('Version', '1.0');
  await tap('Alternate', 'Alternate');
  await type('Link to the download 1', 'a.example/mod.zip');
  await type('Name, such as GitHub 1', 'Mirror');

  await next('Installing');
  await answer('Does it need anything', 'Yes, it needs something');
  await tap('Requirements', 'Mod or program');
  await type('Name', 'Loader');
  await type('Link', 'https://a.example/loader');
  await type('Installation Instructions', 'Unzip it, put it in the folder with your mods, and start the game');
  await tap('1-Click', '1-Click');
  await tap('1-Click', 'None');

  await next('Pictures');
  await files({ 'a.png': png(400, 100, () => [1, 2, 3, 255]), 'b.png': png(400, 100, () => [9, 8, 7, 255]) });
  await type('Caption of b.png', 'The "second" one');
  await tap('Video', 'Video');
  await type('Link 1', 'https://www.youtube.com/watch?v=abcdefghijk');

  await next('Text');
  await type('Mod Title', LEAST.title);
  await click(await inForm('.add-tile button'));
  await type('Subtitle', 'Run through the hill');
  const about = 'This changes the first level of the game, with other colors, more rings and a second way through the hill, 試作 & all.';
  await type('Body', about);
  await tap('Content Ratings', 'Alcohol Use');
  await tap('Tags', 'Tags');
  await type('Your own tag', 'cute', Key.ENTER);
  await tap('DevNotes', 'DevNotes');
  await type('DevNotes', 'Notes');

  await next('Credits');
  await answer('Who made it?', 'I made it');
  await type('What they made or did', 'Models');
  await answer('Is anything in it', 'No, all of it is ours or from this game');
  await answer('Is this a port?', 'No');
  await tap('AI Usage', 'No AI was used');
  await tap('Contributing', 'Contributing');
  await type('Search for a studio', 'studio');
  await click(await inForm('.add-found button'));

  await next('License');
  await click(await inForm('option[value="own"]'));
  await type('Text of your license', 'Be nice');
  await tap('Paid', 'Paid');
  await tap('Paid', 'Freemium');

  await next('Settings');
  for (const [name, choice] of [['Comments Mode', 'Buddies'], ['Issues', 'Disabled'], ['Donations', 'Enabled'], ['Donate Ripe', 'Disabled'], ['Table Of', 'Enabled']]) {
    await tap(name, name);
    await tap(name, choice);
  }
  await tap('Comment Instr', 'Comment Instr');
  await type('Comment Instructions', 'Ask');
  await tap('Jam', 'Jam');
  await click(await inForm('option[value="22"]'));

  await next('Check');
  await inForm('.add-complete');
  assert.equal(sends(), 0);
  await post(ff, site);
  await calm();
  assert.deepEqual([sends(), site.posted.length, site.posted[0].game], [1, 1, 3]);
  const json = (...fields) => fields.map(([name, value]) => ({ name, value }));
  assert.deepEqual(site.posted[0].entries.slice(0, -1), sentWith({
    Name: [['', LEAST.title]],
    Category: [['', '3'], ['_chld', '103']],
    Article: [['', `<p>${about.replace('&', '&amp;')}</p>`]],
    Description: [['', 'Run through the hill']],
    CommentInstructions: [['', '<p>Ask</p>']],
    ContentRatings: [['[]', 'au']],
    Ported: [['', 'false']],
    WhoIsTheCreator: [['', 'true']],
    SubmissionAuthors: [['[1][group_name]', 'Key Authors'], ['[1][author_userids][]', String(ME)], ['[1][author_names][]', 'Sam'], ['[1][author_offsite_urls][]', ''], ['[1][author_roles][]', 'Models']],
    ContributingStudios: [['[]', '12']],
    License: [['', '<p>Be nice</p>']],
    LicenseChecklist: [['[_bIsEnabled]', 'true'], ...FULL_SENT.filter(([name]) => name.startsWith(nameOf('LicenseChecklist'))).slice(1).map(([name, value]) => [name.slice(32), value])],
    Screenshots: [['', JSON.stringify(json(['_sCaption', ''], ['_sTicketId', ticket('a.png')[0]], ['_sCaption', 'The "second" one'], ['_sTicketId', ticket('b.png')[0]]))]],
    Files: [['', JSON.stringify([json(['_sDescription', 'Main'], ['_sVersion', ''], ['_idFileRow', ticket('mod.zip')[0]], ['_sUploadReceiptId', ticket('mod.zip')[1]])])]],
    EmbeddedMedia: [['[]', 'https://www.youtube.com/watch?v=abcdefghijk']],
    AlternateFileSources: [['[_aUrls][]', 'https://a.example/mod.zip'], ['[_aDescriptions][]', 'Mirror']],
    Tags: [['[]', 'cute']],
    InstallationInstructions: [['', '<p>Unzip it, put it in the folder with your mods, and start the game</p>']],
    Requirements: [['[_aDescriptions][]', 'Loader'], ['[_aUrls][]', 'https://a.example/loader'], ['[_aActions][]', '1'], ['[_aActionRecommendations][]', '1']],
    AiUsage: ['art', 'code', 'audio', 'concept', 'profile'].map((area) => [`[${area}]`, 'no']),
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
  const { loggedIn, headers } = site.hits.find((hit) => hit.method === 'POST' && hit.path === '/mods/add');
  assert.deepEqual([loggedIn, headers.origin, headers['content-type']], [true, SITE, 'application/x-www-form-urlencoded']);
});

test('a post that was kept goes out as it was filled in, and two clicks send it once', async () => {
  await begin(ff, FULL_FORM);
  await open();
  await ff.driver.executeScript((one) => (one.click(), one.click()), await inForm('.add-post'));
  await isOpen(900001);
  await calm();
  assert.deepEqual([sends(), site.posted.length], [1, 1]);
  // The game and the tickets differ from what was written out.
  const own = ['Category', 'Screenshots', 'Files'].map(nameOf);
  const others = (entries) => entries.filter(([name]) => !own.includes(name));
  assert.deepEqual(others(site.posted[0].entries.slice(0, -1)), others(FULL_SENT));
});

test('without an answer and without a post it says so, and sends again only after a click', async () => {
  let times = 0;
  site.set('/mods/add', (_, method) => (method === 'POST' && ++times === 1 ? { status: 500, body: 'Oops' } : undefined));
  await begin(ff, LEAST);
  await open();
  await press(ff);
  await said('GameBanana gave no answer, so it may be posted.');
  await calm();
  assert.deepEqual([sends(), site.posted.length], [1, 0]);
  await noteButton('Try again');
  await isOpen(900001);
  await calm();
  assert.deepEqual([sends(), site.posted.length], [2, 1]);
});

test('a connection that keeps breaking ends at the one post that was made', async () => {
  site.set('/mods/add', (_, method) => (method === 'POST' ? { drop: true } : undefined));
  await begin(ff, LEAST);
  await open();
  await press(ff);
  await isOpen(900001);
  await calm();
  assert.equal(site.posted.length, 1);
});

test('a browser that sends it again after the connection broke ends at the same post', async () => {
  let times = 0;
  site.set('/mods/add', (_, method) => (method === 'POST' && ++times === 1 ? { drop: true } : undefined));
  await begin(ff, LEAST);
  await open();
  await press(ff);
  await isOpen(900001);
  await calm();
  // The second one is from the browser itself, and its token was used.
  assert.deepEqual([sends(), site.posted.length], [2, 1]);
});

test('a page that is left while it sends finds the post when the draft is opened again', async () => {
  site.set('/mods/add', (_, method) => (method === 'POST' ? { delayMs: 800 } : undefined));
  await begin(ff, LEAST);
  await open();
  await press(ff);
  await ff.driver.wait(() => sends() === 1, 5000, 'nothing was sent');
  await ff.open('/games');
  await ff.driver.wait(() => site.posted.length === 1, 5000, 'it was not posted');
  await open();
  await said('there is a mod of yours with this title. Is this the one?');
  await noteButton('Yes, open it');
  await isOpen(900001);
  await calm();
  assert.deepEqual([sends(), site.posted.length], [1, 1]);
});
