import { reactive } from 'vue';
import { expect, test } from 'vitest';
import { HEADS, others, readPeople, setWho } from '../../src/form/credits';
import { emptyValues, type Heading, type Person, type PostValues } from '../../src/form/values';

const ME = { id: 1000001, name: 'Sam' };
let made = 0;
const person = (name: string, more: Partial<Person> = {}): Person => ({ id: `p${++made}`, name, role: '', url: '', member: 0, me: false, ...more });
const me = (role = '') => person('Sam', { role, member: ME.id, me: true });
const heading = (name: string, ...people: Person[]): Heading => ({ id: `h${++made}`, name, people });
const valuesWith = (...credits: Heading[]): PostValues => reactive({ ...emptyValues(), credits });
/** Each heading with its people, as "name: role". */
const shown = ({ credits }: PostValues) => credits.map((one) => [one.name, ...one.people.map(({ name, role }) => (role ? `${name}: ${role}` : name))]);

test('the headings are those of the mockup', () => {
  expect(HEADS.map(([name]) => name)).toEqual(['Key Authors', 'Original Authors', 'Contributors', 'Included Work', 'Special Thanks']);
  expect(HEADS.every(([, about]) => about)).toBe(true);
});

test('who made it puts the user in or out', () => {
  const values = valuesWith();
  setWho(values, 'me', ME);
  expect(values.who).toBe('me');
  expect(values.credits).toEqual([{ id: expect.any(String), name: 'Key Authors', people: [{ id: expect.any(String), name: 'Sam', role: '', url: '', member: 1000001, me: true }] }]);
  setWho(values, 'us', ME);
  expect(shown(values)).toEqual([['Key Authors', 'Sam', '']]);
  setWho(values, 'them', ME);
  expect(values.who).toBe('them');
  expect(shown(values)).toEqual([['Key Authors', '']]);
  setWho(values, 'us', ME);
  setWho(values, 'me', ME);
  expect(shown(values)).toEqual([['Key Authors', 'Sam']]);
  const ids = values.credits.flatMap((one) => [one.id, ...one.people.map((each) => each.id)]);
  expect(new Set(ids).size).toBe(ids.length);
});

test('another answer keeps what was typed, and the order', () => {
  const values = valuesWith(heading('Key Authors', person('Ann', { role: 'Models' }), me('Code')), heading('Special Thanks', person('Bo')));
  for (const who of ['me', 'us', 'me'] as const) {
    setWho(values, who, ME);
    expect(shown(values)).toEqual([['Key Authors', 'Ann: Models', 'Sam: Code'], ['Special Thanks', 'Bo']]);
  }
  setWho(values, 'them', ME);
  expect(shown(values)).toEqual([['Key Authors', 'Ann: Models'], ['Special Thanks', 'Bo']]);
});

test('only rows without anything in them go away', () => {
  const values = valuesWith(heading('Key Authors', me(), person(''), person('', { role: 'Sound' }), person(' '), person('', { url: 'https://a.example' })));
  setWho(values, 'me', ME);
  expect(values.credits[0]!.people.map(({ name, role, url }) => name + role + url)).toEqual(['Sam', 'Sound', 'https://a.example']);
});

test('the user comes to the Key Authors from another heading, with what they made', () => {
  const values = valuesWith(heading('Contributors', person('Ann'), me('Code')), heading(' Key Authors ', person('Bo')));
  setWho(values, 'us', ME);
  expect(shown(values)).toEqual([['Contributors', 'Ann'], [' Key Authors ', 'Sam: Code', 'Bo']]);
});

test('a user who was found as a member is not there twice', () => {
  const values = valuesWith(heading('Key Authors', person('sam', { member: ME.id, role: 'Code' })), heading('Included Work', person('Bo')));
  setWho(values, 'me', ME);
  expect(shown(values)).toEqual([['Key Authors', 'Sam: Code'], ['Included Work', 'Bo']]);
  expect(values.credits[0]!.people[0]!.me).toBe(true);
  values.credits[0]!.people[0]!.me = false;
  setWho(values, 'them', ME);
  expect(shown(values)).toEqual([['Key Authors', ''], ['Included Work', 'Bo']]);
});

