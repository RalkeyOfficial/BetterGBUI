import type { Page } from '@playwright/test';
import { asGuest, expect, SITE, test } from './extension';

const side = (page: Page) => page.locator('bgbui-side');
const sections = (page: Page) => side(page).getByRole('navigation', { name: 'Settings sections' });
const back = (page: Page, name: string) => side(page).getByRole('link', { name: `Back to ${name}`, exact: true });
const bar = (page: Page) => page.locator('bgbui-bar');

test('a settings form sits beside our sections', async ({ page }) => {
  await page.goto('/members/settings/identity/1000001');
  await expect(page.locator('form').getByLabel('Name')).toBeVisible();
  await expect(sections(page).getByRole('link')).toHaveText([
    'Account and security',
    'Privacy and content',
    'Site appearance',
    'Your profile',
    'Creating',
  ]);
  await expect(sections(page).locator('[aria-current="page"]')).toHaveText('Account and security');
  await expect(sections(page).getByRole('link', { name: 'Creating' })).toHaveAttribute('href', `${SITE}/?bgbui=settings/creating`);
  await back(page, 'Account and security').click();
  await expect(page).toHaveURL(`${SITE}/?bgbui=settings/account`);
});

for (const width of [1440, 1100, 1099, 700, 360]) {
  test(`the form and our sections do not overlap at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/members/settings/identity/1000001');
    const list = (await sections(page).boundingBox())!;
    const content = (await page.locator('#MainContent').boundingBox())!;
    const barBox = (await bar(page).getByRole('banner').boundingBox())!;
    expect(list.y).toBeGreaterThanOrEqual(barBox.y + barBox.height);
    if (width >= 1100) expect(list.x + list.width).toBeLessThanOrEqual(content.x);
    else expect(list.y + list.height).toBeLessThanOrEqual(content.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('our sections come after the bar for the keyboard', async ({ page }) => {
  await page.goto('/members/settings/identity/1000001');
  await expect(sections(page)).toBeVisible();
  const order = await page.evaluate(() => [...document.body.children].map((e) => e.localName));
  expect(order.slice(0, 2)).toEqual(['bgbui-bar', 'bgbui-side']);
});

test('other account pages only get a way back', async ({ page }) => {
  await page.goto('/members/lists/likes/1000001');
  await expect(back(page, 'My activity')).toHaveAttribute('href', `${SITE}/?bgbui=activity`);
  await expect(sections(page)).toHaveCount(0);
});

test('NavOptions explains what it still changes', async ({ page }) => {
  const note = side(page).getByText("Options for the top bar and account icons only affect GameBanana's original pages.");
  await page.goto('/members/settings/navoptions/1000001');
  await expect(note).toBeVisible();
  await page.goto('/members/settings/identity/1000001');
  await expect(sections(page)).toBeVisible();
  await expect(note).toHaveCount(0);
});

for (const path of ['/members/1000001', '/members/1000002', '/members/lists/likes/1000002', '/members/reminders/1000001', '/apps/123']) {
  test(`${path} gets nothing extra`, async ({ page }) => {
    await page.goto(path);
    await expect(bar(page).getByRole('button', { name: 'My games' })).toBeVisible();
    await page.waitForTimeout(200);
    await expect(side(page)).toHaveCount(0);
    await expect(page.locator('body')).toHaveCSS('padding-left', '0px');
  });
}

test('guests get nothing extra', async ({ page, server }) => {
  asGuest(server);
  await page.goto('/members/settings/identity/1000001');
  await expect(bar(page).getByRole('link', { name: 'Log in' })).toBeVisible();
  await expect(side(page)).toHaveCount(0);
});

test('the original form still saves by itself', async ({ page, server }) => {
  await page.goto('/members/settings/identity/1000001');
  await expect(sections(page)).toBeVisible();
  await page.getByLabel('Name').fill('Alex');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => server.count('/members/settings/identity/1000001', 'POST')).toBe(1);
  expect(server.hits.find((h) => h.method === 'POST')!.body).toBe('x7f3=Alex');
});

test('the sections are there right after logging in', async ({ page, server }) => {
  asGuest(server);
  await page.goto('/apps/123');
  await expect(page.locator('bgbui-bar').getByRole('link', { name: 'Log in' })).toBeVisible();
  server.reset();
  await page.goto('/members/settings/identity/1000001');
  await expect(page.locator('bgbui-side').getByRole('link', { name: 'Privacy and content' })).toBeVisible();
});
