import { expect, test } from './extension';

test('our view replaces the page', async ({ page }) => {
  await page.goto('/?bgbui=settings', { waitUntil: 'commit' });
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page).toHaveTitle(/Settings/);
  await page.waitForTimeout(400);
  await expect(page.locator('#PrimaryNav, #MainContent')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-late');
});

test('other pages keep running without their bars', async ({ page }) => {
  await page.goto('/mods/123');
  await expect(page.locator('#MainContent h1')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-late');
  await expect(page.locator('#PrimaryNav')).toBeHidden();
  await expect(page.locator('#SecondaryNav')).toBeHidden();
});

test('original mode leaves the page alone and can be left', async ({ page }) => {
  await page.goto('/mods/123');
  await page.evaluate(() => sessionStorage.setItem('bgbui:original', '1'));
  await page.reload();
  await expect(page.locator('#PrimaryNav')).toBeVisible();
  await page.getByRole('button', { name: 'Back to BetterGBUI' }).click();
  await expect(page.locator('#PrimaryNav')).toBeHidden();
});

test('pages that are not GameBanana pages are left alone', async ({ page }) => {
  await page.goto('/challenge');
  await page.waitForTimeout(500);
  await expect(page.locator('bgbui-bar, bgbui-view, bgbui-original')).toHaveCount(0);
  await expect(page.locator('body')).toHaveCSS('padding-top', '0px');
  await expect(page.locator('html')).toHaveCSS('padding-top', '0px');
});

test("GameBanana's styles do not reach ours", async ({ page }) => {
  await page.goto('/mods/123');
  await page.evaluate(() => sessionStorage.setItem('bgbui:original', '1'));
  await page.reload();
  const button = page.getByRole('button', { name: 'Back to BetterGBUI' });
  await expect(button).toHaveCSS('text-transform', 'none');
  await expect(button).toHaveCSS('font-family', /^Geist/);
  expect(await page.evaluate(() => document.fonts.check('16px Geist'))).toBe(true);
});
