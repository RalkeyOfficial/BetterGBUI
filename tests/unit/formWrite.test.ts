import { expect, test } from 'vitest';
import { type FormCopy, readCopy } from '../../src/form/copy';
import { emptyValues, type Heading, type Need, type Person, type PostValues } from '../../src/form/values';
import { NoPlace, strange, unknown, type Uploaded, write } from '../../src/form/write';
import { nameOf } from '../fixtures/forms.ts';
import { formPage } from './forms';

const copyOf = (change?: (html: string) => string) => readCopy(formPage(change));
const copy = copyOf();
const TEXTS = { license: '<p>GPL</p>' };
const DONE: Uploaded = {
  pictures: new Map([['a', { ticket: 'ticket-a' }], ['b', { ticket: 'ticket-b' }]]),
  files: new Map([['f', { row: '71', receipt: 'receipt-f' }], ['g', { row: '72', receipt: 'receipt-g' }]]),
};
const filled = (values: Partial<PostValues>): PostValues => ({ ...emptyValues(), ...values });
const sent = (values: Partial<PostValues>, from: FormCopy = copy) => write(from, filled(values), TEXTS, DONE);

/** What the form sends by itself, with other entries for some parts. Each entry has what comes after the name of its part. */
const formWith = (parts: Record<string, [ending: string, value: string][]>, from: FormCopy = copy) =>
  from.sends.flatMap(({ part, entries }) => parts[part ?? '']?.map(([ending, value]): [string, string] => [nameOf(part!) + ending, value]) ?? entries);

const person = (name: string, more: Partial<Person> = {}): Person => ({ id: name, name, role: '', url: '', member: 0, me: false, ...more });
const need = (name: string, more: Partial<Need> = {}): Need => ({ id: name, kind: 'mod', name, url: '', level: 'Required', state: 'Installed', ...more });
const license = (id: string, more: Partial<PostValues['license']> = {}) => ({ license: { ...emptyValues().license, id, ...more } });
const json = (...fields: [string, string][]) => fields.map(([name, value]) => ({ name, value }));
const SELECT = '< select >';

test('without anything filled in it sends exactly what the form does', () => {
  const page = formPage();
  expect(sent({}, readCopy(page))).toEqual([...new FormData(page.querySelector<HTMLFormElement>('form.MainForm')!)]);
});

test('nothing in the values or the copy is changed by it', () => {
  const values = filled({ title: ' A ', credits: [{ id: 'h', name: 'H', people: [person('')] }], tags: ['b', 'a'] });
  const before = structuredClone({ values, copy });
  write(copy, values, TEXTS, DONE);
  expect({ values, copy }).toEqual(before);
});

const HEADINGS: Heading[] = [
  { id: '1', name: 'Nobody', people: [person(''), person(' ', { me: true })] },
  { id: '2', name: ' Key Authors ', people: [person('Mika', { member: 501, url: 'https://gamebanana.com/members/501', role: ' Models ', me: true }), person('')] },
  { id: '3', name: 'Included Work', people: [person(' Ann <3 ', { url: 'ann.example/work' }), person('Bo', { role: 'Sound' })] },
];

