# Member profiles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace GameBanana's member profiles and the lists behind them with our own page, which can take over the member's own style.

**Architecture:** `src/mode.ts` gets a `member` view. `src/api/profile.ts` turns a `ProfilePage` answer into one `Profile`, and `MemberView` draws it from small components in `src/ui/member`. `src/style` holds everything about Uberstyles in steps that can be tested apart: an empty copy of GameBanana's page in a hidden frame, reading its calculated values, translating those into our own CSS variables, and loading fonts. A small background script reads the CSS files that pages may not read.

**Tech Stack:** TypeScript 5.9, Vue 3.5, WXT, Vitest, Playwright, selenium-webdriver.

**Spec:** `docs/superpowers/specs/2026-12-31-member-profiles-design.md`. The look is in `.mockups/v5` (`main.js`, `profile.css`, `dress.js`), the requests are in `docs/gamebanana-data.md`.

## Global Constraints

- Only the requests in the design's table "Changes to the account" change anything, each after a click on a button that names it. Unbuddy, Remove and Leave ask once more.
- No test and no check writes to the real GameBanana.
- Never a CSS rule of a style in our page, only checked values: colours, sizes, gradients, font names, pictures over `https:` or `data:image/`. `http:` becomes `https:`.
- Text 7 to 1 with its box, or the better of black and white where that cannot be reached. Titles, links and quiet text 4.5 to 1.
- A style gets 7 seconds. The profile never waits for it. While it is off, nothing of it is requested.
- Frame at most 5px, corners at most 18px, ground of a box above a picture at least 86%.
- The background script only reads CSS on `gamebanana.com` and its subdomains, without the login.
- Text by others only reaches the page through `postHtml`. Sensitive pictures are not requested before a click.
- At most five requests at once. The head waits only for `ProfilePage`.
- Usable from 360px wide, visible keyboard focus, colours and font of stage 1 when there is no style.
- Work happens on `main`, which the user agreed to. Nothing is pushed.

## Review Focus

- Going to another profile while the style of the first still loads: the second never gets the first one's look or fonts, and the other way around with Back (Task 3).
- An own layout with unclosed elements, comments around code, or a `>` inside `<?= … ?>`: no code shows as text and no text disappears (Task 7).
- A style that hides everything, loops in its imports or never answers: the page looks as without one and says that the style could not be copied (Tasks 2 and 3).
- A long name without spaces, a name with `<` or in another script, and a name picture wider than a phone: nothing overlaps and nothing scrolls sideways (Task 5).
- The numbers of `StatsOverview` do not arrive: they are missing, never 0 (Task 5).

---

### Task 1: Addresses

**Files:** Modify `src/mode.ts`, `src/ui/views/router.ts`, `src/ui/views/ViewsApp.vue`; Create `src/ui/views/MemberView.vue` (name only); Test `tests/unit/mode.test.ts`, `tests/e2e/member.spec.ts`

**Produces:**
- `View` gains `{ name: 'member'; id: number; tab: MemberTab; part: string }`, `type MemberTab = 'overview' | 'submissions' | 'featured' | 'discussions' | 'network' | 'medals' | 'lists'`.
- `part` is a section's model name or `''` for submissions; `buddies | subscribers | subscriptions | studios | clubs` for network; `medals | medalprogress` for medals; the last part of the address for lists; otherwise `''`.

- [ ] Test in `mode.test.ts`, both ways (`parseView`, `viewHref`):

| Address | tab, part |
| --- | --- |
| `/members/5` | overview |
| `/members/submissions/sublog/5` | submissions, `''` |
| `/members/submissions/tuts/5` | submissions, `Tutorial` |
| `/members/featured/5`, `/members/discussions/5` | featured, discussions |
| `/members/network/buddies/5` | network, `buddies` |
| `/members/stats/medalprogress/5` | medals, `medalprogress` |
| `/members/lists/votedpolls/5` | lists, `votedpolls` |

  `null` for `/members`, `/members/public/online`, `/members/submissions/{posts,updates,contributions,collections,studios,contests,modcats}/5`, `/members/stats/overview/5`, `/members/logs/pointslog/5`, `/members/apps/5`, `/members/admin/tickets/5`, `/members/account/login`, `/members/5?bgbui=original`. `/members/settings/5` stays Settings.
