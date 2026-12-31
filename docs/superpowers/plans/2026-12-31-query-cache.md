# Remembering what was loaded Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Load everything from GameBanana through TanStack Query, so known data shows at once and changes show everywhere.

**Architecture:** One `QueryClient` in `src/queries/client.ts` is shared by everything we mount. `useLoad` and `useList` keep what they return but become `useQuery` and `useInfiniteQuery` inside, and get a full key instead of a loose one. `useAct` becomes `useMutation` and gets the list of keys its change makes old. The main data of posts, members and games becomes queries too. A page never writes to its data directly any more, only through `change`, which writes to the cache.

**Tech Stack:** TypeScript 5.9, Vue 3.5, `@tanstack/vue-query` 5.108.9, WXT, Vitest, Playwright, selenium-webdriver.

**Spec:** `docs/superpowers/specs/2026-12-31-query-cache-design.md`.

## Global Constraints

- Install `@tanstack/vue-query@5.108.9`. The developer's npm refuses packages younger than 7 days, which may not be worked around.
- Fresh for 60 seconds, kept for 10 minutes after the last use. Both stand once, in `src/queries/client.ts`.
- Defaults of the client: `retry: false`, `refetchOnWindowFocus: false`, `refetchOnReconnect: false`, `networkMode: 'always'`, `shallow: true`.
- At most five requests at once, and never more requests for a page than before this plan.
- Data marked as old is not refreshed while it is on screen: `refetchType: 'none'`.
- Between tabs only keys are sent, never data.
- A failed refresh never replaces what is on screen.
- `useLoad` and `useList` keep the fields they return, so templates do not change.
- No test and no check writes to the real GameBanana.
- Work happens on `main`, as agreed. Nothing is pushed. `wxt.config.ts` is not changed.

## Review Focus

- You like something, leave within a minute and come back: the like is still there (Tasks 6 and 7).
- A slow refresh from before a change arrives after it: the change is not undone (Task 2).
- Back to a list of five pages: same length and place, no request. Opening the same list from a link: page one, one request at most (Task 3).
- The login expired or another account logged in while the page was open: nothing of the previous account shows on the next page (Task 5).
- GameBanana stops answering after a page was shown once: coming back shows it, and does not open the original page (Tasks 6 and 7).

---

### Task 1: The client, and requests that can be cancelled

**Files:** Modify `package.json`, `src/api/client.ts`, `src/ui/mount.ts`; Create `src/queries/client.ts`, `src/queries/keys.ts`; Test `tests/unit/client.test.ts`, `tests/unit/queries.test.ts`

**Produces:**
- `queryClient: QueryClient`, `FRESH = 60_000`, `KEPT = 600_000`.
- `apiGet<T>(path: string, options?: { timeoutMs?: number; signal?: AbortSignal }): Promise<T>` and `pageGet(path: string, signal?: AbortSignal): Promise<string>`.
- `keys`: `account`, `staff`, `withheld`, `portal(id)`, `menu(name)`, `post(model, id)`, `comments(model, id)`, `replies(comment)`, `member(id)`, `game(id)`, `category(model, id)`, `config(model)`, `feed(name)`, `search`. Each gives a readonly array, and a part of a thing starts with the key of the thing: `[...keys.member(5), 'likes']`.

- [ ] Tests in `client.test.ts`: a request with an aborted signal rejects with that signal's reason and not with an `ApiError`; one still waiting for its turn never reaches `fetch` and does not take up a place, so a sixth request starts when one of five is aborted; a timeout is still an `ApiError` of kind `timeout`.
- [ ] Tests in `queries.test.ts`: a failing query is tried once; nothing is asked again on `focus` and `online`; data of 59 seconds old is not asked for again on mount and of 61 seconds is.
- [ ] Red, green. `mountUi` uses `VueQueryPlugin` with `queryClient`, so the bar and the page share it.
- [ ] `npm run test:all`. Commit "Add TanStack Query and requests that can be cancelled".

### Task 2: Changes

**Files:** Create `src/queries/changes.ts`; Modify `src/ui/post/useAct.ts` and everything that calls it; Test `tests/unit/changes.test.ts`, `tests/unit/acts.test.ts`

**Produces:**
- `useAct(act: () => Promise<void>, changes?: () => QueryKey[]): Act`, built on `useMutation`. `Act` stays `{ busy, failed, run }`.
- `madeOld(keys: QueryKey[]): Promise<void>` marks them as old without refreshing what is on screen.
- `write<T>(key: QueryKey, change: (old: T) => T): Promise<void>` cancels a refresh that is under way, then changes the data if there is any.
- `after`: one function for each row of the design's table "After a change", such as `after.like(model, id, me): QueryKey[]`, `after.follow(model, id, me)`, `after.buddy(them, me)`, `after.points(model, id, me)`, `after.comment(model, id)`, `after.part(model, id, part)`, `after.guild(me)`.

