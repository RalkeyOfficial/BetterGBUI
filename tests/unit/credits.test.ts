import { reactive } from 'vue';
import { expect, test } from 'vitest';
import { forgetMe, HEADS, newPerson, others, readPeople, setWho } from '../../src/form/credits';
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

test('someone who goes to "Someone else made it" and back has their own rows again, where they were', () => {
  const values = valuesWith(heading('Key Authors', person('Ann'), me('Code')), heading('Special Thanks', person('Bo'), { ...me('Testing'), url: 'https://sam.example' }, person('Cy')));
  const before = JSON.stringify(values.credits);
  for (const back of ['me', 'us'] as const) {
    setWho(values, 'them', ME);
    setWho(values, 'them', ME);
    expect(shown(values)).toEqual([['Key Authors', 'Ann'], ['Special Thanks', 'Bo', 'Cy']]);
    // Nothing of it is sent or kept in the draft.
    expect(JSON.stringify(values)).not.toMatch(/Sam|Code|Testing|sam\.example/);
    setWho(values, back, ME);
    expect(JSON.stringify(values.credits)).toBe(before);
  }
});

test('what comes back finds its place among what changed meanwhile', () => {
  const values = valuesWith(heading('Key Authors', person('Ann'), person('Bo'), me('Code')), heading('Contributors', me('Testing')), heading('Included Work', person('Cy')));
  setWho(values, 'them', ME);
  values.credits[0]!.people = [newPerson({ name: 'Ann' })];
  values.credits = values.credits.filter((one) => one.name !== 'Contributors').reverse();
  setWho(values, 'us', ME);
  expect(shown(values)).toEqual([['Included Work', 'Cy'], ['Contributors', 'Sam: Testing'], ['Key Authors', 'Ann', 'Sam: Code']]);
  // Another object with the same credits, as after taking out what has no place on the form any more.
  setWho(values, 'them', ME);
  const other = reactive({ ...values });
  setWho(other, 'us', ME);
  expect(shown(other)).toEqual([['Included Work', 'Cy'], ['Contributors', 'Sam: Testing'], ['Key Authors', 'Ann', 'Sam: Code']]);
});

test('someone who put themselves under another heading comes back there, and once', () => {
  const values = valuesWith(heading('Key Authors', person('Ann')), heading('Contributors', me('Code')));
  setWho(values, 'them', ME);
  setWho(values, 'us', ME);
  expect(shown(values)).toEqual([['Key Authors', 'Ann'], ['Contributors', 'Sam: Code']]);
  // Removed by hand.
  values.credits[1]!.people = [];
  setWho(values, 'me', ME);
  expect(shown(values)).toEqual([['Key Authors', 'Sam', 'Ann'], ['Contributors']]);
});

test('nothing comes back twice, or in another post', () => {
  const values = valuesWith(heading('Key Authors', me('Code')), heading('Contributors'));
  setWho(values, 'them', ME);
  const other = valuesWith(heading('Key Authors', person('Ann')));
  setWho(other, 'us', ME);
  expect(shown(other)).toEqual([['Key Authors', 'Sam', 'Ann']]);
  values.credits[1]!.people.push(person('sam', { member: ME.id, role: 'Icons' }));
  setWho(values, 'me', ME);
  expect(shown(values)).toEqual([['Key Authors', 'Sam: Icons'], ['Contributors']]);
  setWho(values, 'us', ME);
  expect(shown(values)).toEqual([['Key Authors', 'Sam: Icons', ''], ['Contributors']]);
});

