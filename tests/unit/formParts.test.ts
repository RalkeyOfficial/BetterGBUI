import { expect, test, vi } from 'vitest';
import { type FormCopy, readCopy } from '../../src/form/copy';
import { emptyValues, type Heading, type Need, type Person, type PostFile, type PostValues } from '../../src/form/values';
import { NoPlace, write } from '../../src/form/write';
import { isThere, missing, needOf, type PartKey, PARTS, STARTS, STEPS, stopped, wanted as wantedBy, withoutGone } from '../../src/ui/form/parts';
import { FULL_FORM } from '../fixtures/filled.ts';
import { nameOf, PARTS as FORM_PARTS } from '../fixtures/forms.ts';
import { formPage } from './forms';

const copyOf = (change?: (html: string) => string): FormCopy => readCopy(formPage(change));
const copy = copyOf();
/** The form with another class on a part. */
const withKind = (id: string, kind: string) => copyOf((html) => html.replace(new RegExp(`(<fieldset id="${id}" class=")[^"]*`), `$1${kind}`));
const without = (...ids: string[]): FormCopy => ({ ...copy, parts: copy.parts.filter((one) => !ids.includes(one.id)) });
const withOption = (id: string, value: string, label: string) => copyOf((html) => html.replace(new RegExp(`(<select name="${nameOf(id)}"[^]*?)</select>`), `$1<option value="${value}">${label}</option></select>`));

const filled = (values: Partial<PostValues>): PostValues => ({ ...emptyValues(), ...values });
const person = (name: string, more: Partial<Person> = {}): Person => ({ id: name, name, role: '', url: '', member: 0, me: false, ...more });
const heading = (name: string, ...people: Person[]): Heading => ({ id: name, name, people });
const need = (name: string, more: Partial<Need> = {}): Need => ({ id: name, kind: 'mod', name, url: '', level: 'Required', state: 'Installed', ...more });
const file = (name: string, about = ''): PostFile => ({ id: name, name, size: 5, about, version: '' });
const license = (id: string, own = ''): Partial<PostValues> => ({ license: { ...emptyValues().license, id, own } });
const picture = (id: string) => ({ id, name: `${id}.png`, caption: '' });

const ME = person('Mika', { member: 501, me: true });
const AI = { art: 'no', code: 'no', audio: 'na', concept: 'no', profile: 'no' } as const;
const wanted = (values: PostValues, skipped: string[], from: FormCopy | null) => wantedBy(values, skipped, from, ME.member);
const LONG = `<p>${'It makes the numbers smaller. '.repeat(5)}</p>`;
/** A post on which nothing is left to say. */
const COMPLETE = filled({
  title: 'Compact Damage Numbers', category: 30395, subtitle: 'Smaller numbers', version: '1.2', body: LONG, install: '<p>Unzip it.</p>',
  unrated: true, port: 'no', who: 'me', others: 'no', credits: [heading('Key Authors', ME)], ...license('gpl3'),
  pictures: [picture('a'), picture('b')], files: [file('a.zip')], needs: 'no', ai: AI,
});
const but = (values: Partial<PostValues>): PostValues => ({ ...COMPLETE, ...values });
const NEEDED: PartKey[] = ['files', 'pics', 'title', 'category', 'body', 'authors', 'port', 'ai'];
const WANTED: PartKey[] = ['version', 'reqs', 'install', 'subtitle', 'ratings', 'license'];
const partsOf = (list: { part: PartKey }[]) => list.map((one) => one.part);

test('every part stands in exactly one step', () => {
  expect(STEPS.flatMap((one) => one.parts).sort()).toEqual(Object.keys(PARTS).sort());
  expect(STEPS.at(-1)!.parts).toEqual([]);
});

test('every part of the form of a mod has its place here, apart from who can see it', () => {
  expect([...Object.values(PARTS).flatMap((one) => one.ids), 'Status'].sort()).toEqual([...FORM_PARTS].sort());
  for (const [key, { title, about }] of Object.entries(PARTS)) expect([title, about], key).not.toContain('');
});

test('what is required here is what the form requires', () => {
  const required = copy.parts.filter((one) => one.required).map((one) => one.id);
  expect(Object.values(PARTS).filter((one) => one.need).flatMap((one) => one.ids).sort()).toEqual(required.sort());
});