const CASES: [what: string, values: Partial<PostValues>, part: string, entries: [string, string][]][] = [
  ['a title', { title: '  My mod ' }, 'Name', [['', 'My mod']]],
  ['a subtitle', { subtitle: 'Short ' }, 'Description', [['', 'Short']]],
  ['a version', { version: ' 1.0' }, 'Version', [['', '1.0']]],
  ['the text', { body: ' <p>One</p>\n<p>Two </p> ' }, 'Article', [['', ' <p>One</p>\n<p>Two </p> ']]],
  ['what to comment on', { asks: '<p>Ask</p>' }, 'CommentInstructions', [['', '<p>Ask</p>']]],
  ['how it was made', { notes: '<p>Notes</p>' }, 'DevNotes', [['', '<p>Notes</p>']]],
  ['how to install it', { install: '<p>Unzip</p>' }, 'InstallationInstructions', [['', '<p>Unzip</p>']]],
  ['a category', { category: 30395 }, 'Category', [['', '19567'], ['_chld', '30395']]],
  ['ratings, in the order of the form', { ratings: ['ps', 'cp', 'ps'] }, 'ContentRatings', [['[]', 'cp'], ['[]', 'ps']]],
  ['a port', { port: 'yes' }, 'Ported', [['', 'true']]],
  ['no port', { port: 'no' }, 'Ported', [['', 'false']]],
  ['made by me', { who: 'me' }, 'WhoIsTheCreator', [['', 'true']]],
  ['made by us', { who: 'us' }, 'WhoIsTheCreator', [['', 'true']]],
  ['made by them', { who: 'them' }, 'WhoIsTheCreator', [['', 'false']]],
  ['credits', { credits: HEADINGS }, 'SubmissionAuthors', [
    ['[1][group_name]', 'Key Authors'],
    ['[1][author_userids][]', '501'], ['[1][author_names][]', 'Mika'], ['[1][author_offsite_urls][]', ''], ['[1][author_roles][]', 'Models'],
    ['[2][group_name]', 'Included Work'],
    ['[2][author_userids][]', ''], ['[2][author_names][]', 'Ann <3'], ['[2][author_offsite_urls][]', 'https://ann.example/work'], ['[2][author_roles][]', ''],
    ['[2][author_userids][]', ''], ['[2][author_names][]', 'Bo'], ['[2][author_offsite_urls][]', ''], ['[2][author_roles][]', 'Sound'],
  ]],
  ['studios that helped, in the order of the form', { helpers: ['13', '12'] }, 'ContributingStudios', [['[]', '12'], ['[]', '13']]],
  ['pictures, in our order', { pictures: [{ id: 'b', name: 'b.png', caption: ' The "first" <level> ' }, { id: 'a', name: 'a.png', caption: '' }] }, 'Screenshots', [
    ['', JSON.stringify(json(['_sCaption', 'The "first" <level>'], ['_sTicketId', 'ticket-b'], ['_sCaption', ''], ['_sTicketId', 'ticket-a']))],
  ]],
  ['files, in our order', { files: [{ id: 'g', name: 'g.zip', size: 5, about: ' Main ', version: '1.0 ' }, { id: 'f', name: 'f.zip', size: 6, about: '', version: '' }] }, 'Files', [
    ['', JSON.stringify([
      json(['_sDescription', 'Main'], ['_sVersion', '1.0'], ['_idFileRow', '72'], ['_sUploadReceiptId', 'receipt-g']),
      json(['_sDescription', ''], ['_sVersion', ''], ['_idFileRow', '71'], ['_sUploadReceiptId', 'receipt-f']),
    ])],
  ]],
  ['videos', { media: [' https://a.example/1 ', ' ', 'https://a.example/2'] }, 'EmbeddedMedia', [['[]', 'https://a.example/1'], ['[]', 'https://a.example/2']]],
  ['a video that lacks https', { media: ['a.example/1', 'no address'] }, 'EmbeddedMedia', [['[]', 'https://a.example/1'], ['[]', 'no address']]],
  ['other sources', { alt: [{ url: ' https://a.example/mod.zip ', name: ' Mirror ' }, { url: '', name: ' ' }, { url: 'b.example', name: '' }] }, 'AlternateFileSources', [
    ['[_aUrls][]', 'https://a.example/mod.zip'], ['[_aDescriptions][]', 'Mirror'], ['[_aUrls][]', 'https://b.example'], ['[_aDescriptions][]', ''],
  ]],
  ['tags, in our order', { tags: ['Made with: Blender', ' cute ', ''] }, 'Tags', [['[]', 'Made with: Blender'], ['[]', 'cute']]],
  ['requirements', { needs: 'yes', requirements: [need('XXMI'), need(' '), need(' Bloom ', { kind: 'setting', url: 'a.example ', level: 'Recommended', state: 'False' }), need('16 GB', { kind: 'other', level: '' })] }, 'Requirements', [
    ['[_aDescriptions][]', 'XXMI'], ['[_aUrls][]', ''], ['[_aActions][]', '1'], ['[_aActionRecommendations][]', '1'],
    ['[_aDescriptions][]', 'Bloom'], ['[_aUrls][]', 'https://a.example'], ['[_aActions][]', '2'], ['[_aActionRecommendations][]', '10'],
    ['[_aDescriptions][]', '16 GB'], ['[_aUrls][]', ''], ['[_aActions][]', SELECT], ['[_aActionRecommendations][]', SELECT],
  ]],
  ['the use of AI', { ai: { profile: 'ma', concept: 'mo', audio: 'na', code: 'mi', art: 'no' } }, 'AiUsage', [['[art]', 'no'], ['[code]', 'mi'], ['[audio]', 'na'], ['[concept]', 'mo'], ['[profile]', 'ma']]],
  ['a part of the use of AI', { ai: { code: 'no' } }, 'AiUsage', [['[code]', 'no']]],
  ['the programs that can install it', { oneclick: { mode: 'disable_all', managers: [] } }, 'OCMMSupport', [['[mode]', 'disable_all']]],
  ['a setting', { plain: { Status: '2' } }, 'Status', [['', '2']]],
  ['a list to choose from', { plain: { Jam: '22' } }, 'Jam', [['', '22']]],
];

