import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ALL_PAGES, BROWSE } from '../../src/nav/links';

const SITE = 'https://gamebanana.com';
const inventory = readFileSync('docs/gamebanana-navigation.md', 'utf8');
const section = (title: string) => inventory.split(`\n## ${title}\n`)[1]!.split('\n## ')[0]!;

test('browse is short', () =>
  expect(BROWSE.map((l) => l.name)).toEqual([
    'Mods',
    'Games',
    'Discussions',
    'Ideas',
    'Wikis',
    'Clubs',
    'Studios',
    'Members',
  ]));

test('no link from the menu or footer is lost', () => {
  const listed = [...`${section('Hamburger menu')}${section('Footer')}`.matchAll(/`([^`]+)`/g)].map((m) => m[1]!);
  const elsewhere = ['/add', '/blogs/{latest}', '/members/public/leaderboards/'];
  const boards = 'https://gamebanana.com/members/public/leaderboards/';
  const wanted = listed
    .filter((path) => !elsewhere.includes(path))
    .map((path) => (path.startsWith('#') ? `${SITE}/${path}` : new URL(path, boards).href));
  expect(wanted.length).toBeGreaterThan(45);

  const links = ALL_PAGES.flatMap((group) => group.links.map((l) => l.href));
  expect(wanted.filter((href) => !links.includes(href))).toEqual([]);
  expect(new Set(links).size).toBe(links.length);
});

test('links to other sites are marked', () => {
  for (const { href, external } of ALL_PAGES.flatMap((group) => group.links)) {
    expect([href, external ?? false]).toEqual([href, !href.startsWith(SITE)]);
  }
  expect(ALL_PAGES.find((g) => g.title === 'Follow GameBanana')!.links.map((l) => l.name)).toEqual([
    'Discord',
    'Steam',
    'Bluesky',
    'Twitter',
    'YouTube',
    'Facebook',
  ]);
});