test('without anything filled in, all that is required is missing and the rest is advice', () => {
  for (const from of [null, copy]) {
    expect(missing(emptyValues(), from)).toEqual(NEEDED);
    expect(partsOf(wanted(emptyValues(), [], from))).toEqual(WANTED);
  }
});

test('nothing is missing or wanted on a complete post', () => {
  for (const from of [null, copy]) {
    expect(missing(COMPLETE, from)).toEqual([]);
    expect(wanted(COMPLETE, [], from)).toEqual([]);
  }
});

test.each<[string, Partial<PostValues>, PartKey]>([
  ['a title of spaces', { title: '  ' }, 'title'],
  ['no category', { category: 0 }, 'category'],
  ['an empty paragraph', { body: '<p> &nbsp;<br></p>' }, 'body'],
  ['only the headings we offer', { body: STARTS.body.map(([, html]) => html).join('') }, 'body'],
  ['one picture', { pictures: [picture('a')] }, 'pics'],
  ['no file', { files: [] }, 'files'],
  ['no answer about a port', { port: '' }, 'port'],
  ['one area of AI left', { ai: { ...AI, code: undefined } }, 'ai'],
  ['nobody in the credits', { credits: [heading('Key Authors', person(' '))] }, 'authors'],
  ['not said who made it', { who: '' }, 'authors'],
])('%s is missing', (_, values, part) => {
  for (const from of [null, copy]) expect(missing(but(values), from)).toEqual([part]);
  expect(partsOf(wanted(but(values), [], copy))).not.toContain(part);
});

test.each([
  ['a picture', '<p><img src="https://a.example/1.png"></p>'],
  ['a video below a heading of ours', '<h2>What it does</h2><video src="https://a.example/1.mp4"></video>'],
  ['a heading of their own', '<h2>Read me</h2>'],
])('a body with only %s is there, but short', (_, body) => {
  expect(missing(but({ body }), copy)).toEqual([]);
  expect(partsOf(wanted(but({ body }), [], copy))).toEqual(['body']);
});

const HALF: [string, Partial<PostValues>, PartKey, string][] = [
  ['a requirement with an address but no name', { needs: 'yes', requirements: [need('XXMI', { url: 'https://a.example' }), need(' ', { url: 'https://b.example' })] }, 'reqs', 'Give every requirement a name.'],
  ['one without an answer to whether it needs anything', { needs: '', requirements: [need('', { url: 'https://b.example' })] }, 'reqs', 'Give every requirement a name.'],
  ['a heading with people but no name', { credits: [heading('Key Authors', ME), heading(' ', person('Bo', { role: 'Sound' }))] }, 'authors', 'Give every heading a name.'],
  ['a pasted list that was not added', { credits: [{ ...heading('Key Authors', ME), pasted: 'Bo, Sound' }] }, 'authors', 'Add the list you pasted, or close it.'],
  ['a license without the name that stands in it', license('by'), 'license', 'Fill in the name in the license.'],
  ['someone with a role but no name', { credits: [heading('Key Authors', ME, person('', { role: 'Sound' }))] }, 'authors', 'Give everyone in the credits a name.'],
  ['a license without its text', license('own', '<p><br></p>'), 'license', 'Write or paste the text of your license.'],
];
test.each(HALF)('%s is missing, also after it was left out', (_, values, part, why) => {
  const all = but(values);
  expect(PARTS[part].stops!(all)).toBe(why);
  expect(missing(all, null)).toEqual([part]);
  expect(missing(all, copy)).toEqual([part]);
  expect(partsOf(wanted(all, [], copy))).not.toContain(part);
  let refused: unknown;
  try { write(copy, { ...all, pictures: [], files: [] }, { license: '<p>GPL</p>' }, { pictures: new Map(), files: new Map() }); } catch (error) { refused = error; }
  expect(refused).toBeInstanceOf(NoPlace);
  expect(Object.keys((refused as NoPlace).parts).every((id) => PARTS[part].ids.includes(id))).toBe(true);
});