test.each(CASES)('%s: only that part is different', (_, values, part, entries) => {
  expect(sent(values)).toEqual(formWith({ [part]: entries }));
});

test.each<[string, Partial<PostValues>]>([
  ['what is only ours', { unrated: true, others: 'yes', needs: 'no' }],
  ['requirements after saying that it needs nothing', { needs: 'no', requirements: [need('XXMI')] }],
  ['requirements in which nothing was typed', { needs: 'yes', requirements: [need(''), need('  ', { url: ' ', level: 'Recommended', state: 'Absent', kind: 'file' })] }],
  ['headings without people', { credits: HEADINGS.slice(0, 1) }],
  ['empty rows', { media: [''], tags: [' '], alt: [{ url: '', name: '' }] }],
  ['lines with only spaces', { title: ' ', subtitle: '  ', version: ' ' }],
  ['no license, with answers left over', license('', { rights: ['no', 'no', 'no', 'no', 'no', 'no', 'no'] })],
  ['a part that is not there, without a value', { plain: { AnalyticsToggle: '', Gone: ' ' } }],
])('%s: as the form has it', (_, values) => {
  expect(sent(values)).toEqual(sent({}));
});

/** What the form has in the checklist. The first answer cannot be changed. A browser leaves it out, and happy-dom does not. */
const [first, ...answers] = copy.parts.find((one) => one.id === 'LicenseChecklist')!.sends.map(([name, value]): [string, string] => [name.slice(nameOf('LicenseChecklist').length), value]);
const checklist = (...rights: string[]) => [['[_bIsEnabled]', 'true'], first!, ...answers.map(([ending, value], i) => [ending, rights[i] || value])] as [string, string][];

test('a license fills in its text and its answers, and turns the checklist on', () => {
  const same = 'only_if_same';
  expect(sent(license('gpl3'))).toEqual(formWith({ License: [['', '<p>GPL</p>']], LicenseChecklist: checklist('yes', same, same, same, same, 'yes', 'yes') }));
});

test('an answer that differs from the license goes before that of the license', () => {
  const rights: PostValues['license']['rights'] = ['ask', 'only_if_same', 'no', 'only_if_same', 'only_if_same', 'yes', ''];
  expect(sent(license('gpl3', { rights }))).toEqual(formWith({ License: [['', '<p>GPL</p>']], LicenseChecklist: checklist('ask', 'only_if_same', 'no', 'only_if_same', 'only_if_same', 'yes', 'yes') }));
});