test('what comes back goes under the heading with that name, when the first one was removed', () => {
  const values = valuesWith(heading('Key Authors', me('Code')), heading('Special Thanks', person('Bo')));
  setWho(values, 'them', ME);
  values.credits.splice(0, 1);
  values.credits.push(heading(' Key Authors ', person('Ann')));
  setWho(values, 'us', ME);
  expect(shown(values)).toEqual([['Special Thanks', 'Bo'], [' Key Authors ', 'Sam: Code', 'Ann']]);
  // Headings without a name have nothing in common.
  const nameless = valuesWith(heading('Key Authors', person('Ann')), heading('', me('Code')), heading('Contributors'));
  setWho(nameless, 'them', ME);
  nameless.credits[1] = heading('', person('Bo'));
  setWho(nameless, 'us', ME);
  expect(shown(nameless)).toEqual([['Key Authors', 'Ann'], ['', 'Sam: Code'], ['', 'Bo'], ['Contributors']]);
});

test('once the user is in the credits again by hand, what was taken out is forgotten', () => {
  for (const isToldAtOnce of [false, true]) {
    const values = valuesWith(heading('Key Authors', me('Code')), heading('Contributors', person('Ann')));
    setWho(values, 'them', ME);
    values.credits[1]!.people.push(person('Sam', { member: ME.id, role: 'Icons' }));
    if (isToldAtOnce) forgetMe(values);
    else setWho(values, 'us', ME);
    for (const one of values.credits) one.people = one.people.filter(({ member }) => member !== ME.id);
    setWho(values, 'me', ME);
    expect(shown(values)).toEqual([['Key Authors', 'Sam'], ['Contributors', 'Ann']]);
  }
});

test('while the name of the user is not loaded, the one that was kept stays', () => {
  const values = valuesWith(heading('Key Authors', me('Code')), heading('Contributors', person('Old', { member: ME.id })));
  for (const who of ['us', 'them', 'me'] as const) setWho(values, who, { id: ME.id, name: '' });
  expect(shown(values)).toEqual([['Key Authors', 'Sam: Code'], ['Contributors', 'Old']]);
  setWho(values, 'us', ME);
  expect(shown(values)).toEqual([['Key Authors', 'Sam: Code', ''], ['Contributors', 'Sam']]);
});

test('without the number of the user, names typed by hand are not theirs', () => {
  const values = valuesWith(heading('Key Authors', person('Ann', { role: 'Models' }), person('Bo')));
  setWho(values, 'them', { id: 0, name: '' });
  expect(shown(values)).toEqual([['Key Authors', 'Ann: Models', 'Bo']]);
});

