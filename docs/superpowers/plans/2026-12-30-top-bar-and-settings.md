# Top bar and Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser extension that puts a new top bar on every GameBanana page and replaces its Control Center with one searchable Settings page and the account views around it.

**Architecture:** One content script starts before the page exists and picks a mode. Our own views stop the original page and draw a Vue app from GameBanana's data feed; every other page keeps running with its bars hidden and our bar on top. All our interface lives in a shadow root, so styles cannot leak either way.

**Tech Stack:** WXT 0.21.5, Vue 3.5, TypeScript 5.9, Vitest 5, Playwright Test 1.66 (Chromium), selenium-webdriver 4.55 (Firefox).

**Spec:** `docs/superpowers/specs/2026-12-30-top-bar-and-settings-design.md`, with `docs/gamebanana-navigation.md`, `docs/gamebanana-settings.md` and `docs/superpowers/specs/2026-12-30-settings-names.js`.

## Global Constraints

- TypeScript stays on 5.9.x: `vue-tsc` 3.4 fails on TypeScript 7. npm is the package manager.
- Works in current Firefox (built as Manifest V2, WXT's default) and Chromium browsers (V3), desktop only, from 360px wide.
- Host access to `https://gamebanana.com/*` only. No other permissions, no analytics, no files from outside services.
- The site's origin comes from `ORIGIN` in `src/origin.ts`: `import.meta.env.WXT_ORIGIN ?? 'https://gamebanana.com'`. Tests build with `WXT_ORIGIN=http://localhost:47200`. Match patterns cannot contain a port, so they use protocol and hostname.
- Tests never use a real account or the live site. Fixtures hold made-up people; the member number is `1000001`.
- The only requests that change anything are the two `MarkAsSeen` calls listed in `docs/gamebanana-navigation.md`.
- Menus open on click, never on hover. Escape closes them and returns focus to their button.
- Colours: `#1a1a1a` background, `#252525` raised, `#353535` lines, `#ededed` text, `#a6a6a6` secondary text, `#f7ce3e` accent. Geist, shipped with the extension. 6px corners. No glows, gradients or decorative animation.
- Text from GameBanana is always shown as text, never as HTML.
- Interface copy: plain English, sentence case.
- Comments only where the code needs explaining, describing what is true now. Markdown and comments are not wrapped in the middle of a sentence.
- Where a test below holds only a comment, the comment is the exact behaviour to assert. Write it out as real assertions; a test without assertions does not count.
- Keyboard focus is always visible, and text has at least 4.5:1 contrast with its background.
- Work happens on the branch `top-bar-and-settings`, made from `main` with no upstream. Commits never carry a `Co-Authored-By` line. Nothing is pushed.

## Review Focus

1. A mod, game or member name containing HTML, such as `<img src=x onerror=...>`: shown literally. Test in Task 5.
2. The login expired while the tab still has cached account data: the bar switches to the guest version. Test in Task 4.
3. No followed games, or 40 of them: My games explains how to follow one, or scrolls inside the window. Test in Task 4.
4. Opening our links with a middle click or in a new tab: they are real links with working addresses. Test in Task 6.
5. Pressing Back after a failed page fell back to the original: it goes to the page before, not into the failure again. Test in Task 8.

## File Structure

| File | Responsibility |
| --- | --- |
| `entrypoints/content.ts` | Reads the mode and starts the matching part. No logic of its own |
| `src/origin.ts` | `ORIGIN` and `gb(path)`, which makes a full address |
| `src/mode.ts` | View addresses, choosing the mode, the tab's "original" and "once" flags |
| `src/replace.ts` | Stops the original page and leaves an empty document |
| `src/framed.ts` | Hides GameBanana's bars, recognises a GameBanana page, brings the bars back |
| `src/api/client.ts` | `apiGet`, `apiPatch`, `ApiError` |
| `src/api/types.ts` | Types for the responses we use |
| `src/session.ts` | Account data cached in the tab |
| `src/nav/places.ts` | The 66 items: keys, names, places |
| `src/nav/links.ts` | Browse and All pages links |
| `src/nav/search.ts` | Word search used by Settings and All pages |
| `src/ui/mount.ts` | Shadow root, font and styles |
| `src/ui/base.css` | Tokens and shared styles |
| `src/ui/Icon.vue`, `src/ui/MenuButton.vue`, `src/ui/ItemRows.vue` | Shared parts |
| `src/ui/bar/*.vue` | `TopBar` and one file per menu |
| `src/ui/views/*.vue`, `src/ui/views/router.ts` | `ViewsApp` and one file per view |
| `src/ui/SettingsSide.vue`, `src/ui/OriginalButton.vue` | Parts shown on framed and original pages |
| `tests/unit/`, `tests/e2e/`, `tests/firefox/`, `tests/fixtures/` | Tests and the fake GameBanana |
| `scripts/check-live.mjs` | Read-only check against the live site |

---

### Task 1: Extension that picks a mode per page

**Files:**
- Create: `package.json`, `wxt.config.ts`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `entrypoints/content.ts`, `src/origin.ts`, `src/mode.ts`, `src/replace.ts`, `src/framed.ts`, `src/ui/mount.ts`, `src/ui/base.css`, `src/ui/OriginalButton.vue`
- Create: `tests/fixtures/server.mjs`, `tests/e2e/extension.ts`, `tests/firefox/modes.test.mjs`
- Modify: `.gitignore` (add `.output/`, `.wxt/`, `test-results/`)
- Test: `tests/unit/mode.test.ts`, `tests/e2e/modes.spec.ts`

**Interfaces:**
- Produces, in `src/mode.ts`:

```ts
export type SectionKey = 'account' | 'privacy' | 'appearance' | 'profile' | 'creating' | 'other';
export type ViewName = 'settings' | 'activity' | 'people' | 'status' | 'uploads' | 'all';
export interface View { name: ViewName; section?: SectionKey }
export type Mode = { kind: 'replaced'; view: View } | { kind: 'framed' } | { kind: 'original'; failed: boolean };
export function viewHref(view: View): string;              // `${ORIGIN}/?bgbui=settings/privacy`
export function parseView(url: URL): View | null;
export function originalHref(url: URL, memberId: number | null): string;
export function decideMode(url: URL, store: Storage): Mode;
export function showOriginal(store: Storage): void;        // sets 'bgbui:original'
export function leaveOriginal(store: Storage): void;
export function fallBackOnce(href: string, store: Storage): void; // sets 'bgbui:once'
```

- Produces: `gb(path: string): string` and `ORIGIN` in `src/origin.ts`; `replacePage(title: string): void` in `src/replace.ts`; `hideOriginalBars(): () => void` (returns the undo) and `isGameBananaPage(): boolean` in `src/framed.ts`; `mountUi(ctx: ContentScriptContext, name: string, component: Component, props?: object): Promise<HTMLElement>` in `src/ui/mount.ts`, returning the host element.
- Produces for tests: `startServer(): Promise<{ hits: Record<string, number>; set(path: string, reply: Reply): void; reset(): void; close(): void }>` with `Reply = { status?: number; body?: unknown; delayMs?: number }`, and a Playwright `test` in `tests/e2e/extension.ts` with the fixtures `page` (extension loaded) and `server`.

- [ ] **Step 1: Set up the project**

Dependencies: `wxt@0.21.5`, `vue@^3.5.48`, `@wxt-dev/module-vue@^1.0.3`, `typescript@~5.9.3`, `vue-tsc@^3.4.4`, `vitest@^5.1.2`, `@vitejs/plugin-vue@^6.1.2`, `@vue/test-utils@^2.6.0`, `happy-dom@^21`, `@playwright/test@^1.66.1`, `selenium-webdriver@^4.55.0`, `@fontsource-variable/geist@^6.0.1`, `lucide-static@^1.97.0`. `package.json` has `"type": "module"`, `"private": true`, `"version": "0.1.0"`, `"license": "GPL-3.0-or-later"` and these scripts:

```json
{
  "dev": "wxt",
  "build": "wxt build -b chrome && wxt build -b firefox",
  "check": "wxt prepare && vue-tsc --noEmit",
  "test": "vitest run",
  "build:test": "WXT_ORIGIN=http://localhost:47200 wxt build -b chrome --mode test && WXT_ORIGIN=http://localhost:47200 wxt build -b firefox --mode test",
  "test:e2e": "playwright test",
  "test:firefox": "node --test tests/firefox/"
}
```

`vitest.config.ts` uses `vue()` from `@vitejs/plugin-vue` and the `happy-dom` environment. WXT's own Vitest plugin does not compile `.vue` files, so it is not used. In `wxt.config.ts`, `manifest` holds the name "BetterGBUI", the description "GameBanana, if it were modern" and `web_accessible_resources` for `fonts/*`. WXT puts test builds in their own folder, `.output/chrome-mv3-test` and `.output/firefox-mv2-test`. `public/fonts/geist.woff2` is a copy of `geist-latin-wght-normal.woff2`.

Run: `npm install && npx playwright install chromium && npm run check`
Expected: no errors.

- [ ] **Step 2: Write the failing mode tests**

```ts
const url = (p: string) => new URL(p, ORIGIN);
test.each([
  ['/?bgbui=settings', { name: 'settings', section: 'account' }],
  ['/?bgbui=settings/privacy', { name: 'settings', section: 'privacy' }],
  ['/?bgbui=settings/nonsense', { name: 'settings', section: 'account' }],
  ['/members/settings/1000001', { name: 'settings', section: 'account' }],
  ['/?bgbui=all', { name: 'all' }],
])('%s is our view', (p, view) => expect(parseView(url(p))).toEqual(view));
test.each(['/', '/mods/123', '/members/settings/identity/1000001', '/?bgbui=nonsense', '/mods?bgbui=settings'])('%s is not ours', (p) => expect(parseView(url(p))).toBeNull());
test('original lasts until it is left', () => {
  showOriginal(sessionStorage);
  expect(decideMode(url('/mods'), sessionStorage)).toEqual({ kind: 'original', failed: false });
  expect(decideMode(url('/?bgbui=settings'), sessionStorage)).toEqual({ kind: 'original', failed: false });
  leaveOriginal(sessionStorage);
  expect(decideMode(url('/mods'), sessionStorage)).toEqual({ kind: 'framed' });
});
test('a fallback counts for one load of one page', () => {
  fallBackOnce(url('/members/settings/1000001').href, sessionStorage);
  expect(decideMode(url('/mods'), sessionStorage)).toEqual({ kind: 'framed' });
  expect(decideMode(url('/members/settings/1000001'), sessionStorage)).toEqual({ kind: 'original', failed: true });
  expect(decideMode(url('/members/settings/1000001'), sessionStorage).kind).toBe('replaced');
});
test('each view has an original', () => {
  expect(originalHref(url('/?bgbui=people'), 1000001)).toBe(`${ORIGIN}/members/settings/1000001`);
  expect(originalHref(url('/?bgbui=all'), 1000001)).toBe(`${ORIGIN}/`);
  expect(originalHref(url('/?bgbui=settings'), null)).toBe(`${ORIGIN}/members/account/login`);
  expect(originalHref(url('/mods/123'), null)).toBe(`${ORIGIN}/mods/123`);
});
```

Clear `sessionStorage` before each test. Run: `npm test`. Expected: FAIL, `src/mode.ts` does not exist.

- [ ] **Step 3: Implement `src/origin.ts` and `src/mode.ts`**

`bgbui` only counts on the path `/`. If `sessionStorage` throws, `decideMode` behaves as if no flag is set. Run: `npm test`. Expected: PASS.

- [ ] **Step 4: Write the fake GameBanana and the failing browser tests**

`tests/fixtures/server.mjs` listens on 47200. HTML pages contain `#BodyWrapper > nav#PrimaryNav + section#MainContent > h1`, `aside#SecondaryNav`, and end with `<script src="/late.js">`, which sets `document.documentElement.dataset.late`. The end of the page is sent 150 ms after the start, so a stopped page can be told apart. `/challenge` has none of those ids. `/apiv13/*` serves `tests/fixtures/api/<name>.json`, or 404 with `{"_sErrorCode":"NOT_FOUND"}`.

`tests/e2e/extension.ts` starts Chromium with `launchPersistentContext('', { channel: 'chromium', args: ['--disable-extensions-except=…', '--load-extension=…'] })`. Playwright's locators see into open shadow roots, so tests use normal locators.

```ts
test('our view replaces the page', async ({ page, server }) => {
  await page.goto('/?bgbui=settings', { waitUntil: 'commit' });
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.locator('#PrimaryNav')).toHaveCount(0);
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
  await expect(page.locator('bgbui-bar, bgbui-original')).toHaveCount(0);
});
```

Run: `npm run build:test && npm run test:e2e`. Expected: FAIL, nothing is replaced or hidden.

- [ ] **Step 5: Implement the content script and its parts**

`content.ts` has `runAt: 'document_start'` and `cssInjectionMode: 'ui'`. `decideMode` and `replacePage` must run before the first `await`. It does nothing when `document.contentType` is not `text/html`.

- `replacePage`: `window.stop()`, then an empty document with a `<title>`, a viewport `<meta>` and `<html lang="en">`. The view itself is a heading for now.
- `hideOriginalBars`: a `<style>` for `#PrimaryNav, #SecondaryNav, #SiteMenu { display: none !important }`, plus `56px` of space at the top of `body`. It is added right away and removed again if `isGameBananaPage()` is false once the document is ready. A GameBanana page is one with `#PrimaryNav`.
- `mountUi`: `createShadowRootUi` with `position: 'inline'`, `anchor: 'body'`, `append: 'first'`. Fonts do not load from inside a shadow root, so Geist is added to `document.fonts` with `new FontFace(...)`.
- `OriginalButton`: fixed at the bottom left. When `failed` is true it also says "BetterGBUI could not show this page, so this is GameBanana's own version."

Run: `npm run build:test && npm run test:e2e`. Expected: PASS.

- [ ] **Step 6: Cover the three modes in Firefox**

`tests/firefox/modes.test.mjs` zips `.output/firefox-mv2-test`, installs it as a temporary add-on in headless Firefox through selenium, and repeats the first three tests above. Loading our view never fires `load`, so set `pageLoad` to 4000 ms and ignore that timeout for replaced pages only.

Run: `npm run test:firefox`. Expected: PASS.

- [ ] **Step 7: Commit** as "Add the extension with its three page modes".

---

### Task 2: Data client, tab cache and the logged-in check

**Files:**
- Create: `src/api/client.ts`, `src/api/types.ts`, `src/session.ts`, `scripts/check-live.mjs`, `tests/fixtures/api/*.json`
- Test: `tests/unit/client.test.ts`, `tests/unit/session.test.ts`

**Interfaces:**
- Produces, in `src/api/client.ts`:

```ts
export class ApiError extends Error { constructor(public kind: 'http' | 'timeout' | 'shape' | 'network', public status?: number) }
export function apiGet<T>(path: string, timeoutMs?: number): Promise<T>;   // default 10000
export function apiPatch(path: string, body?: object): Promise<void>;
```

- Produces, in `src/session.ts`:

```ts
export interface Account { loggedIn: boolean; id: number | null; avatar: string | null; points: number; games: Game[]; trending: Game[]; version: { name: string; url: string } | null; unseen: { notifications: boolean; activity: boolean; messages: boolean }; hasShortcuts: boolean }
export interface Game { id: number; name: string; icon: string; url: string }
export function cachedAccount(): Account | null;
export function loadAccount(path: string): Promise<Account>;   // Member/UiConfig, then caches
export function withheldCount(): Promise<number>;               // Member/Reminders/Summary, at most once per 5 minutes
export function clearAccount(): void;
```

- [ ] **Step 1: Write the fixtures.** One made-up JSON file per request in the "Data behind it" table of `docs/gamebanana-navigation.md`, with the field names given there. `SettingsPortal` holds all 66 items from `docs/gamebanana-settings.md` with `{id}` as `1000001`. `UiConfig` exists for a member with seven games and for a guest.

- [ ] **Step 2: Write the failing tests**

```ts
test('http errors carry their status', () => expect(apiGet('x')).rejects.toMatchObject({ kind: 'http', status: 403 }));   // fetch stubbed to 403
test('html instead of json is a shape error', () => expect(apiGet('x')).rejects.toMatchObject({ kind: 'shape' }));
test('an error body is an error', () => expect(apiGet('x')).rejects.toMatchObject({ kind: 'http' }));                      // 200 with _sErrorCode
test('slow answers time out', () => expect(apiGet('x', 20)).rejects.toMatchObject({ kind: 'timeout' }));
test('requests use the visitor\'s login', () => { /* fetch called with `${ORIGIN}/apiv13/x` and credentials: 'include' */ });
test('games follow the member\'s own order, new ones last', () => { /* ordering [3, 1], games 1 2 3 -> 3 1 2 */ });
test('a guest answer clears the cache', async () => { /* cached member, then guest fixture -> cachedAccount()?.loggedIn is false and id null */ });
test('the withheld count is fetched once in five minutes', async () => { /* fake timers: two calls one request, a third after 300001 ms makes a second */ });
test('logging out clears everything', () => { clearAccount(); expect(Object.keys(sessionStorage).filter((k) => k.startsWith('bgbui:account') || k.startsWith('bgbui:withheld'))).toEqual([]); });
```

Run: `npm test`. Expected: FAIL.

- [ ] **Step 3: Implement both files.** Cache keys are `bgbui:account` and `bgbui:withheld`. `hasShortcuts` is true when an entry of `_aEnabledUnlocks` names shortcuts. Missing optional fields become empty values; a missing `_bIsLoggedIn` is a `shape` error. Run: `npm test`. Expected: PASS.

- [ ] **Step 4: Write `scripts/check-live.mjs`.** It opens hidden Chromium with the real build loaded, blocks every request to GameBanana that is not GET, HEAD or OPTIONS using `.claude/browser-guard.ts`, and prints one PASS or FAIL line per check. It never prints names, numbers or message contents.
  - Guest, in a fresh profile: `/mods` has `#PrimaryNav`, `#SecondaryNav` and `#MainContent`; `Member/UiConfig`, `Util/Search/Suggestions` and `Member/Navigator/Installers` answer with the fields we use.
  - With `--account`, using the profile in `.browser/profile`: the login is recognised from our stopped page, and `SettingsPortal` returns items.

- [ ] **Step 5: Run the logged-in check.** Close Claude's `browser` first, because only one program can use that profile.

Run: `npm run build && node scripts/check-live.mjs && node scripts/check-live.mjs --account`
Expected: every line PASS. If the login is not recognised from a stopped page, stop and report it: the design depends on it.

- [ ] **Step 6: Commit** as "Add the data client and live checks".

---

### Task 3: The 66 items, the page links and search

**Files:**
- Create: `src/nav/places.ts`, `src/nav/links.ts`, `src/nav/search.ts`
- Test: `tests/unit/places.test.ts`, `tests/unit/links.test.ts`

**Interfaces:**
- Consumes: `SectionKey`, `View`, `gb`.
- Produces:

```ts
// places.ts
export type PlaceKey = SectionKey | 'activity' | 'people' | 'status' | 'uploads' | 'bell' | 'menu';
export interface Item { key: string; place: PlaceKey; group: string; name: string; desc: string; original: string; href: string; count: number | null }
export const PLACES: Record<PlaceKey, { title: string; icon: string }>;
export const SECTIONS: SectionKey[];                                  // in display order, 'other' last
export function itemKey(url: string): string;                         // '/members/settings/identity/1000001' -> 'settings/identity'
export function resolveItems(portal: SettingsPortal): Item[];         // in our order, unknown items last under 'other'
export function whereText(item: Item): string;                        // 'Settings, Account and security' or 'My activity'
export function placeOfPage(url: URL, memberId: number | null): Item | null; // the known item one of the member's own pages belongs to
// links.ts
export interface NavLink { name: string; href: string; external?: boolean }
export const BROWSE: NavLink[];
export const ALL_PAGES: { title: string; links: NavLink[] }[];
// search.ts
export function matches(query: string, ...fields: string[]): boolean; // every word must occur in some field, ignoring case
```

- [ ] **Step 1: Write the failing tests**

```ts
const items = resolveItems(portalFixture);
test('every item has a place of its own', () => { expect(items).toHaveLength(66); expect(items.filter((i) => i.place === 'other')).toEqual([]); });
test('items are where the design puts them', () => expect(countBy(items, 'place')).toEqual({ account: 10, privacy: 3, appearance: 5, profile: 15, creating: 3, activity: 17, people: 4, status: 6, uploads: 1, bell: 1, menu: 1 }));
test('delete account comes last', () => expect(items.filter((i) => i.place === 'account').at(-1)!.name).toBe('Delete account'));
test('translated titles do not matter', () => { /* every _sTitle replaced by 'x' -> same keys, places, names and original names */ });
test('unknown items are kept', () => { /* extra { _sTitle: 'Pets', _sDescription: 'Your pets', _sUrl: '/members/settings/pets/1000001' } -> place 'other', name 'Pets', desc 'Your pets' */ });
test('missing items are left out', () => { /* portal without Exchange -> 65 items, none with key 'cc/exchange' */ });
test('counts come along', () => expect(items.find((i) => i.key === 'cc/withholds')!.count).toBe(1));
test.each([['gsa', ['Announcement on all your submissions']], ['NAVOPTIONS', ['Layout and navigation']], ['email avatar', ['Name, email and avatar']]])('search %s', (q, names) => { /* matches(q, name, original, desc, whereText) */ });
test('a settings page knows its item', () => { expect(placeOfPage(new URL(gb('/members/settings/identity/1000001')), 1000001)!.place).toBe('account'); expect(placeOfPage(new URL(gb('/members/1000001')), 1000001)).toBeNull(); });
test('another member\'s page has no place', () => expect(placeOfPage(new URL(gb('/members/lists/likes/1000002')), 1000001)).toBeNull());
test('browse is short', () => expect(BROWSE.map((l) => l.name)).toEqual(['Mods', 'Games', 'Discussions', 'Ideas', 'Wikis', 'Clubs', 'Studios', 'Members']));
test('no navigation link is lost', () => { /* each path in the hamburger and footer tables of docs/gamebanana-navigation.md, read from the file, occurs in ALL_PAGES, except /add and {latest} */ });
```

Run: `npm test`. Expected: FAIL.

- [ ] **Step 2: Implement.** Names, descriptions, groups and order come from `docs/superpowers/specs/2026-12-30-settings-names.js`; each item's key comes from its path in `docs/gamebanana-settings.md`. The mod managers and "What's new" need data, so they are not in `ALL_PAGES`; Task 6 adds them. The external addresses for Network and Follow GameBanana are in the table below. Run: `npm test`. Expected: PASS.

| Name | Address |
| --- | --- |
| gbAPI | `https://www.postman.com/s0nought/workspace/gb-api-v12` |
| gbAPI (old) | `https://api.gamebanana.com/` |
| genr8rs | `https://genr8rs.com/` |
| banana.org | `https://banana.org/` |
| Discord | `https://discord.gg/h5xJv9M` |
| Steam | `https://steamcommunity.com/groups/gamebanana` |
| Bluesky | `https://bsky.app/profile/gamebanana.bsky.social` |
| Twitter | `https://twitter.com/gamebanana` |
| YouTube | `https://youtube.com/user/gamebananasite` |
| Facebook | `https://facebook.com/GameBanana` |

- [ ] **Step 3: Commit** as "Map GameBanana's settings and links to their new places".

---

### Task 4: Top bar with Browse, search, games and Upload

**Files:**
- Create: `src/ui/Icon.vue`, `src/ui/MenuButton.vue`, `src/ui/bar/TopBar.vue`, `src/ui/bar/BrowseMenu.vue`, `src/ui/bar/SearchBox.vue`, `src/ui/bar/GamesMenu.vue`
- Modify: `src/ui/base.css`, `entrypoints/content.ts` (mount `TopBar` as `bgbui-bar` on framed pages and above our views)
- Test: `tests/e2e/bar.spec.ts`

**Interfaces:**
- Consumes: `cachedAccount`, `loadAccount`, `apiGet`, `BROWSE`, `viewHref`.
- Produces: `MenuButton` with props `label: string`, `icon?: string`, `iconOnly?: boolean`, `dot?: 'new' | 'warning'`, `dotLabel?: string`, `align?: 'left' | 'right'`, event `open`, and a default slot for the panel. `Icon` with prop `name: string`, a Lucide file name. `TopBar` has no props; account menus are added in Task 5.

- [ ] **Step 1: Write the failing tests**

```ts
test('menus work by click and keyboard', async ({ page }) => { /* hover 'Browse': no panel; click: 'Mods' link visible, aria-expanded true; Escape: panel gone, 'Browse' focused; opening 'My games' closes 'Browse'; a click on the page closes it */ });
test('search suggests words and opens the results page', async ({ page }) => { /* type 'son': suggestions from the fixture; Enter -> URL /search?_sSearchString=son; picking 'sonic frontiers' -> ?_sSearchString=sonic%20frontiers or with + */ });
test('typing fast shows only the last answer', async ({ page, server }) => { /* 'so' delayed 400 ms, 'son' immediate -> list belongs to 'son' after 600 ms */ });
test('followed games are one click away', async ({ page }) => { /* seven games: five icons with the game's name as label, all seven in My games, 'Order of your games' -> /members/settings/subbedgameorder/1000001 */ });
test('a game opens to its sections', async ({ page, server }) => { /* no NonEmptySections request until the first game is opened, then its section links show */ });
test('no followed games', async ({ page }) => { /* 'You do not follow any games yet.' and a link to /games */ });
test('forty followed games stay inside the window', async ({ page }) => { /* panel bottom <= viewport height, last game reachable by scrolling the panel */ });
test('guests get log in, sign up and trending games', async ({ page }) => { /* 'Log in', 'Sign up', 'Trending games'; no bell, messages or avatar */ });
test('an expired login switches to the guest bar', async ({ page, server }) => { /* load once as member, then serve the guest UiConfig and reload -> 'Log in' visible */ });
test('upload goes to GameBanana\'s own flow', async ({ page }) => { /* link 'Upload' -> /add */ });
test.each([360, 900, 1440])('fits at %i pixels', async () => { /* document scrollWidth <= width, game icons hidden below 1100 */ });
```

Run: `npm run build:test && npm run test:e2e`. Expected: FAIL.

- [ ] **Step 2: Implement.** The bar draws from `cachedAccount()` at once and updates when `loadAccount(location.pathname)` answers. Without a cache it shows everything that does not depend on the account. It is 56px high and fixed to the top, with `z-index: 99999`. Below 760px the search moves to a second row, and the space above framed pages grows with it. Suggestions wait 150 ms after the last key. `.mockups/v2` has the look, if it is available. Run the same command. Expected: PASS.

- [ ] **Step 3: Commit** as "Add the new top bar".

---

### Task 5: Bell, messages and avatar menu

**Files:**
- Create: `src/ui/bar/BellMenu.vue`, `src/ui/bar/MessagesMenu.vue`, `src/ui/bar/AvatarMenu.vue`
- Modify: `src/ui/bar/TopBar.vue`
- Test: `tests/e2e/account-menus.spec.ts`

**Interfaces:**
- Consumes: `MenuButton`, `apiGet`, `apiPatch`, `withheldCount`, `clearAccount`, `showOriginal`, `originalHref`, `viewHref`.
- Produces: nothing later tasks use.

- [ ] **Step 1: Write the failing tests**

```ts
test('the bell lists notifications', async ({ page }) => { /* dot labelled 'New notifications' when unseen; opening shows each notification linking to its _sProfileUrl, unseen ones marked; then 'Reminders' and 'Activity feed' */ });
test('names are shown as text', async ({ page }) => { /* a notification named '<img src=x onerror="document.documentElement.dataset.hacked=1">' is visible literally and data-hacked is never set */ });
test('activity is marked as seen when used', async ({ page, server }) => { /* clicking 'Activity feed' sends one PATCH Member/Activity/MarkAsSeen, only when it was unseen, and still opens /activity */ });
test('opening messages marks them as seen', async ({ page, server }) => { /* one PATCH Member/Navigator/MarkAsSeen with {"_sPane":"Messages"} when unseen, none when there is nothing new */ });
test('messages link to all three places', async ({ page }) => { /* 'Profile messages' /members/messages/1000001, 'Posts' /members/submissions/posts/1000001, 'Legacy PMs' /pms */ });
test('the avatar menu has everything in order', async ({ page }) => { /* header: name and points -> /members/stats/points/1000001; links in order: Your profile, My uploads, My activity, People, Account status, Settings, View original page, Log out */ });
test('withheld submissions give a warning', async ({ page }) => { /* dot labelled '1 withheld submission', '1' beside Account status; neither with a count of 0 */ });
test('staff tools only for staff', async ({ page, server }) => { /* absent when Manage and Admin answer with _sErrorCode; present when Manage answers with data, and it opens the original page */ });
test('own shortcuts', async ({ page }) => { /* 'Your shortcuts' -> /members/settings/shortcuts/1000001 only when hasShortcuts */ });
test('view original page', async ({ page }) => { /* on /mods/123: same page with #PrimaryNav visible; from our Settings: /members/settings/1000001 with #PrimaryNav visible */ });
test('logging out forgets the account', async ({ page }) => { /* 'Log out' goes to /members/account/logout and no bgbui:account key is left */ });
test('one failing menu does not break the bar', async ({ page, server }) => { /* PersonalNotifications answers 500: 'Notifications could not be loaded.' with a link 'Open GameBanana's own page', and the avatar menu still works */ });
```

Run the browser tests. Expected: FAIL.

- [ ] **Step 2: Implement.** Menus fetch when opened, not before. The staff check runs once per tab, when the avatar menu is first opened. The name comes from `Member/Navigator/Personal`. A notification shows `_aFocus._sName` and GameBanana's own description when `_aNotifications` has one; if the shape is not recognised, only the name and link. A conversation whose shape is not recognised is left out, and the three links always show. Failed `PATCH` calls are ignored. The error line's link opens the original page for this tab. Run the same command. Expected: PASS.

- [ ] **Step 3: Commit** as "Add the bell, messages and avatar menus".

---

### Task 6: Settings, account views and All pages

**Files:**
- Create: `src/ui/ItemRows.vue`, `src/ui/views/router.ts`, `src/ui/views/ViewsApp.vue`, `src/ui/views/SettingsView.vue`, `src/ui/views/PlaceView.vue`, `src/ui/views/UploadsView.vue`, `src/ui/views/AllPagesView.vue`
- Modify: `entrypoints/content.ts`
- Test: `tests/e2e/views.spec.ts`

**Interfaces:**
- Consumes: `resolveItems`, `PLACES`, `SECTIONS`, `whereText`, `matches`, `ALL_PAGES`, `parseView`, `viewHref`.
- Produces: `useView(): Ref<View>` and `goTo(view: View): void` in `router.ts`; `ViewsApp` with props `view: View` and events `ready` and `failed`, which Task 8 uses.

- [ ] **Step 1: Write the failing tests**

```ts
test('settings shows its five sections', async ({ page }) => { /* links: Account and security, Privacy and content, Site appearance, Your profile, Creating; no 'Other'; the current one has aria-current="page"; Your profile has the headings 'Shown on your profile' and 'Layout and style' */ });
test('all 66 items can be reached', async ({ page }) => { /* collect every item link from the five sections, activity, people, status and uploads, plus Reminders in the bell and Log out in the avatar menu: 66 different addresses, equal to those in the SettingsPortal fixture */ });
test('find a setting', async ({ page }) => { /* 'gsa' -> 1 result, 'Announcement on all your submissions', text 'Settings, Creating' and 'Called GSA on GameBanana'; 'liked' finds the item in My activity; 'zzz' -> 'Try another word, or the name GameBanana uses for it.'; clearing it brings the section back */ });
test('unknown items appear under Other', async ({ page, server }) => { /* extra Pets item -> section 'Other' with it */ });
test('moving between views does not reload', async ({ page }) => { /* set window.__same = 1 through a page script attribute, click 'Privacy and content', then 'People' in the avatar menu: still there; address follows; Back twice returns to the first section */ });
test('our links open in a new tab', async ({ page, context }) => { /* middle click on 'Creating' opens a tab whose address is /?bgbui=settings/creating and shows that section */ });
test('uploads', async ({ page }) => { /* All your submissions; one row per type from Navigator/Submissions with its count; Collections, Contributions, Bitpit, Stamps */ });
test('people shows open buddy requests', async ({ page }) => { /* the number from Member/BuddyOverview beside Buddies */ });
test('all pages', async ({ page, server }) => { /* works for guests; every ALL_PAGES group and link; 'What's new' with the version; mod managers are requested only once that group is opened and show name and link; searching 'dmca' leaves one link */ });
test('views fit from 360 pixels', async ({ page }) => { /* no sideways scrolling at 360, 900 and 1440 for every view */ });
```

Run the browser tests. Expected: FAIL.

- [ ] **Step 2: Implement.** `goTo` uses `history.pushState`; a `popstate` listener updates `useView()`. Only plain left clicks on our own view links are intercepted, so new tabs and copied links keep working. Item rows show name, description and count; search results also show `whereText` and GameBanana's name when it differs. The page title follows the view, for example "Privacy and content - Settings". Focus moves to the view's heading after a change. Run the same command. Expected: PASS.

- [ ] **Step 3: Commit** as "Add Settings, the account views and All pages".

---

### Task 7: GameBanana's own settings pages inside our Settings

**Files:**
- Create: `src/ui/SettingsSide.vue`
- Modify: `entrypoints/content.ts`, `src/framed.ts`
- Test: `tests/e2e/settings-pages.spec.ts`

**Interfaces:**
- Consumes: `placeOfPage`, `SECTIONS`, `PLACES`, `viewHref`, `mountUi`.
- Produces: `makeRoom(side: 'left' | 'top', px: number): () => void` in `src/framed.ts`.

- [ ] **Step 1: Write the failing tests**

```ts
test('a settings form sits beside our sections', async ({ page }) => { /* /members/settings/identity/1000001: the page's own form is visible, the five sections are links to our views with 'Account and security' current, and 'Back to Account and security' goes to ?bgbui=settings/account */ });
test('the form does not overlap our list', async ({ page }) => { /* at 1440: list right edge <= form left edge; at 700: list bottom edge <= form top edge */ });
test('activity pages only get a way back', async ({ page }) => { /* /members/lists/likes/1000001: 'Back to My activity', no section list */ });
test('NavOptions explains itself', async ({ page }) => { /* /members/settings/navoptions/1000001 shows 'Options for the top bar and account icons only affect GameBanana's original pages.'; identity does not */ });
test('someone else\'s pages get nothing extra', async ({ page }) => { /* /members/1000002 and /members/lists/likes/1000002: no list, no way back */ });
test('the original form still saves by itself', async ({ page, server }) => { /* submitting the fixture form sends its own POST once, with its fields unchanged */ });
```

Run the browser tests. Expected: FAIL.

- [ ] **Step 2: Implement.** From 1100px wide the list is a fixed column on the left; below that it is a row under the bar. The member number comes from `cachedAccount()`, or from `loadAccount` when nothing is cached yet. Our elements are never put inside GameBanana's form or `#MainContent`. Run the same command. Expected: PASS.

- [ ] **Step 3: Commit** as "Frame GameBanana's settings forms with our sections".

---

### Task 8: Falling back when something goes wrong

**Files:**
- Create: `src/fallback.ts`
- Modify: `entrypoints/content.ts`, `src/framed.ts`, `src/ui/views/ViewsApp.vue`
- Test: `tests/e2e/fallback.spec.ts`, `tests/unit/fallback.test.ts`

**Interfaces:**
- Consumes: `fallBackOnce`, `originalHref`, `ApiError`, the `ready` and `failed` events of `ViewsApp`.
- Produces: `openOriginalAfterFailure(memberId: number | null): void` and `watchBar(host: HTMLElement | null, undo: () => void, ms?: number): void` (default 3000).

- [ ] **Step 1: Write the failing tests**

```ts
for (const [name, reply] of [['an error', { status: 500 }], ['a Cloudflare page', { status: 403, body: '<html>' }], ['an unexpected answer', { body: { nope: 1 } }]] as const)
  test(`${name} opens the original once`, async ({ page, server }) => { /* SettingsPortal gives reply: ends on /members/settings/1000001 with #PrimaryNav and the notice; the server saw at most two page loads; opening Settings again tries ours again */ });
test('no answer within ten seconds', async ({ page, server }) => { /* SettingsPortal delayed 11 s: original by 12 s */ });
test('Back skips the failed page', async ({ page }) => { /* /mods/123 -> Settings fails -> original; Back -> /mods/123 */ });
test('an error while drawing', async ({ page, server }) => { /* a portal item with _sUrl: null makes resolveItems throw: original with the notice */ });
test('logged-out visitors go to the login page', async ({ page }) => { /* guest on ?bgbui=people -> /members/account/login, framed */ });
test('bars return when ours does not appear', () => { /* fake timers: host missing or not connected after 3000 ms -> undo called once; connected -> never */ });
test('All pages works without the feed', async ({ page, server }) => { /* UiConfig 500: links still shown, no fallback */ });
```

Run: `npm test` and the browser tests. Expected: FAIL.

- [ ] **Step 2: Implement.** Use `location.replace`, so the failed page leaves no history entry. A view counts as shown on `ready`, which `ViewsApp` emits once its data is on the page. Errors come from `app.config.errorHandler`, rejected data calls and the 10-second limit; only the first one acts. After `ready`, a later failure shows a message in place instead of leaving the page. The member number comes from the cache or from the address. Run the same commands. Expected: PASS.

- [ ] **Step 3: Commit** as "Fall back to the original page when ours fails".

---

### Task 9: Firefox, live checks and instructions

**Files:**
- Create: `tests/firefox/interface.test.mjs`
- Modify: `scripts/check-live.mjs`, `README.md`, `CLAUDE.md`

- [ ] **Step 1: Cover the interface in Firefox.** Against the fake server: open the avatar menu, go to Settings, find `gsa`, open the identity form, and go back. Run: `npm run test:firefox`. Expected: PASS.

- [ ] **Step 2: Extend the live check.** With `--account`: every item in the live `SettingsPortal` is known, listed by key if not; the bar, all six views and one settings form show; no request other than a read was attempted, apart from Cloudflare's own under `/cdn-cgi/`. It never opens the Scrubber or logout pages.

Run: `npm run build && node scripts/check-live.mjs && node scripts/check-live.mjs --account`. Expected: every line PASS.

- [ ] **Step 3: Look at it.** Save screenshots of the bar with each menu open and of every view at 1440, 900 and 360 pixels from the fake server, look at each one, and fix what is wrong.

- [ ] **Step 4: Write the instructions.** `README.md`: what it does, how to build it, how to load `.output/chrome-mv3` in a Chromium browser and `.output/firefox-mv2/manifest.json` through `about:debugging` in Firefox, that Firefox forgets it on restart, and how to run the tests. `CLAUDE.md`: one line each for npm, TypeScript 5.9 because of `vue-tsc`, and rebuilding with `npm run build:test` before the browser tests.

- [ ] **Step 5: Run everything**

Run: `npm run check && npm test && npm run build:test && npm run test:e2e && npm run test:firefox && npm run build`
Expected: all pass.

- [ ] **Step 6: Commit** as "Add Firefox coverage and instructions".

- [ ] **Step 7: Hand over to the user.** Ask them to load it in Helium and Firefox while logged in, and to check two things that cannot be tested here: whether Firefox keeps showing its loading spinner on our views, and whether the login is recognised in Firefox. Record the spinner result under Risks in the design, because stage 2 depends on it.