- [ ] Browser test: `/members/2` shows the name as `h1` and in the title; a profile that answers 404 opens the original once.
- [ ] Red, green, whole suite. Commit "Give member profiles an address of their own".

### Task 2: Reading a style

This is the risky part and comes before the page. If it cannot work in one of the browsers, tell the user and go on with Task 4.

**Files:** Create `entrypoints/background.ts`, `src/style/{skeleton,measure,cssFiles,fonts}.ts`; Modify `wxt.config.ts`, `src/api/client.ts`, `tests/firefox/firefox.mjs` (pack `background.js`), `tests/e2e/extension.ts` (map `*.localhost`), `tests/fixtures/server.ts`; Test `tests/unit/cssFiles.test.ts`, `tests/unit/fonts.test.ts`, `tests/e2e/style.spec.ts`, `tests/firefox/interface.test.mjs`

**Produces:**
- `client.ts`: `pageGet(path: string): Promise<string>`, HTML, within the same limit of five.
- `skeleton.ts`: `skeleton(gameBananaCss: string[], style: string): string`, the document of `doc` in the mockup's `themes.mjs`.
- `measure.ts`: `type Values = Record<(typeof PROPS)[number], string>`, `interface Measured { html, body, head, h1, h2, module, content, link, text, button: Values | null; wrap: (Values | null)[] }`, `measureStyle(gameBananaCss: string[], style: string): Promise<Measured | null>`; `PROPS` and the elements are those of `probe` in `themes.mjs`. Null when the box, its title or its link has no values, or is not displayed. The frame is 1440 by 1000, off screen, `sandbox="allow-same-origin"`, `aria-hidden`, `inert`, and is gone afterwards, also after an error.
- `cssFiles.ts`: `readCss(url: string): Promise<string>`, own hosts through the background script, others with `fetch` without credentials; `''` when it fails.
- `fonts.ts`: `interface FontSource { family; weight; style; range; url }`, `fontSources(style: string, families: string[]): Promise<FontSource[]>`, `loadFonts(sources): () => void` which gives the way to remove them.
- `background.ts` answers `{ readCss: string }` with text or null. It refuses other senders, other hosts, other protocols than the origin's, other content types than `text/css`, and more than 1 MB.
- The manifest gets `host_permissions: ['{protocol}//*.{hostname}/*']`.
- Fake site: `files.localhost:47200/style-{name}.css` answers with a redirect without CORS headers to `cache1.localhost`, as the real one does.

- [ ] Unit tests: `fontSources` follows imports two deep and at most ten files, resolves relative addresses, ends on a loop, ignores faces in comments, takes only the families asked for, turns `http:` into `https:` and drops other protocols. Families are loaded as `Their {name}`, so a style cannot replace Geist in our bar.
- [ ] Browser tests, both browsers: a made-up style with `h1 { color: rgb(1, 2, 3) }`, an import and a font gives that colour, and the font's file is requested; a style that never answers gives a result after 7 seconds; one that sets `* { display: none !important }` gives null; no frame is left.
- [ ] Red, green. Then the same by hand on the real site as a guest, with the built extension, for `/members/1737924` and `/members/5127787`: values as in the mockup's `themes.js`, fonts load.
- [ ] Commit "Read the style a member made for their profile".

### Task 3: Translating and wearing a style

**Files:** Create `src/style/{color,paint,dress,worn}.ts`, `src/ui/member/StyleSwitch.vue`, `src/ui/member/member.css`; Modify `src/ui/readable.ts`, `src/ui/titleLook.ts`, `src/ui/browse/MadeTitle.vue`, `src/ui/safeHtml.ts`, `src/ui/post/RichText.vue`, `src/session.ts` (`prefs.memberStyles` from `_bEnableUbers`), `MemberView.vue`; Create `tests/fixtures/styles.json` (the ten measured styles of the mockup, named after what is special about them, without member names or numbers); Test `tests/unit/{dress,paint}.test.ts`, `tests/e2e/style.spec.ts`

