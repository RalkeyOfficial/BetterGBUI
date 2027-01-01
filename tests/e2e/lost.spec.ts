import { expect, test } from '@playwright/test';
import { build, type Rollup } from 'vite';

// A browser moves these to the head of a page, which happy-dom does not.
test('what stands before the text is not lost without a word', async ({ page }) => {
  const entry = new URL('../../src/ui/editor/lost.ts', import.meta.url).pathname;
  const made = await build({ configFile: false, logLevel: 'error', define: { 'process.env.NODE_ENV': '"production"' }, build: { write: false, lib: { entry, formats: ['iife'], name: 'made' } } });
  await page.addScriptTag({ content: (made as Rollup.RollupOutput[])[0]!.output[0].code });
  const lostIn = (html: string) => page.evaluate((text) => (window as unknown as { made: { lostIn(html: string, styles: boolean): string[] } }).made.lostIn(text, true), html);
  expect(await lostIn('<style>p{}</style><p>x</p>')).toEqual(['<style>']);
  expect(await lostIn('<script>1</script>x')).toEqual(['<script>']);
  expect(await lostIn('<link rel="stylesheet" href="/a.css"><p>x</p>')).toEqual(['<link>']);
  expect(await lostIn('<p>x</p>')).toEqual([]);
});