test.each<[string, Partial<PostValues>]>([
  ['empty rows', { needs: 'yes', requirements: [need('XXMI', { url: 'https://a.example' }), need('')], credits: [heading('Key Authors', ME, person('')), heading('', person(''))] }],
  ['half a requirement after "No, only the game"', { needs: 'no', requirements: [need('', { url: 'https://b.example' })] }],
  ['a license that is only a picture', license('own', '<img src="https://a.example/1.png">')],
])('%s stop nothing', (_, values) => {
  expect(missing(but(values), copy)).toEqual([]);
  expect(Object.values(PARTS).map((one) => one.stops?.(but(values)) ?? '').join('')).toBe('');
});

test.each<[string, Partial<PostValues>, PartKey, string]>([
  ['a version in the title', { title: 'Ellen v1.2' }, 'title', 'Leave the version out of the title. It has its own place, and there it changes with every update.'],
  ['capitals', { title: 'ELLEN SKIN' }, 'title', 'A title in capitals is hard to read in a list.'],
  ['capitals with something after them', { title: 'FF7 REMAKE 素材' }, 'title', 'A title in capitals is hard to read in a list.'],
  ['"Update" in the title', { title: 'Ellen [Updated]' }, 'title', 'Leave words such as "Update" out. GameBanana already shows when it was updated.'],
  ['a short body', { body: `<h2>What it does</h2><p>${'a'.repeat(99)}</p>` }, 'body', 'This is short. Say what it does, what is in it, and what people should know first.'],
  ['no subtitle', { subtitle: ' ' }, 'subtitle', 'One line that says what it is, for people who only see the top of your post.'],
  ['no ratings', { unrated: false }, 'ratings', 'Say whether any of these are in it. A post with the wrong rating can be reported or withheld.'],
  ['not said whether others made something', { others: '' }, 'authors', 'Say whether anything in it is made by someone else.'],
  ['the user is the only one under work of others', { others: 'yes', credits: [heading('Included Work', ME)] }, 'authors', 'Add what others made, with their name.'],
  ['others made something, but nobody is named', { others: 'yes', credits: [heading('Key Authors', ME), heading('Included Work', person(''))] }, 'authors', 'Add what others made, with their name.'],
  ['someone without what they made', { credits: [heading('Key Authors', ME, person('Ann'))] }, 'authors', 'Say what Ann made.'],
  ['more of them', { others: 'yes', credits: [heading('Key Authors', ME, person('Ann ')), heading('Included Work', person('Bo'), person('Cy'), person('Di'))] }, 'authors', 'Say what Ann and Bo and 2 more made.'],
  ['no license', license(''), 'license', 'Without your own choice it gets CC BY-NC-ND 4.0: others may share it with your name on it, but not change it or sell it.'],
  ['a file without a description', { files: [file('a.zip', 'All sizes'), file('b.zip', ' ')] }, 'files', 'Say what is in b.zip, so people know which one to take.'],
  ['no file with a description', { files: [file('a.zip', ''), file('b.zip', ' ')] }, 'files', 'Say what is in each file, so people know which one to take.'],
  ['no instructions', { install: '<p></p>' }, 'install', 'Say how to install it, also for someone who never installed a mod.'],
  ['only a heading of ours', { install: '<h2>By hand</h2><ol><li><br></li></ol>' }, 'install', 'Say how to install it, also for someone who never installed a mod.'],
  ['parts between brackets', { install: '<p>Turn it on in [your mod manager], or put it in [the Mods folder]. Open [the Mods folder].</p>' }, 'install', 'Fill in the parts between brackets: [your mod manager], [the Mods folder].'],
  ['not said what it needs', { needs: '' }, 'reqs', 'Say whether people need something else first. Otherwise they only find out when it does not work.'],
  ['it needs something, but not what', { needs: 'yes', requirements: [need(' ')] }, 'reqs', 'Add what people need.'],
  ['a mod and a file without a link', { needs: 'yes', requirements: [need('XXMI'), need('d3dx.ini', { kind: 'file', state: 'Present' })] }, 'reqs', 'Add a link for XXMI and d3dx.ini, so people can find it.'],
  ['the user is the only one under work of others, and wrote their name there', { others: 'yes', credits: [heading('Included Work', person('Mika', { member: 501, role: 'All' }))] }, 'authors', 'Add what others made, with their name.'],
  ['no version', { version: ' ' }, 'version', 'Without a version, people cannot see whether theirs is out of date.'],
])('%s: says so', (_, values, part, why) => {
  expect(wanted(but(values), [], copy)).toEqual([{ part, why }]);
  expect(wanted(but(values), [part], copy)).toEqual([]);
  expect(missing(but(values), copy)).toEqual([]);
});