**Produces:**
- `color.ts`: `type Rgba = [number, number, number, number]`, `parseColor`, `writeColor`, `over`, `mix`, `contrast`, `legible(color: Rgba, ground: Rgba, least: number): Rgba`. `readable.ts` uses them.
- `paint.ts`: `interface Paint { color; image; size; position; repeat }`, `toPaint(values: Values): Paint`, `safeImage(value: string): string`: each layer is a gradient or `url()` of an allowed kind, or else becomes `none`.
- `dress.ts`: `interface Dress { vars: Record<string, string>; light: boolean; ground: string; page: Paint; wrap: Paint; banner: Paint | null; bar: boolean; pictured: boolean }`, `toDress(measured: Measured): Dress | null`, the rules of the mockup's `dress.js` on our own variables (`--text`, `--muted`, `--accent`, `--line`, `--raised`, `--bg`) and `--panel`, `--frame`, `--corner`, `--title`, `--title-bar`, `--title-font`, `--title-case`, `--name`, `--name-font`, `--name-shadow`, `--shadow`, `--on-accent`.
- `worn.ts`: `useStyle(member: Ref<{ id: number; style: string; css: string[] } | null>): { state: Ref<'none' | 'loading' | 'on' | 'off' | 'failed' | 'plain'>; dress: Ref<Dress | null>; setOn(on: boolean): void }`. Keeps the measured values and font sources in `sessionStorage` under `bgbui:style:{address}` and the choices under `bgbui:style-choice`. `GROUND: InjectionKey<Ref<string>>` tells titles and text by others what they stand on.

- [ ] Unit tests: for each of the ten fixtures every text, muted, title, link and name colour has its contrast with `ground` (titles with their bar); a mid-grey box (`rgb(118, 118, 118)`) gives the better of black and white, at least 4.5; frame, corner and ground limits; GameBanana's own look gives null; `safeImage` for https, http, `data:image/png`, `data:text/html`, `javascript:`, `image-set()`, two layers of which one is bad, a gradient.
- [ ] Browser tests: page in our look first, then dressed once, without a layout shift outside the frames; "Off" at once and kept on another tab of the profile and after a reload; starting off for a member with `_bEnableUbers: false`, with nothing requested from `files.localhost` until "On", and the link to `/members/settings/navoptions/{own id}`; a failed style says so; a plain one shows only "See it as they made it", to `/members/2?bgbui=original`; the hostile style of the design's Testing part leaves the size and place of every part, the top bar and the next page as they were; the two lines of Review Focus about styles.
- [ ] Red, green. Commit "Let a profile wear the style of its member".

### Task 4: Reading a member

**Files:** Create `src/api/profile.ts`, `src/api/profileLists.ts`; Test `tests/unit/profile.test.ts`

**Produces:**
- `interface Profile extends Member` with `honorary; ripe; studio: Guild | null; online: { now: boolean; said: string; place: string; since: number; seen: number } | null; joined; points; rank; subscribers; buddies; subscription: number | null; buddy: boolean; asked: boolean; banned: { at; length; notice } | null; numbers: Partial<Numbers>; parts: string[]; template: string; look: Look | null; own: boolean` and the content of each part.
- `interface Numbers { submissions; subscribers; points; medals; featured; thanked: number }`.
- `interface Fact { name; value; url }` for Bio, contact, specs, software, communities, devices and donation methods; `interface Medal { name; grade; picture; at }`; `interface Guild { id; model; name; url; banner; flag; role; members }`.
- `toProfile(record: any): Profile`, `loadProfile(id): Promise<Profile>`, `loadNumbers(profile): Promise<Partial<Numbers>>` (from `StatsOverview` and `Medals` only for what `_aCoreStats` lacks), `loadMayComment(id): Promise<boolean>`, `loadMemberPage(id): Promise<{ counts: SectionCount[]; css: string[] }>`, `loadStyleAddress(id): Promise<string>`.
- `profileLists.ts`: `ListSource`s `sublog(id, { sort, down, name })`, `latest(id)`, `buddies(id)`, `requests(id, 'in' | 'out')`, `subscribers(id)`, `subscriptions(id, model)`, `guilds(id, 'Studio' | 'Club')`, `memberList(id, part)`; `loadMedals(id)`, `loadProgress(id)`. Rows that can be acted on keep `row`, the number GameBanana wants back.

