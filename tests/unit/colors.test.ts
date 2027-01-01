import { expect, test } from 'vitest';
import { toColors } from '../../src/style/colors';
import { skeleton } from '../../src/style/skeleton';
import { startsOn } from '../../src/style/worn';

test('only names and colours that cannot be anything else are kept', () => {
  expect(toColors({ BodyBackground: '#fff', LinkColor: 'red', 'Nav-Pane2': 'rgb(1, 2, 3)', Other: 'hsla(20deg, 10%, 5%, .5)', Long: '#11223344' })).toEqual({
    BodyBackground: '#fff',
    LinkColor: 'red',
    'Nav-Pane2': 'rgb(1, 2, 3)',
    Other: 'hsla(20deg, 10%, 5%, .5)',
    Long: '#11223344',
  });
  expect(toColors({ 'x;}body{': 'red', A: 'var(--a)', B: 'url(https://x)', C: 'red;color:blue', D: 5, E: '', F: 'rgb(var(--a))', G: null })).toEqual({});
});

test.each([null, undefined, 'red', 5, [], ['red']])('%o has no colours', (value) => expect(toColors(value)).toEqual({}));

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

test.each(['Studio', 'Club'] as const)('the copy of a %s is built like one', (kind) => {
  const page = parse(skeleton([], kind));
  expect(page.documentElement.id).toBe(`${kind}_Profile`);
  expect(page.documentElement.className).toBe(`${kind} Profile GuestUser`);
  expect(page.querySelector('#MainContentWrapper')!.firstElementChild!.id).toBe('Headline');
  expect(page.querySelector('.MemberProfileModule')).toBeNull();
  for (const place of ['h1', '#CoreStatsModule h2', '#CoreStatsModule .Content p', '#SubFeedModule .Content a', '#ContentGrid']) expect(page.querySelector(place)).not.toBeNull();
});

test('the copy of a member is built like one', () => {
  const page = parse(skeleton([], 'Member'));
  expect(page.documentElement.id).toBe('Member_Profile');
  expect(page.querySelector('#MainContent #Headline')).toBeNull();
  expect(page.querySelectorAll('.MemberProfileModule')).toHaveLength(3);
});

test('turning styles off on GameBanana does not count for colours alone', () => {
  expect(startsOn('https://files.gamebanana.com/a.css', true)).toBe(true);
  expect(startsOn('https://files.gamebanana.com/a.css', false)).toBe(false);
  expect(startsOn('', false)).toBe(true);
});