test('whose work is in it', () => {
  const values = valuesWith(
    heading('Key Authors', me()),
    heading(' Original Authors ', person(' Ann '), person(''), person('', { role: 'Icons' })),
    heading('Included Work', person('Bo', { role: 'Sound' }), person('Ann', { role: 'Font' })),
    heading('Special Thanks', person('Cy')),
  );
  expect(others(values, ME.id)).toEqual(['Ann', 'Bo']);
  expect(others(emptyValues(), ME.id)).toEqual([]);
  // The user is nobody else, also when they were added by hand.
  values.credits[1]!.people.push(me());
  values.credits[2]!.people.push(person('Sammy', { member: ME.id }), person('Di', { member: 7 }));
  expect(others(values, ME.id)).toEqual(['Ann', 'Bo', 'Di']);
  expect(others(valuesWith(heading('Included Work', me())), ME.id)).toEqual([]);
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
  // One line has nothing to compare with, and the page asks for a comma.
  ['Ann, Art -- more', 'Ann', 'Art -- more', ''],
  ['Ann, Art; icons', 'Ann', 'Art; icons', ''],
  ['Ann -- Art, icons', 'Ann', 'Art, icons', ''],
  ['Ann | Art | https://x.example', 'Ann', 'Art', 'https://x.example'],
  ['Ann|Art|https://x.example', 'Ann', 'Art', 'https://x.example'],
  ['| Ann | Art |', 'Ann', 'Art', ''],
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
  ['Ann (https://x.example) Textures, icons', 'Ann', 'Textures, icons', 'https://x.example'],
  ['Ann https://x.example Textures\tIcons', 'Ann', 'Textures, Icons', 'https://x.example'],
  ['Doe Jane https://x.example; Art', 'Doe Jane', 'Art', 'https://x.example'],
  ['Ann (models, textures)', 'Ann (models, textures)', '', ''],
  ['Ann (Art | Code), icons', 'Ann (Art | Code)', 'icons', ''],
  ['Ann (see, https://x.example), icons', 'Ann (see,)', 'icons', 'https://x.example'],
  ['Ann, icons from https://x.example and sounds', 'Ann', 'icons from and sounds', 'https://x.example'],
  ['Ann (site: https://x.example) - Textures', 'Ann (site:)', 'Textures', 'https://x.example'],
  ['Ann, Art, "https://x.example"', 'Ann', 'Art', 'https://x.example'],
  ["Ann 'https://x.example' Art", 'Ann', 'Art', 'https://x.example'],
  ['Ann, “https://x.example”, Art', 'Ann', 'Art', 'https://x.example'],
  ['Ann,"github.com/ann",Art', 'Ann', 'Art', 'https://github.com/ann'],
  ['Ann - github.com/ann - Art', 'Ann', 'Art', 'https://github.com/ann'],
  // Only the pair right around the link goes with it.
  ['Ann "Kitty" https://x.example "Textures"', 'Ann "Kitty"', '"Textures"', 'https://x.example'],
  ["Ann 'Kitty' https://x.example 'Textures'", "Ann 'Kitty'", "'Textures'", 'https://x.example'],
  ['Ann (models) https://x.example (textures)', 'Ann (models)', '(textures)', 'https://x.example'],
  ['Ann ("https://x.example") Art', 'Ann', 'Art', 'https://x.example'],
  ['Ann “https://x.example”.', 'Ann', '', 'https://x.example'],
  // What starts with "www." or stands alone between brackets is a link too.
  ['Ann (www.x.example)', 'Ann', '', 'https://www.x.example'],
  ['Ann (x.example/a)', 'Ann', '', 'https://x.example/a'],
  ['Ann (x.example/a_(b)) - Textures', 'Ann', 'Textures', 'https://x.example/a_(b)'],
  ['Ann ["x.example/a"], Textures', 'Ann', 'Textures', 'https://x.example/a'],
  ['Ann www.x.example', 'Ann', '', 'https://www.x.example'],
  ['Ann www.x.example/a Textures, icons', 'Ann', 'Textures, icons', 'https://www.x.example/a'],
  ['[Ann](x.example/a) - Textures', 'Ann', 'Textures', 'https://x.example/a'],
  ['[Ann](https://a.example/x_(y)) - Art', 'Ann', 'Art', 'https://a.example/x_(y)'],
  ['[Ann](a.example/x_(y)/z), Art', 'Ann', 'Art', 'https://a.example/x_(y)/z'],
  ['[Ann](www.x.example)', 'Ann', '', 'https://www.x.example'],
  ['Ann (Paint.NET)', 'Ann (Paint.NET)', '', ''],
  ['Ann (made the v2.psd/png files)', 'Ann (made the v2.psd/png files)', '', ''],
  ['Ann (github.com/ann, models)', 'Ann (github.com/ann, models)', '', ''],
  // No links.
  ['Ann, www. nice', 'Ann', 'www. nice', ''],
  ['Ann, Awww.so nice', 'Ann', 'Awww.so nice', ''],
  ['Ann, made the v2.psd/png files', 'Ann', 'made the v2.psd/png files', ''],
  ['Ann, node.js/react code', 'Ann', 'node.js/react code', ''],
  ['Ann, ftp://x.example/a', 'Ann', 'ftp://x.example/a', ''],
  ['Ann, ftp://www.x.example/a', 'Ann', 'ftp://www.x.example/a', ''],
  ['Ann, see github.com/ann', 'Ann', 'see github.com/ann', ''],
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
  expect(read('Doe, Jane; Textures\nAnn; Models')).toEqual([['Doe, Jane', 'Textures', ''], ['Ann', 'Models', '']]);
  expect(read('Doe, Jane | Textures\nAnn | Models')).toEqual([['Doe, Jane', 'Textures', ''], ['Ann', 'Models', '']]);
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