- [ ] Tests: `after.*` gives the keys of its row in the table, and `after.follow('Game', 7, me)` has `keys.account`; `madeOld` causes no request for a query on screen, and one when it is mounted again; a refresh that answers after `write` does not undo it; a failed act marks nothing; two clicks send one request; a guest goes to the login page and nothing is sent.
- [ ] Red, green. Give every caller its `changes`.
- [ ] `npm run test:all`. Commit "Know what a change makes old".

### Task 3: Lists

**Files:** Modify `src/ui/browse/useList.ts`, `src/api/lists.ts` (`ListSource<T> = (page: number, signal?: AbortSignal) => Promise<Page<T>>`, passed on by `loadPage`), all callers of `useList`, `RowList.vue` and its callers; Test `tests/unit/useList.test.ts`, `tests/e2e/member-lists.spec.ts`, `tests/e2e/lists.spec.ts`

**Consumes:** `queryClient`, `keys`, `write`. **Produces:** `useList<T>(key: () => QueryKey, source: () => ListSource<T>, comesBack = true): List<T>`, with the same `List<T>` as now, plus `add(item: T)` which puts one on top.

- [ ] Every caller gives a full key, such as `[...keys.member(id), 'submissions', sort, down, name]`. A plain string no longer fits the type, so `npm run check` finds the ones that were forgotten.
- [ ] Change `useList.test.ts` to keys and keep every case it has. Add: a second `useList` with the same key shows the items at once and asks nothing; mounted anew it has only the first page; with `pagesToShow() > 1` and the pages in memory all of them show and nothing is asked, also when they are old; without them in memory all are asked for at the same time; after `drop` the next page skips nothing, and the item stays away when the list is mounted again.
- [ ] Browser tests: Overview, Submissions, Overview, Submissions on a profile asks for the list once, and the second time the tiles are there within 100 ms; a list of three pages, a post, then Back: same number of tiles, same place, no new request.
- [ ] Red, green. `npm run test:all`. Commit "Remember lists".

### Task 4: Parts of a page, games and categories

**Files:** Modify `src/ui/browse/useLoad.ts` and its callers, `src/api/games.ts`, `GameView.vue`, `SearchView.vue`, `Listing.vue`, `CategoryColumn.vue`, `homeArtwork.ts`; Test `tests/unit/useLoad.test.ts` (new), `tests/unit/games.test.ts`, `tests/e2e/game.spec.ts`

**Produces:** `useLoad<T>(load: (signal: AbortSignal) => Promise<T>, key: () => QueryKey): Loaded<T>`; the key is no longer optional. `kept<T>(key: QueryKey, load: (signal: AbortSignal) => Promise<T>): Promise<T>` in `client.ts` replaces `once` for what stays as long as the page is open.

- [ ] Tests for `useLoad`: data in memory shows at once; another key shows nothing of the previous one; a failed first load gives `failed`, a failed refresh keeps the data and gives no `failed`; `retry` asks again; leaving cancels.
- [ ] Tests for `kept`: asked once for the same key, and again after a failure.
- [ ] Browser test: from a game to another page of ours and back shows the game at once and asks nothing new.
- [ ] Red, green, remove `once`. `npm run test:all`. Commit "Remember parts of pages, games and categories".

### Task 5: The account, the bar and the account pages

**Files:** Modify `src/ui/account.ts`, `src/session.ts`, `BellMenu.vue`, `MessagesMenu.vue`, `GamesMenu.vue`, `AvatarMenu.vue`, `SearchBox.vue`, `AccountViews.vue`, `AllPagesView.vue`, `UploadsView.vue`, `PlaceView.vue`, `SettingsSide.vue`, `createEditor.ts`; Test `tests/unit/session.test.ts`, `tests/e2e/bar.spec.ts`, `tests/e2e/account-menus.spec.ts`

**Produces:** `account`, `refreshAccount()` and `reloadAccount()` keep their form, on top of the query `keys.account`. `forgetOthers()` in `client.ts` removes what is not on screen and marks the rest as old.

- [ ] Tests: `refreshAccount` twice at the same time asks once; another `id` than the one known before calls `forgetOthers`, the first answer in a tab without a known account does not; the withheld number and staff start from what the tab kept, and are not asked for again while that is good.
- [ ] Browser tests: a menu opened for the second time shows its rows at once and refreshes them; "Mark all as seen" stays after closing and opening it, also when a refresh was under way; the same word in the search box is asked for once; a profile, then an expired login, then another page: `Member/{id}/Config` and the like of the first account do not show.
- [ ] Red, green. `npm run test:all`. Commit "Remember the account and the menus".