test.each<[string, Partial<PostValues>]>([
  ['a number, a short name in capitals and the word "new" in a title', { title: 'XXMI 2' }],
  ['a short name in capitals in another script', { title: 'エレンの水着 ZZZ版' }],
  ['how much larger it is', { title: 'Ellen 1.5x bigger and 12.25X wider' }],
  ['the same with a space or the sign for it', { title: 'Ellen 1.5 x bigger and 12.25× wider' }],
  ['the word "new" in a sentence', { title: 'A new coat for Ellen' }],
  ['a body of 100 characters', { body: `<h2>What it does</h2><p>${'a'.repeat(100)}</p>` }],
  ['a rating', { unrated: false, ratings: ['cp'] }],
  ['someone with what they made', { credits: [heading('Key Authors', ME, person('Ann', { role: 'Sound' }))] }],
  ['the work of others with what it is', { others: '', credits: [heading('Key Authors', ME), heading(' Included Work', person('7-Zip', { role: 'Program' }))] }],
  ['a license of their own', license('own', '<p>Ask me.</p>')],
  ['one file without a description', { files: [file('a.zip')] }],
  ['several with one', { files: [file('a.zip', 'All'), file('b.zip', 'Small')] }],
  ['what has no link to give', { needs: 'yes', requirements: [need('XXMI', { url: 'https://a.example' }), need('Big Numbers', { state: 'Uninstalled' }), need('old.ini', { kind: 'file', state: 'Absent' }), need('Bloom', { kind: 'setting', state: 'On' }), need('16 GB', { kind: 'other', state: '' })] }],
  ['what has to be off, whatever it is', { needs: 'yes', requirements: [need('Big Numbers', { state: 'Disabled' }), need('old.ini', { kind: 'file', state: 'Off' }), need('ReShade', { state: 'False' })] }],
  ['others under a heading that is not the one of who made it', { others: 'yes', credits: [heading('Key Authors', ME), heading('Rigging', person('Ann', { role: 'Rig' }))] }],
])('%s: nothing to say', (_, values) => {
  expect(wanted(but(values), [], copy)).toEqual([]);
  expect(missing(but(values), copy)).toEqual([]);
});

test('the starts we offer ask to be filled in', () => {
  const install = STARTS.install.map(([, html]) => html).join('');
  expect(partsOf(wanted(but({ install }), [], copy))).toEqual(['install']);
  expect(PARTS.install.advice!(but({ install }), 0)).toBe('Fill in the parts between brackets: [your mod manager], [the Mods folder], [F10].');
  expect(STARTS.body.map(([title]) => title)).toEqual(['What it does', 'What is in it', 'Good to know', 'Known problems']);
});

test('the form decides how many pictures there have to be', () => {
  const withLeast = (least: number): FormCopy => ({ ...copy, pictures: { ...copy.pictures!, least } });
  const one = but({ pictures: [picture('a')] });
  expect([missing(one, null), missing(one, withLeast(1)), missing(COMPLETE, withLeast(3))]).toEqual([['pics'], [], ['pics']]);
  expect([null, withLeast(1), withLeast(3)].map((from) => needOf('pics', from))).toEqual(['2 pictures', '1 picture', '3 pictures']);
  expect(needOf('files', copy)).toBe('a file');
});

test('the form decides what is required', () => {
  const values = but({ version: '', port: '' });
  expect(missing(values, withKind('Version', 'RequiredInput'))).toEqual(['version', 'port']);
  expect(partsOf(wanted(values, [], withKind('Version', 'RequiredInput')))).toEqual([]);
  expect(missing(values, withKind('Ported', 'OptionalInput'))).toEqual([]);
  // The form already has an answer for it.
  expect(missing(values, withKind('PaidContent', 'RequiredInput'))).toEqual(['port']);
});

