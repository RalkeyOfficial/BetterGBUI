import { expect, test } from 'vitest';
import { contrast, over, parseColor, type Rgba } from '../../src/style/color';
import { toDress } from '../../src/style/dress';
import type { Measured, Values } from '../../src/style/measure';
import styles from '../fixtures/styles.json';

const all = Object.entries(styles) as unknown as [string, Measured][];
const like = (name: keyof typeof styles): Measured => structuredClone(styles[name]) as unknown as Measured;
const on = (one: string, two: string): number => contrast(parseColor(one), parseColor(two));

const PATTERN = 'url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAA=")';
const bare: Values = {
  ...{ backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', backgroundSize: 'auto', backgroundPosition: '0% 0%', backgroundRepeat: 'repeat' },
  ...{ color: 'rgb(226, 226, 226)', fontFamily: '"Open Sans", sans-serif', textTransform: 'none', textShadow: 'none' },
  ...{ borderTopWidth: '0px', borderTopStyle: 'none', borderTopColor: 'rgb(226, 226, 226)', borderTopLeftRadius: '0px', boxShadow: 'none' },
};
/** GameBanana's page without a style of a member. */
function own(change: Partial<Record<keyof Measured, Values>> = {}): Measured {
  const grid = { ...bare, backgroundColor: 'rgb(21, 29, 35)', backgroundImage: PATTERN };
  const look: Measured = {
    ...{ html: bare, body: { ...bare, backgroundColor: 'rgb(19, 26, 32)', backgroundImage: PATTERN }, head: bare, h1: bare, h2: bare },
    ...{ module: bare, content: bare, link: { ...bare, color: 'rgb(255, 224, 51)' }, text: bare },
    wrap: [bare, bare, grid, bare, bare, bare],
  };
  for (const [part, values] of Object.entries(change)) Object.assign(look, { [part]: { ...(look[part as 'body'] as Values), ...values } });
  return look;
}

test.each(all)('everything can be read with %s', (_name, measured) => {
  const { vars, ground } = toDress(measured)!;
  expect(on(vars['--text']!, ground)).toBeGreaterThanOrEqual(7);
  for (const name of ['--muted', '--accent', '--name', '--danger', '--red', '--green', '--blue', '--orange', '--purple']) expect(on(vars[name]!, ground), name).toBeGreaterThanOrEqual(4.5);
  expect(on(vars['--heading']!, vars['--heading-bar'] ?? ground)).toBeGreaterThanOrEqual(4.5);
  expect(on(vars['--on-accent']!, vars['--accent']!)).toBeGreaterThanOrEqual(4.5);
});

test.each(all)('frames, corners and see-through boxes stay within bounds with %s', (_name, measured) => {
  const { vars, pictured } = toDress(measured)!;
  expect(parseFloat(vars['--frame']!)).toBeLessThanOrEqual(5);
  expect(parseFloat(vars['--corner']!)).toBeLessThanOrEqual(18);
  expect(parseColor(vars['--panel']!)[3]).toBeGreaterThanOrEqual(pictured ? 0.86 : 1);
  expect(parseColor(vars['--bg']!)[3]).toBe(1);
});

test('the same for wild numbers', () => {
  const { vars } = toDress(own({ module: { borderTopWidth: '90px', borderTopStyle: 'solid', borderTopColor: 'rgb(255, 0, 0)', borderTopLeftRadius: '400px 20px' } }))!;
  expect(vars['--frame']).toBe('5px solid rgb(255 0 0)');
  expect(vars['--corner']).toBe('18px');
});

test('on a box of a middle grey the better of black and white is used', () => {
  const grey = toDress(own({ content: { backgroundColor: 'rgb(118, 118, 118)' } }))!;
  const text = parseColor(grey.vars['--text']!);
  const best = Math.max(...([[0, 0, 0, 1], [255, 255, 255, 1]] as Rgba[]).map((c) => contrast(c, parseColor(grey.ground))));
  expect(contrast(text, parseColor(grey.ground))).toBeCloseTo(best);
  expect(best).toBeGreaterThan(4.5);
});

test("GameBanana's own look is nothing to put on", () => {
  expect(toDress(own())).toBeNull();
  expect(toDress(own({ link: { color: 'rgb(10, 200, 10)' } }))).not.toBeNull();
  expect(toDress(own({ h2: { fontFamily: 'Halo' } }))).not.toBeNull();
  expect(toDress(own({ content: { backgroundColor: 'rgb(90, 0, 0)' } }))).not.toBeNull();
  expect(toDress(own({ head: { backgroundImage: 'url("https://pictures.example/a.png")' } }))).not.toBeNull();
});

test('thick frames', () => {
  const { vars, light, pictured, page, bar, banner } = toDress(like('thick bright frames'))!;
  expect(vars).toMatchObject({ '--frame': '5px solid rgb(46 245 254)', '--corner': '15px', '--heading-case': 'lowercase' });
  expect(vars['--heading-font']).toBe('"Their Halo", "Halo", Geist, system-ui, sans-serif');
  expect([light, pictured, bar, banner]).toEqual([false, true, false, null]);
  expect(page.image).toMatch(/^url\("https:\/\/files\.gamebanana\.com\/\d+\.png"\), none$/);
});

test('a light box with a bar behind its titles', () => {
  const dress = toDress(like('light with a bar behind titles'))!;
  expect(dress).toMatchObject({ light: true, bar: true, pictured: false, ground: 'rgb(255 255 255)' });
  expect(dress.vars['--heading-bar']).toBe('rgb(0 0 128)');
});

test('a picture behind the name becomes a banner', () => {
  expect(toDress(like('a banner and patterns'))!.banner!.image).toMatch(/^url\("https:/);
});

test('a font cannot bring anything but its name', () => {
  const { vars } = toDress(own({ h1: { fontFamily: String.raw`"a\"; color: red", Fine, url(x), monospace` } }))!;
  expect(vars['--name-font']).toBe('"Their Fine", "Fine", Geist, system-ui, sans-serif');
});

test('what is behind a see-through box counts for its text', () => {
  const { ground } = toDress(like('dark text on a see-through box'))!;
  expect(parseColor(ground)[3]).toBe(1);
  expect(over(parseColor(ground), [0, 0, 0, 1]).slice(0, 3)).toEqual(parseColor(ground).slice(0, 3));
});

test("GameBanana's own font is not one of theirs", () => {
  expect(toDress(like('plain colours'))!.vars['--name-font']).toBe('Geist, system-ui, sans-serif');
});

test('text and quiet text can be read on buttons and labels too, on a box of any grey', () => {
  for (let grey = 0; grey <= 255; grey += 5) {
    const { vars, ground } = toDress(own({ module: { backgroundColor: `rgb(${grey}, ${grey}, ${grey})` } }))!;
    for (const under of ['--raised', '--hover', '--over', '--sunk']) expect(on(vars['--text']!, vars[under]!), `${grey} ${under}`).toBeGreaterThanOrEqual(4.5);
    for (const under of [ground, vars['--raised']!]) expect(on(vars['--muted']!, under), `${grey} muted`).toBeGreaterThanOrEqual(4.5);
  }
});