test('without Key Authors they come first, unless the user gave that heading a name of their own', () => {
  const values = valuesWith(heading('Included Work', person('Bo')));
  setWho(values, 'me', ME);
  expect(shown(values)).toEqual([['Key Authors', 'Sam'], ['Included Work', 'Bo']]);
  values.credits[0]!.name = 'The team';
  setWho(values, 'us', ME);
  expect(shown(values)).toEqual([['The team', 'Sam', ''], ['Included Work', 'Bo']]);
  const helper = valuesWith(heading('Contributors', me('Code')));
  setWho(helper, 'me', ME);
  expect(shown(helper)).toEqual([['Key Authors', 'Sam: Code'], ['Contributors']]);
});

test('whose work is in it', () => {
  const values = valuesWith(
    heading('Key Authors', me()),
    heading(' Original Authors ', person(' Ann '), person(''), person('', { role: 'Icons' })),
    heading('Included Work', person('Bo', { role: 'Sound' }), person('Ann', { role: 'Font' })),
    heading('Special Thanks', person('Cy')),
  );
  expect(others(values)).toEqual(['Ann', 'Bo']);
  expect(others(emptyValues())).toEqual([]);
});

const read = (text: string) => readPeople(text).map(({ name, role, url }) => [name, role, url]);

test.each([
  // As the page asks for it.
  ['Igor Pavlov, 7-Zip, https://www.7-zip.org', 'Igor Pavlov', '7-Zip', 'https://www.7-zip.org'],
  ['Ann', 'Ann', '', ''],
  ['Ann,Textures', 'Ann', 'Textures', ''],
  ['Ann,https://ann.example/a?b=c,Textures', 'Ann', 'Textures', 'https://ann.example/a?b=c'],
  ['Ann; Textures; https://ann.example', 'Ann', 'Textures', 'https://ann.example'],
  ['Ann\tTextures\thttps://ann.example', 'Ann', 'Textures', 'https://ann.example'],
  ['Ann\t\thttps://ann.example', 'Ann', '', 'https://ann.example'],
  ['Ann\tTextures\tIcons', 'Ann', 'Textures, Icons', ''],
  ['Ann - Textures', 'Ann', 'Textures', ''],
  ['Ann – Textures', 'Ann', 'Textures', ''],
  ['Ann — Textures', 'Ann', 'Textures', ''],
  ['Ann—Textures', 'Ann', 'Textures', ''],
  // Commas and dashes that belong to the text.
  ['Jean-Luc', 'Jean-Luc', '', ''],
  ['Jean-Luc, hand-made textures', 'Jean-Luc', 'hand-made textures', ''],
  ['Jean-Luc - hand-made', 'Jean-Luc', 'hand-made', ''],
  ['Ann - models, textures - and icons', 'Ann', 'models, textures - and icons', ''],
  ['Doe, Jane\tTextures', 'Doe, Jane', 'Textures', ''],
  ['Doe, Jane; Textures', 'Doe, Jane', 'Textures', ''],
  ['Doe, Jane - Textures', 'Doe, Jane', 'Textures', ''],
  // Links anywhere.
  ['https://ann.example Ann, Textures', 'Ann', 'Textures', 'https://ann.example'],
  ['https://ann.example, Ann, Textures', 'Ann', 'Textures', 'https://ann.example'],
  ['https://ann.example\tAnn\tTextures', 'Ann', 'Textures', 'https://ann.example'],
  ['https://ann.example - Ann - Textures', 'Ann', 'Textures', 'https://ann.example'],
  ['Ann, https://ann.example, Textures, icons', 'Ann', 'Textures, icons', 'https://ann.example'],
  ['Ann (https://ann.example) - Textures', 'Ann', 'Textures', 'https://ann.example'],
  ['Ann - https://ann.example - Textures', 'Ann', 'Textures', 'https://ann.example'],
  ['Ann https://ann.example Textures', 'Ann', 'Textures', 'https://ann.example'],
  ['Ann: https://ann.example.', 'Ann', '', 'https://ann.example'],
  ['Ann <https://ann.example/a_(b)>', 'Ann', '', 'https://ann.example/a_(b)'],
  ['Ann (https://ann.example/a_(b)), Textures', 'Ann', 'Textures', 'https://ann.example/a_(b)'],
  ['Ann ( https://ann.example ) icons', 'Ann', 'icons', 'https://ann.example'],
  ['Ann, https://', 'Ann', 'https://', ''],
  ['[Ann](https://ann.example) - Textures', 'Ann', 'Textures', 'https://ann.example'],
  ['Ann, www.ann.example', 'Ann', '', 'https://www.ann.example'],
  ['Ann, github.com/ann', 'Ann', '', 'https://github.com/ann'],
  ['Ann, Textures, https://a.example, https://b.example', 'Ann', 'Textures, https://b.example', 'https://a.example'],
  ['https://ann.example', 'https://ann.example', '', 'https://ann.example'],
  ['Ann, Paint.NET', 'Ann', 'Paint.NET', ''],
  // Bullets.
  ['- Ann, Textures', 'Ann', 'Textures', ''],
  ['  * Ann - Textures', 'Ann', 'Textures', ''],
  ['•Ann', 'Ann', '', ''],
  ['-Ann, Textures', 'Ann', 'Textures', ''],
  ['-Ann-, Textures', '-Ann-', 'Textures', ''],
  ['2. Ann', 'Ann', '', ''],
  ['10) Ann; Textures', 'Ann', 'Textures', ''],
  ['7-Zip', '7-Zip', '', ''],
  ['3D Ann', '3D Ann', '', ''],
  // Japanese.
  ['試作さん、テクスチャ、https://a.example/作品', '試作さん', 'テクスチャ', 'https://a.example/作品'],
  ['・サーバー　－　音', 'サーバー', '音', ''],
  ['試作さん，音', '試作さん', '音', ''],
  // Not clear, so nothing is taken apart.
  ['Textures: Ann and Bo', 'Textures: Ann and Bo', '', ''],
  ['Ann <3 (the best)', 'Ann <3 (the best)', '', ''],
  [', Textures', 'Textures', '', ''],
  ['Ann, ', 'Ann', '', ''],
])('"%s"', (line, name, role, url) => {
  expect(read(line)).toEqual([[name, role, url]]);
});

