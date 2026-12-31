import type { Page } from '@playwright/test';
import { bareMember } from '../fixtures/members.ts';
import { commentOf, maker, ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { asGuest, expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const comments = (page: Page) => view(page).getByRole('region', { name: 'Comments' });
const top = (page: Page) => comments(page).locator('.thread > li');
const box = (page: Page) => comments(page).getByRole('textbox', { name: /^(Add a|Reply to)/ });
const open = (page: Page, id = 2) => page.goto(`/members/${id}`, { waitUntil: 'commit' });
const sent = (server: FakeSite) => server.hits.filter((h) => h.method !== 'GET').map((h) => `${h.method} ${h.path} ${JSON.parse(h.body || '{}')._sText}`);

function prepare(server: FakeSite, id = 2, more: object = {}): void {
  server.set(`Member/${id}/ProfilePage`, { body: bareMember(id, { _aProfileModules: ['PostsList'], ...more }) });
  server.set(`Member/${id}/Config`, { body: { _aAccess: { Post_Add: true } } });
  server.set(`Member/${id}/Posts`, { body: { _aMetadata: { _nRecordCount: 40, _nPerpage: 15, _bIsComplete: false }, _aRecords: [commentOf(1, { _aPoster: maker(id), _aLabels: ['Submitter'], _iPinLevel: 3 }), commentOf(2)] } });
}

test('comments on a profile are read, and ordered', async ({ page, server }) => {
  prepare(server);
  await open(page);
  await expect(top(page)).toHaveCount(2);
  await expect(comments(page).getByRole('heading', { name: 'Comments 40' })).toBeVisible();
  await expect(top(page).first()).toContainText('This member');
  await expect(top(page).first()).toContainText('Pinned');
  await comments(page).getByRole('button', { name: 'Newest' }).click();
  await expect.poll(() => server.hits.filter((h) => h.path === 'Member/2/Posts').map((h) => new URLSearchParams(h.query).get('_sSort'))).toEqual(['popular', 'newest']);
});

test('a comment and a reply are added', async ({ page, server }) => {
  prepare(server);
  server.set('Member/2/Post/Add', { body: { _aPost: commentOf(900, { _aPoster: maker(ME), _sText: '<p>Nice page</p>' }) } });
  server.set('Post/2', { body: { _aPost: commentOf(901, { _aPoster: maker(ME), _sText: '<p>True</p>' }) } });
  await open(page);
  await comments(page).getByRole('button', { name: 'Add comment' }).click();
  await box(page).fill('Nice page');
  await comments(page).getByRole('button', { name: 'Post comment' }).click();
  await expect(top(page).first()).toContainText('Nice page');
  await expect(comments(page).getByRole('heading', { name: 'Comments 41' })).toBeVisible();
  await top(page).filter({ hasText: 'Comment 2' }).getByRole('button', { name: 'Reply' }).click();
  await box(page).fill('True');
  await comments(page).getByRole('button', { name: 'Reply', exact: true }).last().click();
  await expect(comments(page)).toContainText('True');
  expect(sent(server)).toEqual(['POST Member/2/Post/Add <p>Nice page</p>', 'POST Post/2 <p>True</p>']);
});

test('without the part there are no comments', async ({ page, server }) => {
  prepare(server, 2, { _aProfileModules: ['Bio'] });
  await open(page);
  await expect(view(page).getByRole('heading', { name: 'Submissions' })).toBeVisible();
  await expect(comments(page)).toHaveCount(0);
  expect(server.count('Member/2/Posts')).toBe(0);
});

test('who may not comment is told so', async ({ page, server }) => {
  prepare(server);
  server.set('Member/2/Config', { body: { _aAccess: { Post_Add: false } } });
  await open(page);
  await expect(comments(page)).toContainText('You cannot comment on this profile.');
  await expect(comments(page).getByRole('button', { name: 'Add comment' })).toHaveCount(0);
});

test('guests are asked to log in', async ({ page, server }) => {
  prepare(server);
  asGuest(server);
  await open(page);
  await expect(comments(page).getByRole('link', { name: 'Log in' })).toHaveAttribute('href', `${SITE}/members/account/login`);
  await expect(top(page)).toHaveCount(2);
  await expect(comments(page).getByRole('button', { name: 'Add comment' })).toHaveCount(0);
});

test('a comment being written survives a look at another tab', async ({ page, server }) => {
  prepare(server);
  await open(page);
  await comments(page).getByRole('button', { name: 'Add comment' }).click();
  await box(page).fill('Not done yet');
  await view(page).getByRole('link', { name: 'Medals', exact: true }).last().click();
  await expect(comments(page)).toBeHidden();
  await view(page).getByRole('link', { name: 'Overview' }).click();
  await expect(box(page)).toHaveText('Not done yet');
});

test('on a phone the comments come after everything else', async ({ page, server }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  prepare(server, 2, { _aProfileModules: ['PostsList', 'Bio'], _aBio: [{ _sTitle: 'Age', _sValue: '30' }] });
  await open(page);
  const [bio, talk] = await Promise.all([view(page).getByRole('heading', { name: 'Bio' }).boundingBox(), comments(page).boundingBox()]);
  expect(talk!.y).toBeGreaterThan(bio!.y);
});