test('a license of one\'s own has its own text, and what was not answered stays as the form has it', () => {
  const values = license('own', { own: ' <p>Be nice</p> ', rights: ['yes', '', '', '', '', '', 'ask'] });
  expect(sent(values)).toEqual(formWith({ License: [['', ' <p>Be nice</p> ']], LicenseChecklist: checklist('yes', '', '', '', '', '', 'ask') }));
});

test('an empty pasted list is in nobody\'s way, and a pasted list is never sent', () => {
  const values = credits('H', person('Ann'));
  const entries = sent(values);
  values.credits![0]!.pasted = ' \n';
  expect(sent(values)).toEqual(entries);
});

test('a license is never sent without its text', () => {
  expect(() => write(copy, filled(license('gpl3')), { license: '' }, DONE)).toThrow('license');
});

test('a picture or file that was not uploaded is never left out in silence', () => {
  expect(() => sent({ pictures: [{ id: 'a', name: 'a.png', caption: '' }, { id: 'new', name: 'new.png', caption: '' }] })).toThrow('new.png');
  expect(() => sent({ files: [{ id: 'new', name: 'new.zip', size: 1, about: '', version: '' }] })).toThrow('new.zip');
});

const MANAGERS = (html: string) => html.replace(/(<fieldset id="OCMMSupport"[^]*?)<\/ul>/, `$1<li><input type="radio" id="OCMMSupportMode_enable_specific" name="${nameOf('OCMMSupport')}[mode]" value="enable_specific"><label for="OCMMSupportMode_enable_specific">Only selected mod managers</label>
  <ul class="CheckboxList OCMMSupportManagerList IsHidden">${['mm7', 'mm8', 'mm9'].map((id) => `<li><input type="checkbox" id="OCMMSupportManager_${id}" name="${nameOf('OCMMSupport')}[managers][]" value="${id}"><label for="OCMMSupportManager_${id}">Manager ${id}</label></li>`).join('')}</ul></li></ul>`);

test('only some programs can be chosen when the form has a list of them', () => {
  const from = copyOf(MANAGERS);
  expect(sent({ oneclick: { mode: 'enable_specific', managers: ['mm9', 'mm7'] } }, from)).toEqual(formWith({ OCMMSupport: [['[mode]', 'enable_specific'], ['[managers][]', 'mm7'], ['[managers][]', 'mm9']] }, from));
  expect(sent({ oneclick: { mode: 'enable_all', managers: ['mm7'] } }, from)).toEqual(formWith({ OCMMSupport: [['[mode]', 'enable_all']] }, from));
});

/** What `write` says about the parts it cannot fill in. */
function refused(values: Partial<PostValues>, from: FormCopy = copy): Record<string, string> {
  try {
    sent(values, from);
  } catch (error) {
    if (error instanceof NoPlace) return error.parts;
    throw error;
  }
  return {};
}
const GONE = 'GameBanana has no place for this on its form right now.';
const AGAIN = 'Choose again, because this one is no longer there.';
const NAMES = 'Give everyone in the credits a name.';
const credits = (name: string, ...people: Person[]): Partial<PostValues> => ({ credits: [{ id: 'h', name, people }] });

test('fields keep the order of the form', () => {
  const from = copyOf((html) => html.replace(/(<input class="Url" name="\w+\[_aUrls\]\[\]" type="text" value=""\/>)(<input class="Description"[^>]*>)/, '$2$1'));
  expect(sent({ alt: [{ url: 'u1', name: 'n1' }, { url: 'u2', name: 'n2' }] }, from)).toEqual(formWith({
    AlternateFileSources: [['[_aDescriptions][]', 'n1'], ['[_aUrls][]', 'u1'], ['[_aDescriptions][]', 'n2'], ['[_aUrls][]', 'u2']],
  }, from));
});