test('a list of people, one on each line', () => {
  const people = readPeople('\uFEFF- Ann, Textures\r\n\r\n---\r\n  \t\r\n- Bo\rCy\n');
  expect(people).toEqual([
    { id: expect.any(String), name: 'Ann', role: 'Textures', url: '', member: 0, me: false },
    { id: expect.any(String), name: 'Bo', role: '', url: '', member: 0, me: false },
    { id: expect.any(String), name: 'Cy', role: '', url: '', member: 0, me: false },
  ]);
  expect(new Set(people.map((one) => one.id)).size).toBe(3);
  expect(readPeople(' \n')).toEqual([]);
});

test('what stands between name and work on every line is what counts', () => {
  expect(read('Doe, Jane - Textures\nAnn - Models, icons')).toEqual([['Doe, Jane', 'Textures', ''], ['Ann', 'Models, icons', '']]);
  // Otherwise it is the first on each line.
  expect(read('Igor Pavlov, 7-Zip - to open files\nAnn - Models, icons\nBo, Sound')).toEqual([['Igor Pavlov', '7-Zip - to open files', ''], ['Ann', 'Models, icons', ''], ['Bo', 'Sound', '']]);
  expect(read('Ann, Models; icons\nBo, Sound')).toEqual([['Ann', 'Models; icons', ''], ['Bo', 'Sound', '']]);
});

test('a very long line does not hold up the page', () => {
  const before = performance.now();
  for (const part of [' ', '-', ', ', ' - ', '(', ')', 'a.', '[a](', 'https://a.example) ']) readPeople(`Ann ${part.repeat(2_000)} x`);
  expect(performance.now() - before).toBeLessThan(1_000);
});
