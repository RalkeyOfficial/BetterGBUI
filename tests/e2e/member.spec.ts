import type { Page } from '@playwright/test';
import { expect, SITE, test } from './extension';

const view = (page: Page) => page.locator('bgbui-view');
const heading = (page: Page) => view(page).getByRole('heading', { level: 1 });
const open = (page: Page, path = '/members/2') => page.goto(path, { waitUntil: 'commit' });

test('a profile has the name of its member', async ({ page }) => {
  await open(page);
  await expect(heading(page)).toHaveText('Maker 2');
  await expect(page).toHaveTitle('Maker 2 - GameBanana');
});

test('a member who does not exist gets the original page', async ({ page }) => {
  await open(page, '/members/404');
  await expect(page.locator('#MainContent h1')).toHaveText('Original /members/404');
  await expect(page).toHaveURL(`${SITE}/members/404`);
});