const added = (body: string, kind = 'OptionalInput', id = 'NewThing') => (html: string) => html.replace('<fieldset id="Version"', `<fieldset id="${id}" class="${kind}"><legend><span class="Title">New</span></legend>${body}</fieldset>$&`);
const without = (id: string) => (html: string) => html.replace(new RegExp(`<fieldset id="${id}"[^]*?</fieldset>`), '');
const LOCKED = (html: string) => added('You must unlock this.', 'OptionalInput RestrictedInput', 'Status')(without('Status')(html));
const TWO = (html: string) => added('<input type="hidden" name="new[a]" value="0"><input type="hidden" name="new[b]" value="0">', 'OptionalInput', 'Status')(without('Status')(html));

test.each<[string, (html: string) => string]>([['is not there', without('Status')], ['is locked', LOCKED], ['has two fields', TWO]])('a private post never goes out when Access %s', (_, change) => {
  const from = copyOf(change);
  expect(refused({ plain: { Status: '2' } }, from)).toEqual({ Status: GONE });
  expect(sent({}, from)).toEqual(from.sends.flatMap((one) => one.entries));
});

test.each<[string, Partial<PostValues>, Record<string, string>, ((html: string) => string)?]>([
  ['a title', { title: 'A' }, { Name: GONE }, without('Name')],
  ['tags', { tags: ['cute'] }, { Tags: GONE }, without('Tags')],
  ['tags when they are locked', { tags: ['cute'] }, { Tags: GONE }, (html) => html.replace(/(<fieldset id="Tags" class=")/, '$1RestrictedInput ')],
  ['a category without its field', { category: 5 }, { Category: GONE }, (html) => html.replaceAll('_chld"', '_child"')],
  ['a license', license('gpl3'), { License: GONE, LicenseChecklist: GONE }, (html) => without('License')(without('LicenseChecklist')(html))],
  ['a checklist that cannot be turned on', license('gpl3'), { LicenseChecklist: GONE }, (html) => html.replace(/type="checkbox" (name="\w+\[_bIsEnabled\]")/, 'type="hidden" $1')],
  ['a role that has no field', credits('H', person('A', { role: 'Art' })), { SubmissionAuthors: GONE }, (html) => html.replaceAll('[author_roles]', '[author_jobs]')],
  ['programs without a list of them', { oneclick: { mode: 'enable_specific', managers: ['mm7'] } }, { OCMMSupport: GONE }],
  ['a program that is gone', { oneclick: { mode: 'enable_specific', managers: ['mm7', 'mm1'] } }, { OCMMSupport: AGAIN }, MANAGERS],
  ['a jam that is gone', { plain: { Jam: '20' } }, { Jam: AGAIN }],
  ['a rating that is gone', { ratings: ['cp', 'zz'] }, { ContentRatings: AGAIN }],
  ['a studio that is gone', { helpers: ['99'] }, { ContributingStudios: AGAIN }],
  ['a studio when there are none left', { helpers: ['11'] }, { ContributingStudios: AGAIN }, (html) => html.replace(/(<select name="\w+\[\]" multiple[^>]*>)[^]*?<\/select>/, '$1</select>')],
  ['a word for a requirement that is gone', { needs: 'yes', requirements: [need('XXMI')] }, { Requirements: AGAIN }, (html) => html.replace('<option value="1">Installed</option>', '')],
  ['a license of one\'s own without a text', license('own', { own: '<p>&nbsp;</p>' }), { License: 'Write or paste the text of your license.' }],
  ['a requirement with only an address', { needs: 'yes', requirements: [need('XXMI'), need(' ', { url: 'a.example' })] }, { Requirements: 'Give every requirement a name.' }],
  ['someone with only an address', credits('H', person('A'), person(' ', { url: 'a.example' })), { SubmissionAuthors: NAMES }],
  ['someone with only a role', credits('H', person('', { role: 'Art' })), { SubmissionAuthors: NAMES }],
  ['a member without a name', credits('H', person('', { member: 5 })), { SubmissionAuthors: NAMES }],
  ['a heading without a name', credits(' ', person('A')), { SubmissionAuthors: 'Give every heading a name.' }],
  ['the user, whose name was not loaded', credits('H', person('', { member: 5, me: true })), { SubmissionAuthors: 'Your own name was not loaded yet. Open Credits and try again.' }],
  ['a pasted list that was not added', { credits: [{ id: 'h', name: '', people: [person('')], pasted: 'Ann, Art' }] }, { SubmissionAuthors: 'Add the list you pasted, or close it.' }],
  ['a license without the name that stands in it', license('mit', { name: ' ' }), { License: 'Fill in the name in the license.' }],
  ['a heading and someone in it without a name', credits('', person('', { role: 'Art' })), { SubmissionAuthors: `Give every heading a name. ${NAMES}` }],
])('%s: it says so and sends nothing', (_, values, parts, change) => {
  expect(refused(values, copyOf(change))).toEqual(parts);
});

test('everything without a place is named at once', () => {
  expect(refused({ title: 'A', plain: { Jam: '20', Gone: '1' }, ...credits('', person('A')) })).toEqual({ Jam: AGAIN, Gone: GONE, SubmissionAuthors: 'Give every heading a name.' });
});

test('a license with only a picture or a video has a text', () => {
  for (const own of ['<p><img src="https://a.example/1.png"></p>', '<video src="https://a.example/1.mp4"></video>']) {
    expect(sent(license('own', { own }))).toContainEqual([nameOf('License'), own]);
  }
});

test('the form as it is now has nothing strange and nothing unknown', () => {
  expect(strange(copy)).toEqual([]);
  expect(unknown(copy)).toEqual({ simple: [], other: [] });
  expect(strange(copyOf(MANAGERS))).toEqual([]);
});

test('a required part we do not know is strange, and an optional one is not', () => {
  const line = '<input type="text" name="new" maxlength="20">';
  expect(strange(copyOf(added(line, 'RequiredInput')))).toEqual(['NewThing']);
  expect(unknown(copyOf(added(line, 'RequiredInput')))).toEqual({ simple: [], other: [] });
  expect(strange(copyOf(added(line)))).toEqual([]);
});

test.each(['Files', 'Name', 'Version', 'AiUsage'])('a form without %s is strange', (id) => {
  expect(strange(copyOf(without(id)))).toEqual([id]);
});

test('a setting that is not there is not strange', () => {
  expect(strange(copyOf(without('PaidContent')))).toEqual([]);
});

test.each<[string, string, (html: string) => string]>([
  ['the name of a person', 'SubmissionAuthors', (html) => html.replaceAll('[author_names]', '[author_aliases]')],
  ['the field of the category', 'Category', (html) => html.replaceAll('_chld"', '_child"')],
  ['an answer of the checklist', 'LicenseChecklist', (html) => html.replace('[_aOptions][7]', '[_aOptions][8]')],
  ['a name for tags', 'Tags', (html) => html.replace(`name="${nameOf('Tags')}[]"`, 'data-name=""')],
  ['what an upload of files needs', 'Files', (html) => html.replace('"sdpid"', '"other"')],
  ['the limits for pictures', 'Screenshots', (html) => html.replace('Allowed size per image', 'Something new')],
  ['any field, because it is locked', 'Version', (html) => html.replace(/<fieldset id="Version" class="OptionalInput">[^]*?<\/fieldset>/, '<fieldset id="Version" class="OptionalInput RestrictedInput"></fieldset>')],
])('a part without %s is strange', (_, id, change) => {
  expect(strange(copyOf(change))).toEqual([id]);
});

test.each<[string, string, [string, string][]]>([
  ['a list', '<select name="new"><option value="1">One</option><option value="2" selected>Two</option></select>', [['new', '1']]],
  ['a line of text', '<input type="text" name="new" value="old" maxlength="20">', [['new', '1']]],
  ['a choice', '<div class="AdvancedElement_Switch"><ul><li data-value="0">No</li><li data-value="1">Yes</li></ul><input type="hidden" name="new" value="0"></div>', [['new', '1']]],
  ['a name between brackets', '<select name="new[mode]"><option value="0">No</option><option value="1">Yes</option></select>', [['new[mode]', '1']]],
  ['a choice with nothing chosen', '<label><input type="radio" name="new" value="0">No</label><label><input type="radio" name="new" value="1">Yes</label>', [['new', '1']]],
])('an optional part with %s can be shown and filled in', (_, body, entries) => {
  const from = copyOf(added(body));
  expect(unknown(from)).toEqual({ simple: [from.parts.find((one) => one.id === 'NewThing')], other: [] });
  expect(sent({}, from)).toEqual(from.sends.flatMap((one) => one.entries));
  expect(sent({ plain: { NewThing: '1' } }, from)).toEqual(from.sends.flatMap((one) => (one.part === 'NewThing' ? entries : one.entries)));
});

test('a choice that starts without a value can stay that way', () => {
  const from = copyOf(added('<div class="AdvancedElement_Switch"><ul><li data-value="1">Yes</li></ul><input type="hidden" name="new" value=""></div>'));
  expect(sent({ plain: { NewThing: '' } }, from)).toEqual(sent({}, from));
  expect(refused({ plain: { NewThing: '2' } }, from)).toEqual({ NewThing: AGAIN });
});

test('a line of text we do not know is trimmed, and can be made empty', () => {
  const from = copyOf(added('<input type="text" name="new" value="old" maxlength="20">'));
  expect(sent({ plain: { NewThing: ' two words ' } }, from)).toContainEqual(['new', 'two words']);
  expect(sent({ plain: { NewThing: '' } }, from)).toContainEqual(['new', '']);
});

test.each([
  ['two fields', '<input type="text" name="new[a]" value="1" maxlength="20"><input type="text" name="new[b]" value="2" maxlength="20">'],
  ['a long text', '<textarea name="new">1</textarea>'],
  ['boxes to tick', '<input type="checkbox" name="new[]" value="1" checked><input type="checkbox" name="new[]" value="2" checked>'],
  ['a hidden field', '<input type="hidden" name="new" value="1">'],
])('an optional part with %s can only be named', (_, body) => {
  const from = copyOf(added(body));
  expect(unknown(from)).toEqual({ simple: [], other: [from.parts.find((one) => one.id === 'NewThing')] });
  expect(sent({}, from)).toEqual(from.sends.flatMap((one) => one.entries));
  expect(refused({ plain: { NewThing: '9' } }, from)).toEqual({ NewThing: GONE });
});

test('a part that is locked or has nothing to fill in is not unknown', () => {
  expect(unknown(copyOf(added('You must unlock this.', 'OptionalInput RestrictedInput')))).toEqual({ simple: [], other: [] });
  expect(unknown(copyOf(added('Only for staff.')))).toEqual({ simple: [], other: [] });
});

test('an unlocked part that this account has not seen is simple', () => {
  const from = copyOf((html) => added('<div class="AdvancedElement_Switch"><ul><li data-value="true">Enabled</li><li data-value="false">Disabled</li></ul><input type="hidden" name="new" value="false"></div>', 'OptionalInput', 'AnalyticsToggle')(without('AnalyticsToggle')(html)));
  expect(unknown(from).simple.map((one) => one.id)).toEqual(['AnalyticsToggle']);
  expect(sent({ plain: { AnalyticsToggle: 'true' } }, from)).toContainEqual(['new', 'true']);
});
