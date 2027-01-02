import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { Key } from 'selenium-webdriver';
import { LEAST } from '../fixtures/filled.ts';
import { nameOf } from '../fixtures/forms.ts';
import { ME } from '../fixtures/posts.ts';
import { startServer } from '../fixtures/server.ts';
import { begin, forget } from './files.mjs';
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
beforeEach(() => site.reset());
afterEach(async () => {
  await ff.open('/apps/123');
  await forget(ff.driver);
});

const inForm = (selector) => ff.inShadow('bgbui-view', selector);
const until = (act, what, ...given) => ff.driver.wait(() => ff.driver.executeScript(act, ...given).catch(() => null), 5000, what);
/** A button with this text, or this name for who cannot see it. */
const button = (within, name) =>
  until((w, n) => [...document.querySelector('bgbui-view').shadowRoot.querySelectorAll(`${w} button`)].find((one) => (one.ariaLabel ?? one.textContent).trim().startsWith(n)) ?? null, `${name} did not appear`, within, name);
/** In the middle of the screen, because the buttons at the bottom lie over the page. */
async function click(one) {
  await ff.driver.executeScript((el) => el.scrollIntoView({ block: 'center' }), one);
  await one.click();
}
const row = (name) => `.add-crew > [aria-label="${name}"]`;
const person = (id, name, more = {}) => ({ id, name, role: '', url: '', member: 0, me: false, ...more });
const SAM = person('p', 'Sam', { member: ME, me: true });
/** Every heading with its people, as they are on screen. */
const shown = () => ff.driver.executeScript(() => [...document.querySelector('bgbui-view').shadowRoot.querySelectorAll('.add-heads > section')].map((one) => [one.ariaLabel, ...[...one.querySelectorAll('.add-crew > li')].map((each) => each.ariaLabel)]));

/** Posts what is on screen, and gives what GameBanana got for a part. */
async function post() {
  await ff.driver.executeScript(() => document.dispatchEvent(new Event('bgbui:test-post')));
  assert.equal(JSON.parse(await until(() => document.documentElement.dataset.testSent ?? null, 'nothing came of it')).is, 'posted');
  const { entries } = site.posted.at(-1);
  return (id) => entries.flatMap(([name, value]) => (name.startsWith(nameOf(id)) ? [[name.slice(nameOf(id).length), value]] : []));
}
const group = (at, name, ...people) => [
  [`[${at}][group_name]`, name],
  ...people.flatMap(([id, name, url, role]) => [[`[${at}][author_userids][]`, id], [`[${at}][author_names][]`, name], [`[${at}][author_offsite_urls][]`, url], [`[${at}][author_roles][]`, role]]),
];

