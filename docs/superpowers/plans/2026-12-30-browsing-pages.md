# Browsing pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace GameBanana's home, game, list, search and community pages with our own.

**Architecture:** `src/mode.ts` maps GameBanana's addresses to views, which `ViewsApp` draws as in stage 1. `src/api/entries.ts` turns GameBanana's records into one `Entry` shape and `src/api/lists.ts` describes every list as a `ListSource`. All pages share one endless list component, one toolbar and one set of tiles and lines under `src/ui/browse`.

**Tech Stack:** TypeScript 5.9, Vue 3.5, WXT, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-30-browsing-pages-design.md`. The look is in `.mockups/v3` (`main.js`, `style.css`).

## Global Constraints

- Access to `https://gamebanana.com/*` only, plus pictures and sounds the pages show. No analytics.
- Only `POST Game/{id}/Subscription/Add` and `DELETE Subscription/{id}` change the account.
- Anything whose `_sInitialVisibility` is not `show` is covered, and its real picture is not requested before a click.
- Text by others is text. Welcome text and rules pass through `safeHtml`.
- Text on artwork has a contrast of at least 4.5 to 1. The carousel turns every 7 seconds.
- At most 15 entries per request and one page at a time per list.
- Desktop first, usable from 360 px wide, visible keyboard focus.

## Review Focus

- A record without a picture, author, game, category or dates must still show, without "undefined".
- Two quick changes of order or filter: the slower first answer must not overwrite the second.
- Back from a mod or a category returns to the same place in the list.
- A name with a comma, `&` or `%` in the name filter or the search finds that text.
- A game or category that does not exist opens GameBanana's own page and does not loop.

---

### Task 1: Addresses

**Files:** Modify `src/mode.ts`, `src/ui/views/router.ts`, `docs/gamebanana-navigation.md`; Create `src/nav/models.ts`; Test `tests/unit/mode.test.ts`, `tests/unit/models.test.ts`

