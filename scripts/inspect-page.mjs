// Records how pages on GameBanana look and work, as a guest: node scripts/inspect-page.mjs /games/6498 "/search?_sSearchString=sonic"
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = new URL('../.mockups/originals/', import.meta.url).pathname;
const SIZES = { desktop: { width: 1440, height: 1000 }, phone: { width: 390, height: 844 } };
const MAX_SCREENS = 8;

const paths = process.argv.slice(2);
if (!paths.length || paths.some((path) => !path.startsWith('/'))) {
  console.error('Give one or more paths that start with a slash, such as /games/6498');
  process.exit(1);
}

const tidy = () => {
  document.querySelectorAll('[class*="fc-"]').forEach((element) => element.remove());
  document.body.style.overflow = 'auto';
};

const describe = () => {
  const text = (element) => (element.innerText || '').replace(/\s+/g, ' ').trim();
  const unique = (list) => [...new Set(list.filter(Boolean))];
  const own = [...document.querySelectorAll('select, input:not([type=hidden]), textarea, button, summary, [role=tab]')];
  return {
    breadcrumbs: unique([...document.querySelectorAll('[id*="breadcrumb" i], [class*="breadcrumb" i]')].filter((e) => e.tagName !== 'SCRIPT').map(text)),
    tabs: unique([...document.querySelectorAll('ul:has(> .ActiveEntry) > li > a')].map((a) => `${text(a)} -> ${a.getAttribute('href')}`)),
    controls: unique(own.map((e) => {
      const label = e.labels?.[0] ? text(e.labels[0]) : e.getAttribute('aria-label') || e.title || '';
      if (e.tagName === 'SELECT') return `choice "${label}": ${[...e.options].map((o) => `${o.text} (${o.value})`).join(', ')}`;
      if (e.tagName === 'INPUT') return `${e.type} field "${label || e.placeholder}"`;
      return `button "${text(e) || label || e.className}"`;
    })),
    blocks: [...document.querySelectorAll('[id$="Module"]')].filter((e) => text(e) && !/AdBlock|Leaderboard|Square/.test(e.id)).map((e) => `${e.id}: ${text(e).slice(0, 220)}`),
  };
};

async function inspect(browser, path) {
  const dir = `${OUT}${path.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'home'}/`;
  mkdirSync(dir, { recursive: true });
  const notes = [`# ${path}`];
  for (const [size, viewport] of Object.entries(SIZES)) {
    const page = await browser.newPage({ viewport });
    await page.route('**/*', (route) => (['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) || !/gamebanana\.com/.test(new URL(route.request().url()).hostname) ? route.continue() : route.abort()));
    const requests = new Set();
    page.on('request', (request) => {
      if (request.url().includes('/apiv')) requests.add(decodeURIComponent(request.url().replace(/.*\/apiv\d+/, '')));
    });
    const answer = await page.goto(`https://gamebanana.com${path}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForTimeout(5000);
    await page.evaluate(tidy);

    // Comments and other lists only load once they are scrolled into view.
    for (let y = 0; y < MAX_SCREENS * viewport.height; y += viewport.height) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
      await page.waitForTimeout(150);
    }
    await page.waitForTimeout(2500);

    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    const screens = Math.min(MAX_SCREENS, Math.ceil(height / viewport.height));
    for (let i = 0; i < screens; i++) {
      await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), i * viewport.height);
      await page.waitForTimeout(350);
      await page.screenshot({ path: `${dir}${size}-${i + 1}.png` });
    }
    notes.push(`\n${size}: ${screens} of ${Math.ceil(height / viewport.height)} screens saved`);

    if (size === 'desktop') {
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      const filters = page.getByText('Advanced Filters', { exact: true }).first();
      if (await filters.count()) {
        await filters.click({ timeout: 2000 }).catch(() => notes.push('The advanced filters did not open.'));
        await page.waitForTimeout(500);
        await page.screenshot({ path: `${dir}desktop-filters.png` });
      }
      const found = await page.evaluate(describe);
      notes.unshift(`${answer?.status()} ${await page.title()}`);
      for (const [name, list] of Object.entries(found)) notes.push(`\n## ${name}`, ...list.map((line) => `- ${line}`));
      notes.push('\n## requests', ...[...requests].map((line) => `- ${line}`));
    }
    await page.close();
  }
  writeFileSync(`${dir}notes.md`, `${notes.join('\n')}\n`);
  console.log(`${path} -> ${dir}`);
}

const browser = await chromium.launch();
const queue = [...paths];
let failed = false;
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let path = queue.shift(); path; path = queue.shift()) {
    await inspect(browser, path).catch((error) => {
      failed = true;
      console.error(`${path} failed: ${error.message.split('\n')[0]}`);
    });
  }
}));
await browser.close();
process.exitCode = failed ? 1 : 0;
