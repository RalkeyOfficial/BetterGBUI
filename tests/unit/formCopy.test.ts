import { expect, test } from 'vitest';
import { type FormCopy, readCopy } from '../../src/form/copy';
import { cleanPage } from '../../src/form/frame';
import { modForm, nameOf, PARTS } from '../fixtures/forms.ts';
import { runScripts } from './forms';

/** The page of the form with its scripts done, after changing its HTML. */
function open(change = (html: string) => html): Document {
  const page = new DOMParser().parseFromString(cleanPage(change(modForm(19567))), 'text/html');
  page.querySelector('body > script:last-of-type')!.remove();
  runScripts(page);
  return page;
}
const formOf = (page: Document) => page.querySelector<HTMLFormElement>('form.MainForm')!;
const part = (copy: FormCopy, id: string) => copy.parts.find((one) => one.id === id)!;
const sent = (copy: FormCopy) => copy.sends.flatMap((one) => one.entries);

test('all parts are read, in their order, with what is required and what is locked', () => {
  const { parts } = readCopy(open());
  expect(parts.map((one) => one.id)).toEqual(PARTS);
  expect(parts).toHaveLength(39);
  expect(parts.filter((one) => one.required).map((one) => one.id)).toEqual(['Name', 'Category', 'Article', 'Ported', 'WhoIsTheCreator', 'SubmissionAuthors', 'Screenshots', 'Files', 'AiUsage']);
  expect(parts.filter((one) => one.locked).map((one) => one.id)).toEqual(['PortfolioImage', 'AnalyticsToggle', 'PortfolioToggle', 'DownloadLogMode']);
  expect(parts.filter((one) => one.locked).flatMap((one) => one.fields)).toEqual([]);
});

test('a part has its title, its description as text, and the name of its fields', () => {
  const copy = readCopy(open());
  expect(part(copy, 'Name')).toMatchObject({ title: 'Mod Title', about: 'A short name that says what it is.', name: nameOf('Name') });
  expect(part(copy, 'CommentsMode').about).toBe('Who can comment. Hidden hides them all.');
  expect(part(copy, 'Version').about).toBe('');
  for (const id of ['Category', 'SubmissionAuthors', 'LicenseChecklist', 'Screenshots', 'Requirements', 'AiUsage', 'OCMMSupport']) expect(part(copy, id).name, id).toBe(nameOf(id));
});

test('a part that has no field until something is added still has its name', () => {
  const tags = part(readCopy(open()), 'Tags');
  expect(tags).toMatchObject({ name: nameOf('Tags'), fields: [], sends: [] });
});

test('fields have their kind, their value and what can be chosen', () => {
  const copy = readCopy(open());
  expect(part(copy, 'Name').fields).toEqual([{ name: nameOf('Name'), kind: 'text', value: '', max: 50, options: [] }]);
  expect(part(copy, 'Article').fields).toEqual([{ name: nameOf('Article'), kind: 'text', value: '', max: 0, options: [] }]);
  expect(part(copy, 'Status').fields).toEqual([{ name: nameOf('Status'), kind: 'hidden', value: '0', max: 0, options: [['0', 'Public'], ['2', 'Private']] }]);
  expect(part(copy, 'Jam').fields).toEqual([{ name: nameOf('Jam'), kind: 'select', value: '0', max: 0, options: [['0', 'Non-jam'], ['21', '(OPEN) Winter Jam (ID: 21)'], ['22', 'Summer Jam (ID: 22)']] }]);
  expect(part(copy, 'ContributingStudios').fields).toMatchObject([{ kind: 'many', value: '', options: [['11', '"Pixel" Makers'], ['12', 'Studio <3'], ['13', 'Team Blue']] }]);
  expect(part(copy, 'Requirements').fields.map((one) => one.value)).toEqual(['', '', '< select >', '< select >']);
  expect(part(copy, 'Category').fields.map((one) => [one.name, one.value])).toEqual([[nameOf('Category'), '19567'], [`${nameOf('Category')}_chld`, '0']]);
});

test('boxes and choices with the same name are one field', () => {
  const page = open((html) => html.replace('value="st"', 'value="st" checked'));
  const copy = readCopy(page);
  const [ratings, ...more] = part(copy, 'ContentRatings').fields;
  expect(more).toEqual([]);
  expect(ratings).toMatchObject({ kind: 'check', value: 'st' });
  expect(ratings!.options).toHaveLength(15);
  expect(ratings!.options[7]).toEqual(['ps', 'Flashing Lights & Patterns']);
  expect(part(copy, 'AiUsage').fields.map((one) => [one.kind, one.name, one.options.length])).toEqual(['art', 'code', 'audio', 'concept', 'profile'].map((area) => ['radio', `${nameOf('AiUsage')}[${area}]`, 5]));
  expect(part(copy, 'OCMMSupport').fields).toMatchObject([{ kind: 'radio', value: '', options: [['enable_all', 'Enable all (including future mod managers)'], ['disable_all', 'Disable all']] }]);
});

test('the limits for pictures and files are read, with what an upload needs', () => {
  const copy = readCopy(open());
  expect(copy.pictures).toEqual({ token: 'made-up-token-for-pictures', slots: 50, bytes: 6_100_000, formats: ['jpg', 'jpeg', 'gif', 'png'], least: 2, size: { min: [400, 100], max: [2560, 2048] } });
  expect(copy.files).toEqual({ token: 'made-up-token-for-files', slots: 20, bytes: 1_600_000_000, formats: ['zip', 'rar', '7z', 'bnp', 'json'], least: 1 });
});