- [ ] Tests from real answers with made-up names: everything filled in, nothing filled in, without Core Stats, banned with and without `_aBanInfo`, online and offline, names as HTML, a donation link with `javascript:` (no link), an unknown part that is a list of names and values, numbers of `StatsOverview` that are missing. `loadMemberPage` takes sections from the menu links and only CSS from GameBanana's own hosts.
- [ ] Red, green. Commit "Read member profiles and their lists".

### Task 5: The head

**Files:** Create in `src/ui/member/`: `MemberHead.vue`, `MemberNumbers.vue`, `MemberTabs.vue`, `context.ts` (`MEMBER`, `useMember(): { profile: Profile; counts: Ref<SectionCount[]>; may: Ref<boolean | null> }`); Modify `MemberView.vue`, `icons.ts`; Create `tests/fixtures/members.ts`; Test `tests/e2e/member.spec.ts`

- [ ] Browser tests: name, name picture (not when turned off), title, honorary, Ripe, studio banner, online line, date and ID; second picture on pointing; every number with its link, and Thanked without; numbers from `StatsOverview`, and none of them 0 when it fails; the menu with Copy link, Their page and Report (`/support/add?s=Member.2`); tabs with counts by click, address and Back without asking for the profile again; More with the pages that stay GameBanana's, updates, posts, collections and bitpit only when there are any; the names of Review Focus at 360px; contrast and no sideways scrolling at 1440, 900 and 360.
- [ ] Red, green. Commit "Show who a member is at the top of their profile".

### Task 6: Following, buddies and points

**Files:** Modify `src/api/acts.ts`; Create `src/ui/member/{BuddyButton,DonateForm}.vue`; Test `tests/unit/acts.test.ts`, `tests/e2e/member-acts.spec.ts`