test('a part that the form does not have, or that is locked there, is never asked for', () => {
  const values = but({ version: '', port: '' });
  for (const from of [without('Version', 'Ported'), { ...copy, parts: copy.parts.map((one) => (['Version', 'Ported'].includes(one.id) ? { ...one, locked: true } : one)) }]) {
    expect(missing(values, from)).toEqual([]);
    expect(wanted(values, [], from)).toEqual([]);
    expect([isThere('version', values, from), isThere('port', values, from), isThere('title', values, from)]).toEqual([false, false, true]);
  }
});

test('a list to choose from is only there when it offers something', () => {
  const values = emptyValues();
  const lists: PartKey[] = ['studio', 'contest', 'wip', 'project', 'jam'];
  expect(lists.filter((one) => isThere(one, values, copy))).toEqual(['jam']);
  expect(lists.filter((one) => isThere(one, values, null))).toEqual([]);
  expect(isThere('wip', values, withOption('Wip', '9', 'My WiP'))).toBe(true);
  expect(isThere('comments', values, null)).toBe(true);
});

test('a studio is not offered for the work of someone else, but one that was chosen stays in sight', () => {
  const from = withOption('Studio', '11', 'Pixel Makers');
  expect(isThere('studio', filled({ who: 'us' }), from)).toBe(true);
  expect(isThere('studio', filled({ who: 'them' }), from)).toBe(false);
  expect(isThere('studio', filled({ who: 'them', plain: { Studio: '11' } }), from)).toBe(true);
  expect(isThere('studio', filled({ plain: { Studio: '11' } }), copy)).toBe(true);
  expect(isThere('studio', filled({ plain: { Studio: '0' } }), copy)).toBe(false);
});

test('what is locked is only there when something is', () => {
  const free = { ...copy, parts: copy.parts.filter((one) => !one.locked) };
  expect([copy, free, null].map((from) => isThere('locked', emptyValues(), from))).toEqual([true, false, false]);
  expect(PARTS.locked.shown(emptyValues(), copy)).toBe('Portfolio, Analytics, Download Log');
  expect(PARTS.locked.shown(emptyValues(), without('PortfolioImage', 'PortfolioToggle'))).toBe('Analytics, Download Log');
  expect(PARTS.locked.shown(emptyValues(), withKind('Jam', 'RestrictedInput'))).toBe('Portfolio, Jam, Analytics, Download Log');
});

