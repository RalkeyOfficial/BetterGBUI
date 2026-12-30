// Takes pictures of our own pages on the real site, wide and on a phone. Run `npm run build` first.
// node scripts/look.mjs /games/6498 /mods/440088             as a guest
// node scripts/look.mjs /tools/123 --account --click Admin   with the login in .browser/profile, after a click on that button
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { liveBrowser, root, SITE } from './live-browser.mjs';

const { values, positionals: paths } = parseArgs({ allowPositionals: true, options: { account: { type: 'boolean' }, click: { type: 'string' } } });
if (!paths.length || paths.some((path) => !path.startsWith('/'))) {
  console.error('Give one or more paths that start with a slash, such as /games/6498');
  process.exit(1);
}
const SIZES = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const MAX_SCREENS = 5;

const { context, newPage } = await liveBrowser(values.account);

async function look(path, size) {
  const viewport = SIZES[size];
  const dir = join(root, '.mockups/ours', path.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'home');
  mkdirSync(dir, { recursive: true });
  const page = await newPage();
  const notes = [];
  page.on('pageerror', (error) => notes.push(`error: ${error.message.split('\n')[0]}`));
  await page.setViewportSize(viewport);
  // A page we replace is stopped, so it never reports that it has loaded.
  await page.goto(SITE + path, { waitUntil: 'commit', timeout: 20_000 });
  await page.waitForTimeout(5000);
  const view = page.locator('bgbui-view');
  if (!(await view.count())) notes.push("GameBanana's own page, not ours");
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (sideways > 0) notes.push(`scrolls ${sideways}px sideways`);

  let screens = 1;
  if (values.click) {
    await view.getByRole('button', { name: values.click }).first().click({ timeout: 3000 });
    await page.waitForTimeout(1500);
  } else {
    screens = Math.min(MAX_SCREENS, Math.ceil((await page.evaluate(() => document.documentElement.scrollHeight)) / viewport.height));
  }
  for (let i = 0; i < screens; i++) {
    if (i) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), i * viewport.height);
      await page.waitForTimeout(800);
    }
    await page.screenshot({ path: join(dir, `${size}-${i + 1}.png`) });
  }
  await page.close();
  console.log(`${path} ${size}: ${notes.join(', ') || 'fine'} -> ${dir}`);
}

const queue = paths.flatMap((path) => Object.keys(SIZES).map((size) => [path, size]));
let failed = false;
await Promise.all(Array.from({ length: 2 }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    await look(...next).catch((error) => {
      failed = true;
      console.error(`${next.join(' ')} failed: ${error.message.split('\n')[0]}`);
    });
  }
}));
await context.close();
process.exitCode = failed ? 1 : 0;