**Produces:** `donate(id, points, message): Promise<string>` (GameBanana's words as text), `answerBuddy(id, accept: boolean): Promise<void>`, `whoAsked(id, self): Promise<'me' | 'them' | null>`, `revokeSubscriber(row)`, `unsubscribe(row)`, `leaveGuild(self, 'Studio' | 'Club', id)`. `FollowButton` and `useAct` are reused.

- [ ] Tests: method, address and body of every row of the design's table except comments; `donate` sends `{ _nAmount: 50, _sMessage: 'Thanks' }`; the button says "Donate 50 points to Maker 2" and is off for 0, 1.5 and more than the visitor has; a double click sends once; afterwards the page shows GameBanana's words; a refusal shows them too and keeps the amount and message; "Request sent", "Accept" and "Decline", "Buddies" with its question, and neither list having the request; guests go to the login page and nothing is sent; nothing of this on the own profile.
- [ ] Red, green. Commit "Let members follow, befriend and donate from a profile".

### Task 7: Overview

**Files:** Create `src/api/ownTexts.ts`, in `src/ui/member/`: `MemberOverview.vue`, `ProfilePart.vue`, `FactList.vue`, `FaceGrid.vue`, `MedalGrid.vue`, `GuildList.vue`, `Duties.vue`, `LatestPosts.vue`, `AddToProfile.vue`; Test `tests/unit/ownTexts.test.ts`, `tests/e2e/member.spec.ts`

**Produces:** `readTemplate(template: string): { texts: { title: string; html: string; wide: boolean }[]; apps: number }`, wide from 160 characters or three pictures.

- [ ] Unit tests: the layouts of Review Focus; code in attributes; hostile elements through `postHtml`; two apps; a layout with nothing of its own gives no texts.
- [ ] Browser tests: parts in the member's order and in the right column; one column on a phone; empty and unknown parts; submissions without the part being chosen; chips per section and none when the page of the member fails; the latest eight; a sensitive one asks for no picture; the line about apps; Portfolio, Featured, Awards and Points log; one failing part says so while the rest shows.
- [ ] Red, green. Commit "Show the parts a member chose for their profile".

### Task 8: Comments on a profile

**Files:** Modify `src/ui/post/context.ts` and the components of the comments; Test `tests/e2e/member-comments.spec.ts`

**Produces:** `interface Talk { model: string; id: number; comments: number; commentsMode: Post['commentsMode']; asks: Post['asks']; by: Member | null }`, `useTalk(): { talk: Talk; rights: Ref<Rights | null> }`. A `Post` fits `Talk`, so posts change nothing.

- [ ] Browser tests: read, order, reply and add on `Member/2`; not shown without the part `PostsList`; `Post_Add: false` says "You cannot comment on this profile."; a guest gets "Log in"; the comment being written survives going to another tab. All tests of comments on posts still pass.
- [ ] Red, green. Commit "Show and write comments on profiles".

### Task 9: Submissions, Featured, Discussions

**Files:** Create `src/ui/member/{MemberSubmissions,MemberFeatured,MemberTalks}.vue`; Modify `src/ui/browse/Listing.vue` (`submitter?: number`), `src/ui/browse/ReplyList.vue` (`member?: number`), `src/ui/browse/EntryTile.vue` ("Trashed", "Withheld"), `src/api/lists.ts`, `src/api/entries.ts`; Test `tests/e2e/member-lists.spec.ts`

- [ ] Browser tests: six orders, direction and search are in the address and in the request (`_sSort`, `_sDirection`, `_sName`, `_sNameOperator=contains`); a section uses `{Model}/Index` with `_aFilters[Generic_Submitter]=2` and that section's own filters; endless scrolling and Back; Featured with `_idMemberRow=2`; Discussions with a link to the post and a choice of section; titles in the member's font, readable on their own style.
- [ ] Red, green. Commit "List what a member posted".

### Task 10: Network, Medals and Lists

**Files:** Create `src/ui/member/{MemberNetwork,PersonRows,GuildRows,MemberMedals,MemberLists,RowAct}.vue`; Test `tests/e2e/member-lists.spec.ts`

**Interfaces:** Consumes the lists of Task 4 and the actions of Task 6. `RowAct` takes `act: () => Promise<void>`, `sure?: string` and gives `gone`.

- [ ] Browser tests: each list by button and by address; `?selectedTab=1` and `2` of buddies, `1` to `3` of subscriptions; empty and failing lists; on the own profile every button of the design's table sends its request once, takes the row away and lowers the number, and those that need it ask first; none of the buttons, and no request for buddy requests, on the profile of someone else; medals with names and dates, progress with its bar.
- [ ] Red, green. Commit "Show the network, medals and lists of a member".

### Task 11: Owner, newcomer, banned

**Files:** Create `src/ui/member/{EditProfile,BanNotice}.vue`; Modify `AddToProfile.vue`, `ProfilePart.vue`, `MemberHead.vue`; Test `tests/e2e/member-owner.spec.ts`

- [ ] Browser tests: every link of "Edit profile" and every pencil goes to its form in Settings; "Add to your profile" lists chosen empty parts and "Arrange your profile", and is not there for others; a profile of someone new has no empty boxes, and "Upload something" for its owner; support tickets and History under More for the owner; a banned member with and without details has no buttons, numbers or tabs.
- [ ] Every link to a member page in our bar, Settings, My activity and People opens the right tab.
- [ ] Red, green. Commit "Show owners how to fill in their profile".

### Task 12: Proof

**Files:** Modify `scripts/check-live.mjs` (`members`), `tests/firefox/interface.test.mjs`, `docs/gamebanana-data.md`, `docs/gamebanana-navigation.md`, `docs/testing.md`, `docs/roadmap.md`, `README.md`

- [ ] The live check opens the mockup's thirteen real members as a guest, reads their styles, and finds nothing that tries to change anything.
- [ ] `npm run test:all`.
- [ ] Pictures of all examples of the mockup, wide and on a phone, next to the mockup. With the login: the own profile and another member's, read only.
- [ ] A fresh reviewer compares the build with `.mockups/v5` as `docs/page-design.md` describes, as guest, member and owner. Put back what got lost by accident.
- [ ] Final review of the code, fixes, commit "Check member profiles on the live site".