test('limits that cannot be read are not made up', () => {
  const copy = readCopy(open((html) => html.replace('"sdpid"', '"other"').replace('Allowed size per image', 'Something new')));
  expect(copy.files).toBeNull();
  expect(copy.pictures).toBeNull();
});

test('it sends exactly what the form does, in its order', () => {
  const page = open();
  const copy = readCopy(page);
  expect(sent(copy)).toEqual([...new FormData(formOf(page))]);
  expect(copy.sends.map((one) => one.part)).toEqual([null, ...PARTS, null]);
  expect(copy.sends[0]!.entries).toEqual([['_%made-up', 'made-up-secret']]);
  expect(copy.sends.at(-1)!.entries).toEqual([['FormName', 'made-up-token']]);
  expect(copy.parts.map((one) => one.sends)).toEqual(copy.sends.slice(1, -1).map((one) => one.entries));
  expect(part(copy, 'SubmissionAuthors').sends.slice(0, 6)).toEqual([
    [`${nameOf('SubmissionAuthors')}[1][group_name]`, 'Key Authors'],
    [`${nameOf('SubmissionAuthors')}[1][author_userids][]`, ''],
    [`${nameOf('SubmissionAuthors')}[1][author_names][]`, ''],
    [`${nameOf('SubmissionAuthors')}[1][author_offsite_urls][]`, ''],
    [`${nameOf('SubmissionAuthors')}[1][author_roles][]`, ''],
    [`${nameOf('SubmissionAuthors')}[2][group_name]`, 'Original Authors'],
  ]);
});

const ROWS = {
  Screenshots: '<li><input type="text" name="_sCaption" value="The &quot;first&quot; <level>"><input type="hidden" name="_sTicketId" value="t1"><button type="button">Remove</button></li><li><input type="text" name="_sCaption" value=""><input type="hidden" name="_sTicketId" value="t2"></li>',
  Files: '<li><input type="text" name="_sDescription" value="Main"><input type="checkbox" name="_bIsArchived" value="1"><input type="hidden" name="_idFileRow" value="5"></li><li><input type="text" name="_sDescription" value=""><input type="checkbox" name="_bIsArchived" value="1" checked><input type="hidden" name="_idFileRow" value="6"></li>',
};
const filledWith = (rows: Record<string, string>) => {
  const page = open();
  for (const [id, html] of Object.entries(rows)) page.querySelector(`[id="${nameOf(id)}_UploadedFiles"]`)!.innerHTML = html;
  return page;
};
const listOf = (copy: FormCopy, id: string) => part(copy, id).sends.find(([name]) => name === nameOf(id))![1];

test('the lists of pictures and files are made without a click on the button that sends', () => {
  const page = filledWith(ROWS);
  let clicks = 0;
  page.querySelector('.Submit button')!.addEventListener('click', () => clicks++);
  const copy = readCopy(page);
  expect(clicks).toBe(0);
  expect(JSON.parse(listOf(copy, 'Screenshots'))).toEqual([
    { name: '_sCaption', value: 'The "first" <level>' }, { name: '_sTicketId', value: 't1' }, { name: '_sCaption', value: '' }, { name: '_sTicketId', value: 't2' },
  ]);
  expect(JSON.parse(listOf(copy, 'Files'))).toEqual([
    [{ name: '_sDescription', value: 'Main' }, { name: '_idFileRow', value: '5' }],
    [{ name: '_sDescription', value: '' }, { name: '_bIsArchived', value: '1' }, { name: '_idFileRow', value: '6' }],
  ]);
  expect(part(copy, 'Screenshots')).toMatchObject({ name: nameOf('Screenshots'), fields: [{ name: nameOf('Screenshots') }] });
  expect(sent(copy)).toEqual([...new FormData(formOf(page))]);
});

test.each([{}, ROWS])('those lists are the same as those of its own button', (rows) => {
  const clicked = filledWith(rows as Record<string, string>);
  clicked.addEventListener('submit', (event) => event.preventDefault());
  clicked.querySelector<HTMLButtonElement>('.Submit button')!.click();
  const own = new FormData(formOf(clicked));
  const copy = readCopy(filledWith(rows as Record<string, string>));
  for (const id of ['Screenshots', 'Files']) expect(listOf(copy, id)).toBe(own.get(nameOf(id)));
  expect(listOf(copy, 'Files')).not.toBe('');
});

test('a part we do not know and a stray "<" change nothing for the others', () => {
  const before = readCopy(open());
  const copy = readCopy(open((html) => html
    .replace('<fieldset id="Version"', '<fieldset id="NewThing" class="OptionalInput"><legend><span class="Title">New < thing</span></legend><div class="InputHelp">1 < 2 & so on</div><input type="number" name="brand-new" value="3"></fieldset>$&')
    .replace('Summer Jam', 'Summer < Jam')));
  expect(part(copy, 'NewThing')).toMatchObject({ title: 'New < thing', about: '1 < 2 & so on', required: false, locked: false, name: 'brand-new', fields: [{ kind: 'text', value: '3' }], sends: [['brand-new', '3']] });
  expect(copy.parts.filter((one) => one.id !== 'NewThing' && one.id !== 'Jam')).toEqual(before.parts.filter((one) => one.id !== 'Jam'));
  expect(part(copy, 'Jam').fields[0]!.options[2]).toEqual(['22', 'Summer < Jam (ID: 22)']);
  expect(copy.sends.map((one) => one.part).indexOf('NewThing')).toBe(copy.sends.map((one) => one.part).indexOf('Version') - 1);
});