### Task 6: Posts

**Files:** Modify `PostView.vue`, `src/ui/post/context.ts`, `PostActions.vue`, `FollowButton.vue` users, `ThankMenu.vue`, `CollectMenu.vue`, `AuthorActions.vue`, `OwnerTips.vue`, `VoteForm.vue`, `IssueItem.vue`, `CommentList.vue`, `CommentItem.vue`, `PostComments.vue`, `CommentReplies.vue`, `src/api/post.ts`, `src/api/comments.ts`; Test `tests/e2e/post.spec.ts`, `tests/e2e/post-acts.spec.ts`, `tests/e2e/comments.spec.ts`

**Produces:** `usePost()` gives `{ post, rights, change }`, with `change(patch: Partial<Post>): void`. `post` follows the cache and is `Readonly`, so `npm run check` finds every place that still writes to it. `useTalk()` gets the same `change`.

- [ ] Browser tests: a post seen before shows its title at once and asks nothing within a minute; like, go to another page and come back: still liked, with the new number; the same for subscribe, thank, vote and a new comment, which also shows in the other order; an answer to a refresh from before the like does not undo it; when `ProfilePage` fails after the post was shown once, coming back shows the post and not the original page; an open editor keeps its text during a refresh.
- [ ] Red, green. `npm run test:all`. Commit "Remember posts and what you did with them".

### Task 7: Members

**Files:** Modify `MemberView.vue`, `src/ui/member/context.ts`, `LatestPosts.vue`, `MemberTabs.vue`, `MemberHead.vue`, `BuddyButton.vue`, `DonateForm.vue`, `MemberNetwork.vue`, `MemberLists.vue`, `src/style/worn.ts`, `src/api/profile.ts`; Test `tests/e2e/member.spec.ts`, `tests/e2e/member-acts.spec.ts`, `tests/e2e/member-network.spec.ts`, `tests/e2e/style.spec.ts`

**Produces:** `useMember()` gives `change(patch: Partial<Profile>): void`, and `profile` is `Readonly`. `posted` is the list under the key of the Submissions tab, so the overview and the tab share one request. The style's address and GameBanana's page of the member are queries, and "Try again" asks for the one that failed.

- [ ] Browser tests: opening a profile asks `Submissions/Sublog` once, also after opening the tab; a profile seen before shows its name and numbers at once; subscribe, leave and come back: still subscribed; remove a buddy, then Overview: gone there too, and the number is lower; when `ProfilePage` fails after the profile was shown once, coming back shows the profile; from member 2 to member 3 nothing of 2 shows.
- [ ] Red, green. The style tests pass unchanged. `npm run test:all`. Commit "Remember profiles and what you did with them".

### Task 8: Other tabs of the browser

**Files:** Create `src/queries/tabs.ts`; Modify `changes.ts`, `account.ts`, `entrypoints/content.ts`; Test `tests/unit/tabs.test.ts`, `tests/e2e/tabs.spec.ts`, `tests/firefox/tabs.test.mjs`

**Consumes:** `madeOld`, `forgetOthers`. **Produces:** `tellTabs(keys: QueryKey[]): void` and `listenToTabs(): void`, over `localStorage` with the `storage` event, which only other tabs get, in both browsers. The entry is removed right after it is written.

- [ ] Unit tests: what is sent has only keys; a message that is no list of keys, or has a key that does not start with a name in `keys`, is ignored; without `localStorage` nothing breaks; a hidden tab waits with asking until it is looked at, and then asks once for several messages.
- [ ] Browser tests with two pages in one context: subscribe to a game in the first, and it stands in "My games" of the second; like a post in the first, and the second, on the same post, shows it; another account in the first, and the second shows nothing of the old one after the next click.
- [ ] Firefox test: the first of those.
- [ ] Red, green. `npm run test:all`. Commit "Tell other tabs what changed".

### Task 9: The real site and the documents

**Files:** Modify `scripts/check-live.mjs`, `docs/roadmap.md`, `docs/testing.md`, `CLAUDE.md`; Create `docs/loading.md`

- [ ] `check-live.mjs` part `cache`: open a profile, go through every tab twice, and fail when the second round asks `gamebanana.com/apiv13` for anything. Also fail when a page asks for more than before this plan: count on commit `74b66d6` for a mod, a game, a profile and the homepage, and write those numbers in the check.
- [ ] Look at a profile, a mod and a long list with the login, only reading, in both browsers.
- [ ] `docs/loading.md`: how to load something new, how to name its key, and what to do after a change. One line in `CLAUDE.md` that leads there. The roadmap has the solved point removed and this work listed before 3b.
- [ ] `npm run test:all` and every part of `check-live.mjs`. Commit "Check loading on the live site".
