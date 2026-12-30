import { beforeEach, expect, test } from 'vitest';
import { decideMode, fallBackOnce, leaveOriginal, originalHref, parseView, showOriginal, viewHref } from '../../src/mode';

const SITE = 'https://gamebanana.com';
const url = (path: string) => new URL(path, SITE);

beforeEach(() => sessionStorage.clear());

test.each([
  ['/?bgbui=settings', { name: 'settings', section: 'account' }],
  ['/?bgbui=settings/privacy', { name: 'settings', section: 'privacy' }],
  ['/?bgbui=settings/other', { name: 'settings', section: 'other' }],
  ['/?bgbui=settings/nonsense', { name: 'settings', section: 'account' }],
  ['/members/settings/1000001', { name: 'settings', section: 'account' }],
  ['/?bgbui=all', { name: 'all' }],
])('%s is our view', (path, view) => expect(parseView(url(path))).toEqual(view));

test.each(['/', '/mods/123', '/members/settings/identity/1000001', '/?bgbui=nonsense', '/?bgbui=toString', '/mods?bgbui=settings'])(
  '%s is not ours',
  (path) => expect(parseView(url(path))).toBeNull(),
);

test('view addresses are readable', () => {
  expect(viewHref({ name: 'settings', section: 'privacy' })).toBe(`${SITE}/?bgbui=settings/privacy`);
  expect(viewHref({ name: 'people' })).toBe(`${SITE}/?bgbui=people`);
});

test('original lasts until it is left', () => {
  showOriginal(sessionStorage);
  expect(decideMode(url('/mods'), sessionStorage)).toEqual({ kind: 'original', failed: false });
  expect(decideMode(url('/?bgbui=settings'), sessionStorage)).toEqual({ kind: 'original', failed: false });
  leaveOriginal(sessionStorage);
  expect(decideMode(url('/mods'), sessionStorage)).toEqual({ kind: 'framed' });
});

test('a fallback counts for one load of one page', () => {
  fallBackOnce(`${SITE}/members/settings/1000001`, sessionStorage);
  expect(decideMode(url('/mods'), sessionStorage)).toEqual({ kind: 'framed' });
  expect(decideMode(url('/members/settings/1000001'), sessionStorage)).toEqual({ kind: 'original', failed: true });
  expect(decideMode(url('/members/settings/1000001'), sessionStorage).kind).toBe('replaced');
});

test('storage that is blocked counts as no flags', () => {
  const blocked = { getItem: () => { throw new Error('denied'); } } as unknown as Storage;
  expect(decideMode(url('/mods'), blocked)).toEqual({ kind: 'framed' });
});

test('each view has an original', () => {
  const member = { id: 1000001 };
  const guest = { id: null };
  expect(originalHref(url('/?bgbui=people'), member)).toBe(`${SITE}/members/settings/1000001`);
  expect(originalHref(url('/?bgbui=all'), member)).toBe(`${SITE}/`);
  expect(originalHref(url('/?bgbui=settings'), guest)).toBe(`${SITE}/members/account/login`);
  expect(originalHref(url('/?bgbui=settings'), null)).toBe(`${SITE}/`);
  expect(originalHref(url('/members/settings/1000001'), null)).toBe(`${SITE}/members/settings/1000001`);
  expect(originalHref(url('/mods/123'), null)).toBe(`${SITE}/mods/123`);
});