test('the credits of a whole post and the long text of a license arrive as they were filled in', async () => {
  site.set('/responders/us', { body: JSON.stringify([[501, 'Mika'], [502, 'MikaRigs &lt;3']]) });
  await begin(ff, { ...LEAST, who: '', others: '', credits: [] });
  await ff.open('/mods/add?gameid=3&draft=aaaaaaaa#credits');
  await (await inForm('.add-three input[value="us"]')).sendKeys(Key.SPACE);
  await (await inForm(`${row('yourself')} .add-person-role`)).sendKeys('Code');
  await (await inForm(`${row('this line')} [aria-label="Name"]`)).sendKeys('mika');
  await click(await inForm('.add-crew [role=option]:nth-child(2)'));
  await inForm('.add-profile[href$="/members/502"]');

  // With the mouse, as that is what moves the focus on.
  await click(await inForm('.add-sub ~ .upd-cards input[value="yes"]'));
  await until(() => document.querySelector('bgbui-view').shadowRoot.activeElement?.closest('section')?.ariaLabel === 'Included Work', 'the new name did not get the focus');
  await (await inForm(`${row('this line')} [aria-label="Name"]`)).sendKeys('Ivo <b>Perl</b>', Key.TAB, '9-Zip', Key.TAB, '9zip.example/get');
  await click(await button('[aria-label="Included Work"]', 'Paste a list'));
  await (await inForm('.upd-paste textarea')).sendKeys('Blue Rabbit - Character art\ncorsair (www.corsair.example)');
  await inForm('.add-seen li:nth-child(2)');
  await click(await button('.upd-paste', 'Add them'));
  assert.deepEqual(await shown(), [['Key Authors', 'yourself', 'MikaRigs <3'], ['Included Work', 'Ivo <b>Perl</b>', 'Blue Rabbit', 'corsair']]);

  await click(await inForm('.add-steps li:nth-child(6) button'));
  await click(await inForm('select[aria-label="License"] option[value="gpl3"]'));
  await click(await inForm('.add-license-text summary'));
  await until(() => document.querySelector('bgbui-view').shadowRoot.querySelector('.add-license-text')?.textContent.includes('END OF TERMS AND CONDITIONS'), 'the text of the license did not come');
  await click(await inForm('.add-rights li:nth-child(6) input[value="no"]'));

  const sent = await post();
  assert.deepEqual(sent('WhoIsTheCreator'), [['', 'true']]);
  assert.deepEqual(sent('SubmissionAuthors'), [
    ...group(1, 'Key Authors', [String(ME), 'Sam', '', 'Code'], ['502', 'MikaRigs <3', '', '']),
    ...group(2, 'Included Work', ['', 'Ivo <b>Perl</b>', 'https://9zip.example/get', '9-Zip'], ['', 'Blue Rabbit', '', 'Character art'], ['', 'corsair', 'https://www.corsair.example', '']),
  ]);
  const [[, text]] = sent('License');
  assert.match(text, /^<p>GNU GENERAL PUBLIC LICENSE<br>/);
  assert.ok(text.length > 34_000 && text.includes('END OF TERMS AND CONDITIONS'));
  assert.deepEqual(sent('LicenseChecklist').map(([, value]) => value), ['true', 'yes', 'only_if_same', 'only_if_same', 'only_if_same', 'only_if_same', 'no', 'yes']);
});

test('people are dragged with the mouse, also to another heading', async () => {
  await begin(ff, { ...LEAST, credits: [{ id: 'h', name: 'Key Authors', people: [SAM, person('a', 'Ann'), person('b', 'Bo')] }, { id: 'i', name: 'Contributors', people: [person('c', 'Cy'), person('d', 'Di')] }] });
  await ff.open('/mods/add?gameid=3&draft=aaaaaaaa#credits');
  /** Firefox begins and ends the dragging itself. Its remote control only tells `bgbui-view` what the mouse is over, and never that it was let go, so the test does that. */
  const drag = async (name, over) => {
    const to = await inForm(`${row(over)} .add-person-role`);
    await ff.driver.executeScript((one) => one.scrollIntoView({ block: 'center' }), to);
    await ff.driver.actions().move({ origin: await inForm(`${row(name)} .add-grip`) }).press().move({ origin: to, duration: 100 }).perform();
    await inForm(`${row(name)}.add-dragged`);
    const isTaken = await ff.driver.executeScript((one) => {
      const tell = (type) => !one.dispatchEvent(new DragEvent(type, { bubbles: true, composed: true, cancelable: true }));
      return tell('dragover') && tell('drop');
    }, to);
    assert.ok(isTaken);
    await ff.driver.actions().release().move({ x: 5, y: 300 }).perform();
    await until(() => !document.querySelector('bgbui-view').shadowRoot.querySelector('.add-dragged'), 'something still counts as dragged');
  };
  await drag('Ann', 'Bo');
  assert.deepEqual(await shown(), [['Key Authors', 'yourself', 'Bo', 'Ann'], ['Contributors', 'Cy', 'Di']]);
  await drag('Ann', 'Cy');
  assert.deepEqual(await shown(), [['Key Authors', 'yourself', 'Bo'], ['Contributors', 'Ann', 'Cy', 'Di']]);
  // That made a new row of it, and after that another one can be dragged.
  await drag('Cy', 'Di');
  assert.deepEqual(await shown(), [['Key Authors', 'yourself', 'Bo'], ['Contributors', 'Ann', 'Di', 'Cy']]);
  const sent = await post();
  assert.deepEqual(sent('SubmissionAuthors').filter(([ending]) => /group|names/.test(ending)).map(([, value]) => value), ['Key Authors', 'Sam', 'Bo', 'Contributors', 'Ann', 'Di', 'Cy']);
});
