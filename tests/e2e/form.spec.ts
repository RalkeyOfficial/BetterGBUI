import type { Page } from '@playwright/test';
import type { FormCopy } from '../../src/form/copy';
import { brokenForm, formWithoutFile, nameOf, PARTS, textForm } from '../fixtures/forms.ts';
import { expect, quiet, test } from './extension';

/** Lets the extension open a form on one of our own pages, and gives what it read. */
async function openForm(page: Page, slug: string): Promise<any> {
  await page.goto('/games', { waitUntil: 'commit' });
  await expect(page.locator('bgbui-view').getByRole('heading').first()).toBeVisible();
  await page.evaluate((name) => document.dispatchEvent(new Event(name)), `bgbui:test-form-${slug}`);
  await page.waitForFunction(() => document.documentElement.dataset.testForm);
  return page.evaluate(() => JSON.parse(document.documentElement.dataset.testForm!));
}

test('the hidden copy of the form holds all parts and everything it would send', async ({ page, server }) => {
  const copy: FormCopy = await openForm(page, 'mods');
  expect(copy.parts.map((one) => one.id)).toEqual(PARTS);
  // The same numbers as in Firefox, and as the real form had.
  expect(copy.parts).toHaveLength(39);
  expect(copy.sends.flatMap((one) => one.entries)).toHaveLength(62);
  expect(copy.parts.find((one) => one.id === 'Files')!.sends).toEqual([[nameOf('Files'), '[]']]);
  expect(copy.parts.find((one) => one.id === 'LicenseChecklist')!.sends.map(([, value]) => value)).toEqual(['ask', 'ask', 'ask', 'ask', 'ask', 'no', 'ask']);
  expect(copy.files).toMatchObject({ slots: 20, bytes: 1_600_000_000 });
  expect(server.hits.filter((hit) => hit.path === '/mods/add')).toEqual([expect.objectContaining({ method: 'GET', query: '?gameid=19567', loggedIn: true })]);
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('only the scripts of the form run in it, and no statistics, advertisements or pictures', async ({ page, server }) => {
  await openForm(page, 'mods');
  await quiet(server);
  const paths = server.hits.map((hit) => hit.path);
  expect(paths).toContain('webfiles.localhost/js/Generic.js');
  expect(paths.filter((path) => /statistics|advertisements|StrangeBerry|Main\.css|logo/.test(path))).toEqual([]);
});

test('what GameBanana says instead of a form is read', async ({ page }) => {
  expect(await openForm(page, 'requests')).toEqual({ error: "You don't have enough points (50) to make a Request!" });
});

test('a form is not trusted when a file with its scripts did not load', async ({ page, server }) => {
  server.set('/mods/add', { body: formWithoutFile() });
  expect(await openForm(page, 'mods')).toEqual({ error: 'failed' });
  expect(server.count('webfiles.localhost/js/Missing.js')).toBe(1);
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('a form is not trusted when one of its scripts stops halfway', async ({ page, server }) => {
  server.set('/mods/add', { body: brokenForm() });
  expect(await openForm(page, 'mods')).toEqual({ error: 'failed' });
});

test('a text keeps the empty line it starts with', async ({ page, server }) => {
  server.set('/mods/add', { body: textForm() });
  const copy: FormCopy = await openForm(page, 'mods');
  expect(copy.parts.find((one) => one.id === 'Article')!.sends).toEqual([[nameOf('Article'), '\nAfter an empty line']]);
});

test('the form opens for someone whose ad blocker blocks the file that looks for it', async ({ page, server }) => {
  server.set('/js/Bab.js', { status: 404 });
  const copy: FormCopy = await openForm(page, 'mods');
  expect(copy.parts).toHaveLength(39);
  expect(copy.sends.flatMap((one) => one.entries)).toHaveLength(62);
  expect(server.count('webfiles.localhost/js/Bab.js')).toBe(0);
});
