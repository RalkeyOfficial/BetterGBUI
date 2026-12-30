// Checks that the live site still has what the extension relies on. It only reads, and prints no personal data.
// node scripts/check-live.mjs            as a guest
// node scripts/check-live.mjs --account  with the login in .browser/profile
import { chromium } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import guard from '../.claude/browser-guard.ts';
import portal from '../tests/fixtures/api/Member/1000001/SettingsPortal.json' with { type: 'json' };

const SITE = 'https://gamebanana.com';
const root = join(import.meta.dirname, '..');
const extension = join(root, '.output/chrome-mv3');
const withAccount = process.argv.includes('--account');

let failed = 0;
function check(name, passed, detail = '') {
  if (!passed) failed++;
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail && !passed ? `: ${detail}` : ''}`);
}

const profile = withAccount ? join(root, '.browser/profile') : mkdtempSync(join(tmpdir(), 'bettergbui-live-'));
// The login belongs to the browser of .mcp.json. A newer version would upgrade the profile and lock that one out.
const profileBrowser = join(homedir(), '.cache/ms-playwright/chromium-1259/chrome-linux64/chrome');
const context = await chromium.launchPersistentContext(profile, {
  ...(withAccount ? { executablePath: profileBrowser } : { channel: 'chromium' }),
  viewport: { width: 1440, height: 900 },
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
});
const page = await context.newPage();
await guard({ page });

const writes = [];
context.on('request', (request) => {
  const { hostname, pathname } = new URL(request.url());
  const isRead = ['GET', 'HEAD', 'OPTIONS'].includes(request.method());
  if (!isRead && hostname.endsWith('gamebanana.com') && !pathname.startsWith('/cdn-cgi/')) {
    writes.push(`${request.method()} ${pathname.replace(/\d{3,}/g, '{id}')}`);
  }
});

const open = async (path) => {
  // A page we replace is stopped, so it never reports that it has loaded.
  await page.goto(SITE + path, { waitUntil: 'commit', timeout: 15_000 });
  await page.waitForTimeout(2500);
};
/** Reads from the feed inside the page, and returns only what `pick` keeps. */
const feed = (path, pick) =>
  page.evaluate(
    async ([url, source]) => {
      const answer = await (await fetch(url)).json();
      return new Function('a', `return (${source})(a)`)(answer);
    },
    [`${SITE}/apiv13/${path}`, pick.toString()],
  );

try {
  if (withAccount) await checkAccount();
  else await checkGuest();
} catch (error) {
  check('the check itself', false, error.message.split('\n')[0]);
} finally {
  await context.close();
}
process.exit(failed ? 1 : 0);

async function checkGuest() {
  await open('/mods');
  for (const id of ['PrimaryNav', 'MainContent']) {
    check(`/mods has #${id}`, (await page.locator(`#${id}`).count()) === 1);
  }
  check("GameBanana's bar is hidden", !(await page.locator('#PrimaryNav').isVisible()));
  const config = await feed('Member/UiConfig?_sUrl=%2Fmods', (a) => ({
    guest: a._bIsLoggedIn === false,
    trending: a._aTrendingGames?.every((g) => g._idRow && g._sName && g._sProfileUrl && g._sIconUrl),
    version: Boolean(a._aLatestSystemUpdate?._sVersion && a._aLatestSystemUpdate?._sProfileUrl),
  }));
  for (const [name, passed] of Object.entries(config)) check(`UiConfig: ${name}`, passed);
  check('search suggestions', await feed('Util/Search/Suggestions?_sSearchString=son', (a) => a.length > 0 && a.every((s) => typeof s === 'string')));
  check('mod managers', await feed('Member/Navigator/Installers', (a) => Object.values(a._aModManagers).every((m) => m._sInstallerName && m._sInstallerUrl)));
  check("a game's sections", await feed('Game/8694/NonEmptySections', (a) => a.includes('Mod')));
}

async function checkAccount() {
  await open('/?bgbui=settings');
  check('our view replaced the page', (await page.locator('bgbui-view').count()) === 1 && (await page.locator('#PrimaryNav').count()) === 0);
  const id = await feed('Member/UiConfig?_sUrl=%2F', (a) => (a._bIsLoggedIn ? a._idMemberRow : null));
  check('the login is recognised on a stopped page', Boolean(id));
  if (!id) return;

  const known = Object.values(portal._aCategories).flat().map((item) => item._sUrl.replace('1000001', '{id}'));
  const live = await feed(`Member/${id}/SettingsPortal`, (a) => Object.values(a._aCategories).flat().map((item) => item._sUrl));
  const paths = live.map((url) => new URL(url, SITE).pathname.replace(String(id), '{id}'));
  check('every item GameBanana has is known', paths.every((path) => known.includes(path)), paths.filter((path) => !known.includes(path)).join(', '));
  check('every known item still exists', known.every((path) => paths.includes(path)), known.filter((path) => !paths.includes(path)).join(', '));

  const view = page.locator('bgbui-view');
  for (const [name, title] of [
    ['settings', 'Account and security'],
    ['activity', 'My activity'],
    ['people', 'People'],
    ['status', 'Account status'],
    ['uploads', 'My uploads'],
    ['all', 'All pages'],
  ]) {
    await open(`/?bgbui=${name}`);
    const heading = await view.getByRole('heading', { name: title }).isVisible();
    check(`our ${name} view shows`, heading && (await view.locator('li a').count()) > 0);
  }

  await open(`/members/settings/bio/${id}`);
  check('the bar shows on a settings form', await page.locator('bgbui-bar').getByRole('button', { name: 'My games' }).isVisible());
  check('our sections show beside it', await page.locator('bgbui-side').getByRole('link', { name: 'Back to Your profile' }).isVisible());
  check('the form itself is there', (await page.locator('#MainContent form').count()) > 0);
  check('nothing tried to change anything', writes.length === 0, writes.join(', '));
}
