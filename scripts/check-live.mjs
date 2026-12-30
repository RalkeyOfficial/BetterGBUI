// Checks that the live site still has what the extension relies on. It only reads, and prints no personal data.
// node scripts/check-live.mjs            as a guest
// node scripts/check-live.mjs --account  with the login in .browser/profile
import { chromium } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import guard from '../.claude/browser-guard.ts';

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

const open = async (path) => {
  // A page we replace is stopped, so it never reports that it has loaded.
  await page.goto(SITE + path, { waitUntil: 'commit', timeout: 15_000 });
  await page.waitForTimeout(3000);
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
  check('the settings list has items', await feed(`Member/${id}/SettingsPortal`, (a) => Object.values(a._aCategories).flat().length >= 60));
}
