import type { Page } from '@playwright/test';
import { expect, test } from './extension';

/** Gives everything on the page the focus in turn, and names what has its focus border cut off. */
const cutOff = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('bgbui-view')!.shadowRoot!;
    const found = new Set<string>();
    for (const element of root.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex="0"]')) {
      element.focus();
      if (root.activeElement !== element || !element.matches(':focus-visible')) continue;
      const style = getComputedStyle(element);
      if (style.outlineStyle === 'none') continue;
      const reach = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
      const box = element.getBoundingClientRect();
      for (let around = element.parentElement; around; around = around.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(around);
        const edge = around.getBoundingClientRect();
        const left = edge.left + around.clientLeft;
        const top = edge.top + around.clientTop;
        const sides = [
          overflowX !== 'visible' && box.left - reach < left - 0.5 && 'left',
          overflowX !== 'visible' && box.right + reach > left + around.clientWidth + 0.5 && 'right',
          overflowY !== 'visible' && box.top - reach < top - 0.5 && 'top',
          overflowY !== 'visible' && box.bottom + reach > top + around.clientHeight + 0.5 && 'bottom',
        ].filter(Boolean);
        const name = (element.textContent?.trim() || element.getAttribute('aria-label') || element.tagName).replace(/\s+/g, ' ').slice(0, 30);
        if (sides.length) found.add(`${around.className || around.tagName}: ${element.tagName} "${name}" ${sides.join(' ')}`);
      }
    }
    return [...found];
  });

const PAGES = [
  '/',
  '/games',
  '/games/1',
  '/mods/cats/30',
  '/collections/games/1',
  '/games/featured/1',
  '/mods',
  '/articles',
  '/mods/featured',
  '/search?_sSearchString=sonic',
  '/?bgbui=community',
  '/discussions',
  '/studios',
  '/?bgbui=settings/account',
  '/?bgbui=all',
];

for (const width of [1440, 360]) {
  for (const path of PAGES) {
    test(`focus borders are whole on ${path} at ${width} pixels`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path, { waitUntil: 'commit' });
      await expect(page.locator('bgbui-view').getByRole('link').nth(5)).toBeAttached();
      await expect(page.locator('bgbui-view').getByText('Loading…')).toHaveCount(0);
      await page.keyboard.press('Tab');
      expect(await cutOff(page)).toEqual([]);
    });
  }
}
