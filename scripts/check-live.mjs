// Checks that the live site still has what the extension relies on. It only reads, and prints no personal data.
// node scripts/check-live.mjs            as a guest
// node scripts/check-live.mjs posts      as a guest, only the pages of posts (or `members`, `guilds`, `cache`, or `lists` for only the rest)
// node scripts/check-live.mjs --account  with the login in .browser/profile
// node scripts/check-live.mjs forms --account  the forms for a new post, which only open with a login
import { liveBrowser, SITE } from './live-browser.mjs';
import { checkForms } from './live-forms.mjs';
import portal from '../tests/fixtures/api/Member/1000001/SettingsPortal.json' with { type: 'json' };

const withAccount = process.argv.includes('--account');
const only = ['posts', 'members', 'guilds', 'cache', 'lists', 'forms'].find((part) => process.argv.includes(part));
if (only === 'forms' && !withAccount) {
  console.log('The forms only open with --account.');
  process.exit(1);
}

let failed = 0;
function check(name, passed, detail = '') {
  if (!passed) failed++;
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail && !passed ? `: ${detail}` : ''}`);
}

const { context, newPage } = await liveBrowser(withAccount);
const page = await newPage();

const writes = [];
/** What our pages asked, without files and pictures. */
const asked = [];
/** Those without an answer so far. */
const waiting = new Set();
for (const end of ['requestfinished', 'requestfailed']) context.on(end, (request) => waiting.delete(request));
context.on('request', (request) => {
  const { origin, pathname, search } = new URL(request.url());
  if (origin !== SITE || !(pathname.startsWith('/apiv13/') || (/^\/(members|studios|clubs)\//.test(pathname) && request.resourceType() === 'fetch'))) return;
  asked.push(pathname + search);
  waiting.add(request);
});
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
  if (only === 'forms') {
    await open('/?bgbui=all');
    await checkForms(page, check);
    check('nothing tried to change anything', writes.length === 0, writes.join(', '));
  } else if (withAccount) await checkAccount();
  else {
    if (!only || only === 'lists') await checkGuest();
    if (!only || only === 'posts') await checkPosts();
    if (!only || only === 'members') await checkMembers();
    if (!only || only === 'guilds') await checkGuilds();
    if (!only || only === 'cache') await checkCache();
    check('nothing tried to change anything', writes.length === 0, writes.join(', '));
  }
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

  await checkPages([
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
    ['/collections/games/6498', '.tile, .line', 10],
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
  ]);
}

/** One of every kind of post, with what only that kind has. */
async function checkPosts() {
  await checkPages([
    ['/mods/440088', '.post-head h1', 1],
    ['/mods/440088', '.files > li', 4],
    ['/mods/440088', '.comments .comment', 14],
    ['/mods/440088', '.near .tile', 4],
    ['/mods/updates/440088', '.log > li', 5],
    ['/mods/todos/440088', '.todo-item', 10],
    ['/mods/issues/434773', '.issue', 5],
    ['/mods/likes/440088', '.people li', 10],
    ['/mods/license/440088', '.terms', 1],
    ['/sounds/86904', '.files > li', 1],
    ['/scripts/13646', '.code-head', 1],
    ['/wips/63553', '.post-head h1', 1],
    ['/tuts/18849', '.prose', 1],
    ['/questions/97368', '.comments .comment', 5],
    ['/requests/70559', '.comments .comment', 5],
    ['/reviews/249', '.prose', 1],
    ['/polls/5435', '.vote-choice', 2],
    ['/ideas/7530', '.vote-choice', 2],
    ['/threads/226677', '.comments .comment', 5],
    ['/jams/60', '.near .tile, .works .tile', 4],
    ['/projects/35468', '.works .tile', 2],
  ]);
  await checkLogs();
}

/** What adding and changing updates and todos starts from. */
async function checkLogs() {
  const parts = {
    'the first update': await feed('Mod/440088/Updates?_nPage=1&_nPerpage=5', (a) => {
      const one = a._aRecords?.[0] ?? {};
      return {
        _aChangeLog: Array.isArray(one._aChangeLog),
        _aFileRowIds: Array.isArray(one._aFileRowIds),
        _bIsSignificant: typeof one._bIsSignificant === 'boolean',
        _aAccess: ['Update_Edit', 'Update_Trash'].every((right) => typeof one._aAccess?.[right] === 'boolean'),
      };
    }),
    'the first todo': await feed('Mod/440088/Todos?_nPage=1&_nPerpage=30', (a) => {
      const one = a._aRecords?.[0] ?? {};
      return {
        _nPriority: [1, 2, 3].includes(Number(one._nPriority)),
        _nCompletion: Number.isFinite(Number(one._nCompletion)),
        _aAccess: ['Todo_Edit', 'Todo_Trash'].every((right) => typeof one._aAccess?.[right] === 'boolean'),
      };
    }),
    'every file': await feed('Mod/440088/Files', (a) => {
      const all = Array.isArray(a) ? a : [];
      const every = (has) => all.length > 0 && all.every(has);
      return {
        _idRow: every((f) => f._idRow > 0),
        _sFile: every((f) => typeof f._sFile === 'string'),
        _bIsArchived: every((f) => typeof f._bIsArchived === 'boolean'),
      };
    }),
  };
  for (const [what, fields] of Object.entries(parts)) {
    for (const [name, passed] of Object.entries(fields)) check(`${what} has ${name}`, passed);
  }
}

/** Members with and without a style of their own, and one member's lists. */
async function checkMembers() {
  const head = ['.member-head h1', '.figures a:nth-child(5)', '.part .tile'];
  await checkPages([
    ...[1751504, 2026101, 5804704].flatMap((id) => head.map((selector) => [`/members/${id}`, selector, 1])),
    ['/members/1751504', '.chips a', 2],
    ['/members/1751504', '.comments .comment', 5],
    ['/members/submissions/sublog/1751504', '.tile', 15],
    ['/members/submissions/mods/1751504', '.tile', 15],
    ['/members/featured/1751504', '.tile', 15],
    ['/members/discussions/1751504', '.talks > li', 3],
    ['/members/network/buddies/1751504', '.row-list li', 10],
    ['/members/network/subscribers/1751504', '.row-list li', 15],
    ['/members/network/subscriptions/2026101?selectedTab=3', '.row-list li', 1],
    ['/members/network/studios/2026101', '.row-list li', 1],
    ['/members/network/clubs/1382', '.row-list li', 5],
    ['/members/stats/medals/1751504', '.medal-list li', 20],
    ['/members/stats/medalprogress/1751504', '.medal-list li', 30],
    ['/members/lists/likes/1751504', '.row-list li', 15],
  ]);
  for (const id of [2564179, 5127787, 1737924, 2224353, 1947708, 1717743, 4196606, 1235118, 1921954, 2090158]) await checkStyle(`/members/${id}`);
}

/** Studios and clubs with and without a style, one studio's tabs, and the lists about all studios. */
async function checkGuilds() {
  const paths = ['/studios/36825', '/studios/34005', '/studios/39335', '/clubs/2665', '/clubs/1836'];
  await checkPages([
    ...paths.flatMap((path) => ['.guild-head h1', '.guild-head .guild-led a', '.figures > :nth-child(2)'].map((selector) => [path, selector, 1])),
    ['/studios/36825', '.main-parts .tile', 4],
    ['/studios/36825', '.crowd li, .side-parts li', 5],
    ['/studios/36825?bgbui=submissions', '.tile', 15],
    ['/studios/submissions/mods/36825', '.tile', 5],
    ['/studios/featured/36825', '.tile', 1],
    ['/studios/members/36825', '.crowd li', 5],
    ['/studios/open-positions/36825', '.guild-jobs li, .nothing', 1],
    ['/studios/rules/36825', '.guild-more', 1],
    ['/studios/ranks', '.studio-ranks tbody tr', 20],
    ['/studios/logs/awards', '.award-month', 1],
    ['/studios/all-open-positions', '.studio-openings > li', 10],
  ]);
  for (const path of ['/studios/36825', '/studios/39335']) await checkStyle(path);
}

/** Waits until our page has its answers and asks nothing more for a moment. */
async function quiet(pause) {
  for (let before = -1; before !== asked.length || waiting.size; ) {
    before = asked.length;
    await page.waitForTimeout(pause);
  }
}

/** Pages do not ask more than they did before they remembered anything, and nothing twice. */
async function checkCache() {
  for (const [path, most] of [['/', 8], ['/games/6498', 9], ['/mods/440088', 11], ['/members/1751504', 6], ['/studios/36825', 9]]) {
    const before = asked.length;
    await open(path);
    await quiet(2000);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await quiet(2000);
    const count = asked.length - before;
    check(`${path} asks at most ${most} things`, count > 0 && count <= most, `${count}`);
    if (/^\/(members|studios)\//.test(path)) await checkTabs(path);
  }
}

/** The tabs of what is open ask nothing the second time. */
async function checkTabs(path) {
  const tabs = page.locator('bgbui-view .tabs > a');
  const names = await tabs.count();
  check(`${path} has tabs`, names > 4, `${names}`);
  const round = async () => {
    const before = asked.length;
    for (let i = 0; i < names; i++) {
      await tabs.nth(i).click();
      await quiet(700);
    }
    return asked.slice(before);
  };
  const first = await round();
  check(`the tabs of ${path} ask something`, first.length > 0);
  const again = await round();
  // A list starts at its first page again, and asks the next ones when they come near.
  const twice = again.filter((one) => !/_nPage=(?!1\b)/.test(one));
  check(`the same tabs of ${path} again ask nothing`, twice.length === 0, twice.join(', '));
}

async function checkStyle(path) {
  await open(path);
  const looks = page.locator('bgbui-view .looks');
  // GameBanana's file server sometimes takes longer than a visitor waits.
  for (let tries = 0; tries < 3; tries++) {
    await page.locator('bgbui-view .dressed, bgbui-view .looks .link:text("Try again")').first().waitFor({ timeout: 9000 }).catch(() => {});
    if (await page.locator('bgbui-view .dressed').count()) break;
    await looks.getByRole('button', { name: 'Try again' }).click({ timeout: 500 }).catch(() => {});
  }
  check(`${path} takes over its style`, (await page.locator('bgbui-view .dressed .member-head').count()) === 1, await looks.textContent({ timeout: 500 }).catch(() => 'no style found'));
}

/** Every page has to show at least this many of these. A part that fails says "could not be loaded". */
async function checkPages(pages) {
  const view = page.locator('bgbui-view');
  for (const [path, selector, least] of pages) {
    if (!page.url().endsWith(path)) await open(path);
    if (selector.startsWith('.comments')) await view.locator('.comments').scrollIntoViewIfNeeded({ timeout: 6000 }).catch(() => {});
    if (selector.startsWith('.near')) await view.locator('.near-mark').first().scrollIntoViewIfNeeded({ timeout: 6000 }).catch(() => {});
    await view.locator(selector).nth(least - 1).waitFor({ state: 'attached', timeout: 6000 }).catch(() => {});
    const found = await view.locator(selector).count();
    check(`${path} has ${selector}`, found >= least, `${found} of ${least}`);
    const failures = await view.getByText('could not be loaded').count();
    if (failures) check(`${path} loads everything`, false, `${failures} parts failed`);
  }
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