const CREDITS = [heading('Key Authors', ME, person('')), heading('Included Work', person(' Igor Pavlov '), person('HoYoverse'), person('crosire'), person('Someone else'))];
/** Nothing filled in, then filled in, both with the form. */
test.each<[PartKey, string, Partial<PostValues>, string]>([
  ['files', '', { files: [file('a'), file('b')] }, '2 files'],
  ['version', '', { version: ' 1.2 ' }, '1.2'],
  ['alt', '', { alt: [{ url: 'https://a.example', name: '' }, { url: ' ', name: 'GitHub' }] }, '1 link'],
  ['reqs', '', { needs: 'yes', requirements: [need(' XXMI '), need(''), need('ZZMI')] }, 'XXMI, ZZMI'],
  ['install', '', { install: '<h2>By hand</h2><ol><li>Unzip it.</li><li>Play.</li></ol>' }, 'By hand Unzip it. Play.'],
  ['oneclick', 'Not chosen', { oneclick: { mode: 'disable_all', managers: [] } }, 'None'],
  ['pics', '', { pictures: [picture('a')] }, '1 picture'],
  ['media', '', { media: [' ', 'https://a.example/1', 'https://a.example/2'] }, '2 links'],
  ['title', '', { title: ' My mod ' }, 'My mod'],
  ['category', '', { category: 30395 }, 'Chosen'],
  ['subtitle', '', { subtitle: 'Smaller numbers, so that you can see the fight better' }, 'Smaller numbers, so that you can see the fight...'],
  ['body', '', { body: '<p><img src="https://a.example/1.png"></p>' }, 'A picture or video'],
  ['ratings', 'None', { ratings: ['ps', 'cp'] }, 'Flashing Lights & Patterns, Crude or Profane'],
  ['tags', '', { tags: ['cute', ' ', 'Made with: Blender'] }, 'cute, Made with: Blender'],
  ['notes', '', { notes: '<p>A &amp; B</p>' }, 'A & B'],
  ['authors', '', { credits: CREDITS }, 'Mika, Igor Pavlov, HoYoverse, crosire, Someone...'],
  ['port', '', { port: 'no' }, 'No'],
  ['ai', '', { ai: { ...AI, art: 'mi', code: 'ma' } }, 'Art/Visuals: Minor, Code/Logic: Major'],
  ['studio', 'Non-studio', { plain: { Studio: '11' } }, 'Choose again'],
  ['helpers', 'None', { helpers: ['12', '11'] }, 'Studio <3, "Pixel" Makers'],
  ['license', 'CC BY-NC-ND 4.0', license('gpl3'), 'GPL 3.0'],
  ['paid', 'Free', { plain: { PaidContent: 'freemium' } }, 'Freemium'],
  ['comments', 'Open', { plain: { CommentsMode: 'locked' } }, 'Locked'],
  ['asks', '', { asks: '<p>Say what you like.</p>' }, 'Say what you like.'],
  ['issues', 'Enabled', { plain: { IssuesToggle: 'false' } }, 'Disabled'],
  ['donations', 'Disabled', { plain: { DonateToggle: 'true' } }, 'Enabled'],
  ['ripe', 'Enabled', { plain: { DonateRipeToggle: 'false' } }, 'Disabled'],
  ['toc', 'Disabled', { plain: { TableOfContentsToggle: 'true' } }, 'Enabled'],
  ['jam', 'Non-jam', { plain: { Jam: '22' } }, 'Summer Jam (ID: 22)'],
  ['contest', 'Non-contest', { plain: { Contest: '0' } }, 'Non-contest'],
  ['wip', 'No associated WiP', { plain: { Wip: '0' } }, 'No associated WiP'],
  ['project', 'No associated Project', { plain: { Project: '0' } }, 'No associated Project'],
])('%s in one line', (part, before, values, after) => {
  expect(PARTS[part].shown(emptyValues(), copy)).toBe(before);
  expect(PARTS[part].filled(emptyValues(), copy)).toBe(false);
  expect(PARTS[part].shown(filled(values), copy)).toBe(after);
});

test('some answers are more than one line', () => {
  const shown = (part: PartKey, values: Partial<PostValues>, from: FormCopy | null = copy) => PARTS[part].shown(filled(values), from);
  expect(shown('reqs', { needs: 'no', requirements: [need('XXMI')] })).toBe('Only the game');
  expect(shown('ratings', { unrated: true })).toBe('None of these');
  expect(shown('ai', { ai: AI })).toBe('No AI');
  expect(shown('ai', { ai: { art: 'ma' } })).toBe('');
  expect(shown('license', license('own'))).toBe('Your own text');
  expect(shown('license', license('own', '<p>Ask me.</p>'))).toBe('Ask me.');
  expect(shown('oneclick', { oneclick: { mode: 'enable_all', managers: [] } })).toBe('All');
  expect(shown('oneclick', { oneclick: { mode: 'enable_specific', managers: [] } })).toBe('None yet');
  // A picture of two halves is not cut in the middle.
  expect(shown('subtitle', { subtitle: `${'a'.repeat(45)}😀 and more` })).toBe(`${'a'.repeat(45)}...`);
});

test('the names of mod managers come from the form', () => {
  const field = { name: `${nameOf('OCMMSupport')}[managers][]`, kind: 'check' as const, value: '', max: 0, options: [['mm1', 'XXMI'], ['mm2', 'JASM+']] as [string, string][] };
  const from = { ...copy, parts: copy.parts.map((one) => (one.id === 'OCMMSupport' ? { ...one, fields: [...one.fields, field] } : one)) };
  const values = filled({ oneclick: { mode: 'enable_specific', managers: ['mm2', 'mm1'] } });
  expect(PARTS.oneclick.shown(values, from)).toBe('JASM+, XXMI');
  expect(PARTS.oneclick.shown(values, null)).toBe('2 mod managers');
});

