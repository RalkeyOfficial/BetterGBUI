import type { Page } from '@playwright/test';
import type { Sent } from '../../src/form/send';
import type { PostValues } from '../../src/form/values';
import { FULL_FORM, FULL_SENT, LEAST, LEAST_SENT, UPLOADS } from '../fixtures/filled.ts';
import { nameOf, textForm } from '../fixtures/forms.ts';
import { ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, quiet, SITE, test } from './extension';

/** Lets the extension send these values on one of our own pages, and gives what came of it. */
async function send(page: Page, values: PostValues, change = () => {}): Promise<Sent> {
  await page.goto('/games', { waitUntil: 'commit' });
  await expect(page.locator('bgbui-view').getByRole('heading').first()).toBeVisible();
  change();
  await page.evaluate((given) => {
    document.documentElement.dataset.testSend = given;
    document.dispatchEvent(new Event('bgbui:test-send'));
  }, JSON.stringify({ account: ME, values, uploads: UPLOADS }));
  await page.waitForFunction(() => document.documentElement.dataset.testSent);
  return page.evaluate(() => JSON.parse(document.documentElement.dataset.testSent!));
}
const sends = (server: FakeSite) => server.count('/mods/add', 'POST');

test('a whole form arrives once, with every entry as GameBanana expects it', async ({ page, server }) => {
  expect(await send(page, FULL_FORM)).toEqual({ is: 'posted', id: 900001 });
  const [{ entries, game }] = server.posted as [(typeof server.posted)[0]];
  expect(entries.slice(0, -1)).toEqual(FULL_SENT);
  expect(entries.at(-1)![0]).toBe('FormName');
  expect(game).toBe(19567);
  await quiet(server);
  expect([sends(server), server.posted.length, server.count('/mods/900001'), server.count('/mods/900001', 'POST')]).toEqual([1, 1, 1, 0]);
  expect(server.hits.find((hit) => hit.method === 'POST')).toMatchObject({ path: '/mods/add', query: '?gameid=19567', loggedIn: true, headers: { origin: SITE, referer: `${SITE}/games` } });
});

test('what was not filled in goes as the form has it', async ({ page, server }) => {
  expect(await send(page, LEAST)).toEqual({ is: 'posted', id: 900001 });
  expect(server.posted[0]!.entries.slice(0, -1)).toEqual(LEAST_SENT);
});

test('a text of the form keeps the empty line it starts with', async ({ page, server }) => {
  server.set('/mods/add', (_, method) => (method === 'GET' ? { body: textForm() } : undefined));
  await send(page, { ...LEAST, body: '' });
  await quiet(server);
  const sent = server.hits.find((hit) => hit.method === 'POST' && hit.path === '/mods/add')!;
  expect(new URLSearchParams(sent.body).get(nameOf('Article'))).toBe('\r\nAfter an empty line');
});

test('what GameBanana refuses says why at each part, and nothing is posted', async ({ page, server }) => {
  const sent = await send(page, { ...LEAST, title: '', files: [], ai: { code: 'no' } });
  expect(sent).toEqual({ is: 'refused', parts: { Name: 'Field was blank', Files: 'At least 1 file is required', AiUsage: 'Please select an AI usage level for every mod area.' }, rest: [] });
  await quiet(server);
  expect([sends(server), server.posted]).toEqual([1, []]);
});

test('a connection that keeps breaking is unclear, and there is one post at most', async ({ page, server }) => {
  server.set('/mods/add', (_, method) => (method === 'POST' ? { drop: true } : undefined));
  expect(await send(page, LEAST)).toEqual({ is: 'unclear', said: '' });
  await quiet(server);
  expect(server.posted).toHaveLength(1);
});

test('a post is never called refused when only its answer got lost and the browser sent it again', async ({ page, server }) => {
  let times = 0;
  server.set('/mods/add', (_, method) => (method === 'POST' && ++times === 1 ? { drop: true } : undefined));
  expect(await send(page, LEAST)).toEqual({ is: 'unclear', said: 'Woops - something went wrong. Please check the form' });
  await quiet(server);
  // The second one is from the browser itself.
  expect([sends(server), server.posted.length]).toEqual([2, 1]);
});

test('an error of GameBanana is unclear, and nothing is sent again', async ({ page, server }) => {
  server.set('/mods/add', (_, method) => (method === 'POST' ? { status: 500, body: 'Oops' } : undefined));
  expect(await send(page, LEAST)).toEqual({ is: 'unclear', said: '' });
  await quiet(server);
  expect(sends(server)).toBe(1);
});

test('a login that is gone by then stops it before anything is sent', async ({ page, server }) => {
  expect(await send(page, LEAST, () => asGuest(server))).toEqual({ is: 'stopped', why: 'login', said: '' });
  expect(sends(server)).toBe(0);
});

test('the made-up site shows what was posted on its page and with the member, but no private ones', async ({ page, server }) => {
  await send(page, LEAST);
  await send(page, { ...LEAST, title: 'Hidden', plain: { Status: '2' } });
  await page.goto('/mods/900001', { waitUntil: 'commit' });
  await expect(page.locator('bgbui-view').getByRole('heading', { name: 'Green Hill & <Friends> 試作' })).toBeVisible();
  await page.goto('/mods/900002', { waitUntil: 'commit' });
  await expect(page.locator('bgbui-view').getByRole('heading', { name: 'Hidden' })).toBeVisible();
  await page.goto(`/members/submissions/sublog/${ME}`, { waitUntil: 'commit' });
  await expect(page.locator('bgbui-view .tile')).toHaveCount(1);
  await expect(page.locator('bgbui-view .tile')).toContainText('Green Hill & <Friends> 試作');
});