**Interfaces — Produces:**
- `models.ts`: `interface Section { model: string; slug: string; name: string; one: string; icon: IconName; flat?: boolean; deep?: boolean }`, `SECTIONS_BY_MODEL: Record<string, Section>`, `bySlug(slug): Section | undefined`, `sectionOf(model): Section` (falls back to the model's own name).
- `mode.ts`: `View` becomes a union on `name`: the account views as before, plus `home`, `games`, `{ name: 'featured'; model }`, `{ name: 'section'; model }`, `{ name: 'game'; id; tab }`, `{ name: 'category'; model; id }`, `{ name: 'search' }`, `{ name: 'community'; tab }`. `parseView(url)`, `viewHref(view)`, `originalHref(url, visitor)` keep their signatures.
- `router.ts`: `goTo(href: string)`, `useAddress(): Ref<URL>`, `setQuery(change: Record<string, string | null>)` (replaces the address without a new history entry).

- [ ] Tests: every row of the spec's address table parses to its view and back; unknown sections, `/mods/123`, `/games/abc` and `/?x=1` with a hash of `#ccpa-optout` stay framed or, for `/` with other parameters, home; `originalHref` for each kind.
- [ ] Watch them fail, implement, watch them pass, commit "Map GameBanana's addresses to the browsing pages".

### Task 2: Records and lists

**Files:** Create `src/api/entries.ts`, `src/api/lists.ts`, `src/api/games.ts`, `src/ui/format.ts`, `src/ui/safeHtml.ts`; Modify `src/api/client.ts`; Test `tests/unit/entries.test.ts`, `lists.test.ts`, `games.test.ts`, `format.test.ts`, `safeHtml.test.ts`

**Interfaces — Produces:**
- `interface Entry { key; id; model; kind; name; url; by; byUrl; avatar; game?: { id; name; icon; url }; category; covered; picture; wide; blurred; audio; likes; views; posts; added; updated; state; progress; bounty; items; featured; period; about; votes }`, `toEntry(record): Entry | null`.
- `interface Page<T> { items: T[]; total: number; done: boolean; sections?: SectionCount[] }`, `type ListSource<T> = (page: number) => Promise<Page<T>>`, and the sources `sectionList`, `gameFeed`, `homeFeed`, `featuredList`, `replyList`, `searchList`.
- `interface Query { sort: string; filters: Record<string, string> }`, `readQuery(url): Query`.
- `games.ts`: `loadGame(id): Promise<GamePage>`, `loadConfig(model): Promise<ListConfig>`, `loadCategories(model, { game } | { parent }, order, empty)`, `categoryPath(model, id, roots)`, `subscribe(game)`, `artwork(id)`.
- `client.ts`: `apiSend(method, path, body?)` that returns the answer.

- [ ] Tests from real answers with made-up names: missing fields, `warn`, `hide` and missing visibility, a sound, a WiP, a game from its address when it has no id, a comma in a name filter, an empty page, `safeHtml` against scripts, event attributes, `javascript:` links and styles.
- [ ] Red, green, commit "Read GameBanana's lists and games".

### Task 3: Section lists

**Files:** Create `src/ui/browse/` with `EntryTile.vue`, `EntryLines.vue`, `EntryList.vue`, `ListToolbar.vue`, `FilterPanel.vue`, `Chips.vue`, `Crumbs.vue`, `useList.ts`, `browse.css`; `src/ui/views/SectionView.vue`; Modify `Icon.vue`, `ViewsApp.vue`, the fake site; Test `tests/e2e/lists.spec.ts`, `tests/unit/useList.test.ts`

**Interfaces — Produces:** `useList<T>(source: () => ListSource<T>, key: () => string)` with `items, total, state ('loading'|'ready'|'failed'|'done'), more(), retry()`; views emit `ready` and `failed`.

- [ ] Browser tests: `/mods` shows tiles and loads more on scrolling; order and filters land in the address and survive a reload; covered entries request no real picture until clicked; a failed second page keeps the first and can be retried; Back restores the place; `/questions/games/1` uses lines; a sound plays and stops the previous one.
- [ ] Red, green, commit "Replace the lists of every section".

### Task 4: The game page

**Files:** Create `src/ui/views/GameView.vue`, `src/ui/browse/{GameHead,GameTabs,CategoryColumn,Carousel,Artwork,GetStarted,AboutGame,ReplyList}.vue`; Test `tests/e2e/game.spec.ts`

- [ ] Browser tests: header, tabs and counts; "Mods only"; Trending gives way to New with a filter; three levels of categories with breadcrumbs; find a category on every level; the carousel turns after 7 s, waits under the pointer and stops when paused; Subscribe sends one request and turns into Subscribed, and a guest goes to the login page; Get started, Rules, About, Latest replies, Collections and Featured; no artwork gives a plain page; a missing game opens the original once.
- [ ] Red, green, commit "Replace the pages of a game".

### Task 5: Home, games and featured

**Files:** Create `src/ui/views/{HomeView,GamesView,FeaturedView}.vue`, `src/ui/browse/{GameTiles,GamePicker,StoryList}.vue`; Test `tests/e2e/home.spec.ts`

- [ ] Browser tests: the twelve picks in order; games sets and picker with the keyboard; hidden games are sent along and remembered; "Only games I follow" for members only; another artwork on the next visit; one failing block leaves the rest standing.
- [ ] Red, green, commit "Replace home, the games and the featured page".

### Task 6: Search

**Files:** Create `src/ui/views/SearchView.vue`; Modify `src/ui/bar/SearchBox.vue`; Test `tests/e2e/search.spec.ts`

- [ ] Browser tests: term, section, game, order and fields end up in the address and the request; sections with counts; games row; no results; a term with `&`; the bar's button.
- [ ] Red, green, commit "Replace search".

### Task 7: Community

**Files:** Create `src/ui/views/CommunityView.vue`; Modify `src/nav/links.ts`; Test `tests/e2e/community.spec.ts`

- [ ] Browser tests: spotlight with studios and clubs, each tab, replies per section, posts open GameBanana's own page.
- [ ] Red, green, commit "Replace the community pages".

### Task 8: Proof

**Files:** Modify `scripts/check-live.mjs`, `tests/firefox/interface.test.mjs`, `README.md`, `docs/gamebanana-navigation.md`

- [ ] The live check visits every page of this stage as a guest and passes.
- [ ] Pictures at 1440, 900 and 360 px next to the mockup, no sideways scrolling, contrast on artwork at least 4.5.
- [ ] `npm run check`, `npm test`, both browser sets green. Commit "Check the browsing pages on the live site".