test('a setting follows the form, not what we expect of it', () => {
  const from = copyOf((html) => html.replace(`name="${nameOf('CommentsMode')}" value="open"`, `name="${nameOf('CommentsMode')}" value="buddies"`));
  expect(PARTS.comments.shown(emptyValues(), from)).toBe('Buddies');
});

test('before the form is there, each part still says something sensible', () => {
  const now = (values: Partial<PostValues>, ...parts: PartKey[]) => parts.map((part) => PARTS[part].shown(filled(values), null));
  expect(now({}, 'comments', 'issues', 'donations', 'ripe', 'toc', 'paid')).toEqual(['Open', 'Enabled', 'Disabled', 'Enabled', 'Disabled', 'Free']);
  expect(now({}, 'studio', 'jam', 'contest', 'wip', 'project', 'helpers', 'ratings', 'oneclick')).toEqual(['No studio', 'Not for a Jam', 'Not for a contest', 'No WiP', 'No project', 'None', 'None', 'Not chosen']);
  expect(now({ plain: { CommentsMode: 'creator', DonateToggle: 'true', Jam: '22', Wip: '0' }, ratings: ['cp'], helpers: ['11', '12'] }, 'comments', 'donations', 'jam', 'wip', 'ratings', 'helpers')).toEqual(['Authors', 'Enabled', 'Chosen', 'No WiP', '1 rating', '2 studios']);
});

test('typing in one part does not read the long texts again', () => {
  const parse = vi.spyOn(DOMParser.prototype, 'parseFromString');
  const ask = (values: Partial<PostValues>) => {
    parse.mockClear();
    missing(but(values), copy);
    wanted(but(values), [], copy);
    return parse.mock.calls.length;
  };
  expect(ask({ body: '<p>New here</p>' })).toBeGreaterThan(0);
  expect(ask({ body: '<p>New here</p>', title: 'Another' })).toBe(0);
  parse.mockRestore();
});

test('brackets that are never closed do not hold it up', () => {
  const start = performance.now();
  wanted(but({ install: '['.repeat(60_000) }), [], copy);
  expect(performance.now() - start).toBeLessThan(500);
});

/** What `write` says about each part, with everything uploaded. */
function refusedBy(from: FormCopy, values: PostValues): Record<string, string> {
  const all = { get: () => ({ ticket: 't', row: '1', receipt: 'r' }) } as unknown as Map<string, { ticket: string; row: string; receipt: string }>;
  try { write(from, values, { license: '<p>GPL</p>' }, { pictures: all, files: all }); } catch (error) { if (error instanceof NoPlace) return error.parts; throw error; }
  return {};
}
const keyOf = (id: string) => (Object.keys(PARTS) as PartKey[]).find((key) => PARTS[key].ids.includes(id))!;
/** With an answer in every part. */
const SETTINGS = ['Studio', 'Contest', 'Jam', 'Wip', 'Project', 'DonateToggle', 'DonateRipeToggle', 'TableOfContentsToggle', 'IssuesToggle', 'CommentsMode', 'PaidContent'];
const EVERYTHING: PostValues = { ...FULL_FORM, plain: Object.fromEntries(SETTINGS.map((id) => [id, copy.parts.find((one) => one.id === id)!.fields[0]!.value])) };
const LOCKED = ['PortfolioImage', 'AnalyticsToggle', 'PortfolioToggle', 'DownloadLogMode'];
const PLACES = FORM_PARTS.filter((id) => !LOCKED.includes(id) && id !== 'Status');

test('before the form is there, a choice is called what the form calls it', () => {
  const settings: PartKey[] = ['comments', 'paid', 'issues', 'donations', 'ripe', 'toc'];
  for (const part of settings) {
    const id = PARTS[part].ids[0]!;
    for (const [value, label] of copy.parts.find((one) => one.id === id)!.fields[0]!.options) expect([part, PARTS[part].shown(filled({ plain: { [id]: value } }), null)]).toEqual([part, label]);
  }
});

test('with an answer in every part, nothing is refused', () => {
  expect(refusedBy(copy, EVERYTHING)).toEqual({});
  expect(missing(EVERYTHING, copy)).toEqual([]);
  expect(Object.keys(PARTS).map((part) => stopped(part as PartKey, EVERYTHING, copy)).join('')).toBe('');
});

