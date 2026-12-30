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
  await page.waitForTimeout(withAccount ? 2500 : 800);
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
  await open('/apps');
  for (const id of ['PrimaryNav', 'MainContent']) {
    check(`/apps has #${id}`, (await page.locator(`#${id}`).count()) === 1);
  }
  check("GameBanana's bar is hidden", !(await page.locator('#PrimaryNav').isVisible()));
  const config = await feed('Member/UiConfig?_sUrl=%2Fgames%2F6498', (a) => ({
    guest: a._bIsLoggedIn === false,
    trending: a._aTrendingGames?.every((g) => g._idRow && g._sName && g._sProfileUrl && g._sIconUrl),
    version: Boolean(a._aLatestSystemUpdate?._sVersion && a._aLatestSystemUpdate?._sProfileUrl),
    artwork: /^https:/.test(a._aGame?._sBackgroundUrl ?? ''),
  }));
  for (const [name, passed] of Object.entries(config)) check(`UiConfig: ${name}`, passed);
  check('search suggestions', await feed('Util/Search/Suggestions?_sSearchString=son', (a) => a.length > 0 && a.every((s) => typeof s === 'string')));
  check('mod managers', await feed('Member/Navigator/Installers', (a) => Object.values(a._aModManagers).every((m) => m._sInstallerName && m._sInstallerUrl)));
  check("a game's sections", await feed('Game/8694/NonEmptySections', (a) => a.includes('Mod')));

  const sorts = await feed('Mod/ListFilterConfig', (a) => a._aSorts.map((s) => s._sAlias));
  for (const sort of ['Newest', 'LatestUpdated', 'MostLiked', 'MostDownloaded', 'MostViewed']) check(`mods can be ordered by ${sort}`, sorts.includes(`Generic_${sort}`));

  // Every page has to show at least this many of these. A part that fails says "could not be loaded".
  const view = page.locator('bgbui-view');
  for (const [path, selector, least] of [
    ['/', '.picks .tile', 12],
    ['/', '.game-rows a', 18],
    ['/', '.stories .story', 5],
    ['/', '.tiles .tile', 15],
    ['/games', '.game-tile', 15],
    ['/games/6498', '.slide', 5],
    ['/games/6498', '.kids a', 10],
    ['/games/6498', '.tiles .tile', 15],
    ['/mods/cats/35612', '.crumbs a', 5],
    ['/questions/games/6498', '.line', 15],
    ['/sounds/games/6498', '.play', 10],
    ['/games/start/6498', '.about section', 4],
    ['/?bgbui=game/6498/about', '.about .story', 3],
    ['/games/discussions/6498', '.story', 10],
    ['/games/featured/6498', '.tile', 15],
    ['/mods', '.tile', 15],
    ['/sounds/featured', '.line', 15],
    ['/search?_sSearchString=sonic', '.chips a', 15],
    ['/search?_sSearchString=sonic&_sModelName=Member', '.people a', 10],
    ['/?bgbui=community', '.story', 10],
    ['/?bgbui=community', '.banner-link', 2],
    ['/discussions', '.story', 10],
    ['/polls', '.story', 15],
    ['/clubs', '.banner-link', 15],
  ]) {
    if (!page.url().endsWith(path)) await open(path);
    await view.locator(selector).nth(least - 1).waitFor({ state: 'attached', timeout: 6000 }).catch(() => {});
    const found = await view.locator(selector).count();
    check(`${path} has ${selector}`, found >= least, `${found} of ${least}`);
    const failures = await view.getByText('could not be loaded').count();
    if (failures) check(`${path} loads everything`, false, `${failures} parts failed`);
  }
  check('nothing tried to change anything', writes.length === 0, writes.join(', '));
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