test.each(PLACES)('%s was filled in and is gone or locked: that is said, and it can be taken out', (id) => {
  const part = keyOf(id);
  const locked = { ...copy, parts: copy.parts.map((one) => (one.id === id ? { ...one, locked: true, name: '', fields: [], sends: [] } : one)) };
  for (const from of [without(id), locked]) {
    expect(Object.keys(refusedBy(from, EVERYTHING))).toEqual([id]);
    expect(isThere(part, EVERYTHING, from)).toBe(true);
    expect(missing(EVERYTHING, from)).toEqual([part]);
    expect(stopped(part, EVERYTHING, from)).toBe('GameBanana has no place for this on its form right now.');
    expect(partsOf(wanted(EVERYTHING, [], from))).not.toContain(part);
    const after = withoutGone(part, EVERYTHING, from);
    expect(refusedBy(from, after)).toEqual({});
    expect(stopped(part, after, from)).toBe('');
  }
});

const GONE: [string, Partial<PostValues>, PartKey, string, Partial<PostValues>][] = [
  ['a jam', { plain: { Jam: '20', CommentsMode: 'locked' } }, 'jam', 'Choose again, because this one is no longer there.', { plain: { CommentsMode: 'locked' } }],
  ['a setting', { plain: { CommentsMode: 'authors' } }, 'comments', 'Choose again, because this one is no longer there.', { plain: {} }],
  ['a studio that helped', { helpers: ['12', '99'] }, 'helpers', 'One of these is no longer there.', { helpers: ['12'] }],
  ['two ratings', { unrated: false, ratings: ['zz', 'cp', 'yy'] }, 'ratings', '2 of these are no longer there.', { unrated: false, ratings: ['cp'] }],
  ['"Only these" without a list', { oneclick: { mode: 'enable_specific', managers: ['mm7'] } }, 'oneclick', 'GameBanana has no place for this on its form right now.', { oneclick: { mode: '', managers: [] } }],
];
test.each(GONE)('%s that is not on offer any more is missing, and can be taken out', (_, values, part, why, after) => {
  const all = but(values);
  const before = structuredClone(all);
  expect(Object.keys(refusedBy(copy, all))).toEqual(PARTS[part].ids);
  expect(isThere(part, all, copy)).toBe(true);
  expect(missing(all, copy)).toEqual([part]);
  expect(stopped(part, all, copy)).toBe(why);
  expect(withoutGone(part, all, copy)).toEqual(but(after));
  expect(all).toEqual(before);
  // Only the form knows.
  expect([missing(all, null), stopped(part, all, null)]).toEqual([[], '']);
  expect(withoutGone(part, all, null)).toBe(all);
});

test('a manager that is gone only counts with "Only these"', () => {
  const radio = '<li><input type="radio" id="OCMMSupportMode_disable_all"';
  const from = copyOf((html) => html.replace(radio, `<li><input type="radio" name="${nameOf('OCMMSupport')}[mode]" value="enable_specific"><input type="checkbox" name="${nameOf('OCMMSupport')}[managers][]" value="mm7"></li>$&`));
  const values = (mode: PostValues['oneclick']['mode']) => but({ oneclick: { mode, managers: ['mm7', 'mm1'] } });
  expect(missing(values('enable_all'), from)).toEqual([]);
  expect(missing(values('enable_specific'), from)).toEqual(['oneclick']);
  expect(stopped('oneclick', values('enable_specific'), from)).toBe('One of these is no longer there.');
  expect(withoutGone('oneclick', values('enable_specific'), from).oneclick).toEqual({ mode: 'enable_specific', managers: ['mm7'] });
});

test('what was filled in halfway is said before and after the form is there, and is never taken out', () => {
  for (const [, values, part, why] of HALF) {
    const all = but(values);
    expect([stopped(part, all, null), stopped(part, all, copy)]).toEqual([why, why]);
    expect(withoutGone(part, all, copy)).toBe(all);
  }
});

test('a text of one\'s own stays when the license has no place', () => {
  const own = withoutGone('license', but(license('own', '<p>Ask me.</p>')), without('License')).license;
  expect(own).toMatchObject({ id: '', own: '<p>Ask me.</p>' });
});
