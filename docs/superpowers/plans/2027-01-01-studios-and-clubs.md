# Studios and clubs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace GameBanana's pages of studios and clubs with one page of our own, and add Ranks, Awards and Open positions to Community.

**Architecture:** `src/mode.ts` gets a `guild` view for both kinds. `src/api/guild.ts` turns a `ProfilePage` answer into one `GuildPage`, and `GuildView` draws it from small components in `src/ui/guild`. What profiles already have is shared: parts lose their tie to the member context and get what they need as props. `src/style` learns a second kind of page and simple colours.

**Tech Stack:** TypeScript 5.9, Vue 3.5, TanStack Query, WXT, Vitest, Playwright, selenium-webdriver.

**Spec:** `docs/superpowers/specs/2027-01-01-studios-and-clubs-design.md`. The look is in `.mockups/v6` (`main.js`, `guild.css`). Read `docs/loading.md` and `docs/testing.md` first.

## Global Constraints

- Only the requests in the spec's table "Changes to the account" change anything, each after a click on a button that names it. Leave asks once more.
- No test and no check writes to the real GameBanana.
- "Join" only where joining is immediate. Where a request is sent the button says "Ask to join" and "Send request".
- Never a CSS rule or an unchecked value of a style in our page. Contrast, frames and time limits as on profiles.
- Text by others only reaches the page through `postHtml` or as plain text.
- The head waits only for `ProfilePage`. Every other part may fail by itself and says so.
- Usable from 360px wide, without sideways scrolling, with visible keyboard focus.
- Profiles do not change in look or behaviour. Their tests pass unchanged, except for names that moved.
- Work happens on `main`, which the user agreed to. Nothing is pushed. Run a slow part of the suite next to the others, not after them.

## Review Focus

- A studio and a member with the same number: neither gets the other's style choice, remembered data or draft of a comment (Tasks 2 and 3).
- The join settings changed since the page was loaded, so GameBanana refuses: its reason shows, the form stays open and the typed reason is kept (Task 5).
- Going from one studio to another while the first still loads, and joining just before leaving the page: nothing of the first lands on the second (Tasks 3 and 5).
- A name without spaces, a banner that does not load, and open positions or rules with markup in them: nothing overlaps and no code runs or shows (Tasks 4 and 6).
- Manage gets a list in another form, or with addresses outside GameBanana: no empty page and no such link (Task 7).

---

### Task 1: Addresses

**Files:** Modify `src/mode.ts`, `src/ui/views/router.ts`, `src/ui/views/ViewsApp.vue`; Create `src/ui/views/GuildView.vue` (name only); Test `tests/unit/mode.test.ts`

**Produces:**
- `type GuildModel = 'Studio' | 'Club'`, `type GuildTab = 'overview' | 'submissions' | 'featured' | 'members' | 'open' | 'rules' | 'manage'`, both exported from `mode.ts`.
- `View` gains `{ name: 'guild'; model: GuildModel; id: number; tab: GuildTab; part: string; join?: true }`. `part` is a section's model name on submissions, otherwise `''`.
- The `community` view gains `list?: 'ranks' | 'awards' | 'open'`, only with tab `Studio`.

- [ ] Test both ways (`parseView`, `viewHref`):

| Address | View |
| --- | --- |
| `/studios/5`, `/clubs/5` | overview |
| `/studios/join/5`, `/clubs/join/5` | overview, `join: true` |
| `/studios/members/5`, `/clubs/rules/5` | members, rules |
| `/studios/open-positions/5` | open |
| `/studios/featured/5` | featured |
| `/studios/settings/5`, `/clubs/settings/5` | manage |
| `/studios/5?bgbui=submissions` | submissions, `''` |
| `/studios/submissions/tuts/5` | submissions, `Tutorial` |
| `/studios/ranks`, `/studios/logs/awards`, `/studios/all-open-positions` | community, `Studio`, `ranks`, `awards`, `open` |

  `null` for `/studios/5?bgbui=original`, `/studios/add`, `/studios/edit/5`, `/studios/admin/tickets/5`, `/studios/settings/identity/5`, `/studios/submissions/collections/5`, `/clubs/open-positions/5`, `/clubs/featured/5`, `/clubs/submissions/mods/5`, `/clubs/ranks`. `/clubs/5?bgbui=submissions` is the overview. `/studios` and `/clubs` stay Community.
- [ ] Red, implement, green. Titles: `guild` is `GameBanana` until the page knows its name; the three lists are `Studio ranks`, `Studio awards`, `Open positions`, each with ` - GameBanana`.
- [ ] Commit "Give studios and clubs an address of their own".

### Task 2: Two more kinds of style

**Files:** Modify `src/style/{skeleton,measure,worn}.ts`, `src/ui/member/StyleSwitch.vue`, `src/ui/views/MemberView.vue`; Create `src/style/colors.ts`; Test `tests/unit/colors.test.ts`, `tests/unit/skeleton.test.ts`, `tests/e2e/style.spec.ts`

**Produces:**
- `colors.ts`: `type Colors = Record<string, string>`, `toColors(value: unknown): Colors`. Names must match `/^[A-Za-z0-9-]+$/`. Values must pass `CSS.supports('color', value)` and may not hold `(` unless they start with `rgb`, `rgba`, `hsl` or `hsla`, so no `var()` or `url()`.
- `skeleton(css: string[], kind: 'Member' | GuildModel): string`. For a guild: `class="Studio Profile GuestUser" id="Studio_Profile"`, no `MemberProfileModule`, `Headline` as first child of `MainContentWrapper`.
- `measureStyle(css: string[], kind, style: string, colors: Colors): Promise<Measured | null>`. Colours are set as `--{name}` on the root of the frame. Without a style file it does not wait for one.
- `Styled` becomes `{ kind: 'Member' | GuildModel; id: number; style: string | null; colors: Colors; css: () => Promise<string[]> }`. The choice is kept under `{kind}/{id}`, a measured style under kind, address and colours.
- `StyleSwitch` props: `{ title: string; theirs: string; href: string; turnedOff: boolean; state: StyleState }`, without reading the account's id itself. `title` is "Maker's own style" or "Style of this studio", `theirs` the text of the link.

- [ ] Unit tests: hostile names and values (`x;}body{`, `var(--a)`, `url(https://x)`, `red;color:blue`, a number, an array instead of an object) are dropped and `#fff`, `red`, `rgb(1, 2, 3)` stay; the skeleton of each kind has the class, id and place of `Headline` above, and that of a member is the same as before.
- [ ] Browser tests on `/studios/…` come with Task 4. Here the existing `style.spec.ts` passes, plus: the choice "Off" for member 20 is stored under `Member/20`.
- [ ] Starting state, tested as a pure function `startsOn(style: string, allowed: boolean): boolean` in `worn.ts`: true when allowed or when there is no style file, so simple colours alone stay on.
- [ ] Commit "Read the styles of studios and clubs".

### Task 3: Reading a studio or club

**Files:** Create `src/api/guild.ts`, `src/api/guildLists.ts`, `tests/fixtures/guilds.ts`; Modify `src/queries/keys.ts`, `src/queries/changes.ts`, `src/api/profile.ts`, `src/ui/views/MemberView.vue`, `src/ui/member/MemberNetwork.vue`, `tests/fixtures/server.ts`; Test `tests/unit/guild.test.ts`, `tests/unit/changes.test.ts`

**Produces:**
- `keys.guild(model, id)` is `['guild', model, id]`, and `keys.of` gives it for `Studio` and `Club`.
- `after.guild(model, id, me)`: `[...keys.guild(model, id), 'members']` and the `profile`, `studios` and `clubs` of `me`. `MemberNetwork` passes the two new arguments and also marks the guild's own `profile`.
- `guild.ts`:

```ts
export type JoinMode = 'now' | 'ask' | 'reason' | 'closed' | 'unknown';
export interface Position { key: string; skill: string; game: Named | null; icon: string; notes: string /* HTML */ }
export interface GuildPage {
  model: GuildModel; id: number; name: string; url: string; banner: string; flag: string; motto: string;
  about: string /* HTML */; template: string; parts: string[]; colors: Colors;
  members: number; subscribers: number; subscription: number | null; rank: number; started: number; active: number;
  join: JoinMode; joined: boolean; asked: boolean; owner: boolean; leader: boolean; trashed: boolean;
  founder: Member | null; leaders: Friend[]; links: string[];
  skills: string[]; games: { name: string; icon: string }[]; positions: Position[]; picks: Entry[];
}
export function toGuildPage(record: any, model: GuildModel, me: number | null): GuildPage;
export const loadGuild: (model, id, signal?) => Promise<GuildPage>; // the account comes first, for `leader`
export const loadRules: (model, id, signal?) => Promise<string[]>;
export interface SectionRank { name: string; rank: number }
export const loadSectionRanks: (id, signal?) => Promise<SectionRank[]>; // by count_rank, best first, without 0
export const loadAwards: (id, signal?) => Promise<LogLine[]>; // latest first
```

- `guildLists.ts`, all `ListSource`s: `guildMembers(model, id)` of `{ key; who: Friend; rank: '' | 'Leader' | 'Owner'; role: string; at: number }`, `guildFeed(id)` of `Entry`, `studioRanks({ period: '' | 'Recent' | 'Average'; by: RankColumn; section: string })`, `studioAwards`, `openPositions`.
- From `profile.ts`, for both: `loadMayComment(model, id)`, `loadStyleAddress(path)`, `loadOwnPage(slug, id): Promise<OwnPage>` in the place of `loadMemberPage`.

- [ ] `tests/fixtures/guilds.ts`: `bareGuild(model, id, more)`, `fullGuild(model, id, more)` and `answerGuild(path, query, method)`, in the shape of the cached answers in `.mockups/v6/cache`, with made-up names. Number 20 is full, and a member 20 exists too. The server gives `/studios/20` a menu with numbers per section and GameBanana's CSS, as for members.
- [ ] Unit tests on `toGuildPage`: every join mode of the spec (`auto_accept` now, `basic_approval` ask, `pitch_approval` reason, `close` closed, `x` and missing unknown); numbers given as text (`"_nStatus": "0"`, `"_nCountRank": "20"`); a bare studio and club; `leader` for `_bAccessorIsSubmitter` and for `me` in `_aLeadership`, never for `me: null`; links only with http or https; open positions as a list and as an object; no name throws `ApiError('shape')`.
- [ ] Unit tests on `studioRanks`: `Recent` and `ViewCount` ask `_sSort=RecentViewCount`; `section: ''` asks `_aFilters[Section]=all`; a row has place, change, and amount and place per column.
- [ ] Red, green, all tests of profiles. Commit "Read studios and clubs".

### Task 4: The page with its head and overview

**Files:** Create `src/ui/guild/{context.ts,GuildHead.vue,GuildNumbers.vue,GuildTabs.vue,GuildOverview.vue,GuildPosts.vue,PositionList.vue,AddToGuild.vue,guild.css}`; Modify `src/ui/views/GuildView.vue`, `src/ui/member/{ProfilePart.vue,sectionChips.ts}` and what uses them, `src/ui/post/PostComments.vue`; Test `tests/e2e/guild.spec.ts`

**Produces:**
- `useGuild(): GuildContext` with `guild`, `change(patch)`, `counts`, `posted` (first page of the feed), `featured` (total or null), `rules` (or null), `crew` (first page of members), `may`.
- `ProfilePart` takes `edit?: string`, the address of a form, in the place of `form`. It no longer knows whose page it is on. `sectionChips(counts, hrefOf: (model: string) => string)`.
- The wide column in the order of the spec; the side in the order of `parts`, with Awards last when there are any and the leaders did not choose it.

- [ ] Browser tests, wide and at 390px: a full studio and club as a guest show everything of "The page" and "Overview" in the spec, a club has no Subscribe, Submissions, Featured, Open positions or rank; a bare one leaves empty parts out; rank 0 is "Not yet"; "Led by" follows `_bIsOwner` and falls back to the submitter when the members fail; a studio's comments load from `Studio/20/Posts`; a trashed one and a 404 open the original once.
- [ ] The Review Focus lines: a name of 60 letters without spaces, a banner that answers 404, notes with `<script>` and `<img onerror>`; going to studio 21 while 20 still loads.
- [ ] Style: a studio with only colours, with an Uberstyle and with both is dressed; "Off" on studio 20 leaves member 20 on; with Uberstyles turned off on GameBanana the one with only colours starts on and the other two off; the look is gone on the next page.
- [ ] `StyleSwitch`, the breadcrumbs and the menu as in the mockup. Class names start with `guild-`, and are searched for before use, because all styles share one file.
- [ ] Commit "Show studios and clubs on a page of our own".

### Task 5: Joining, leaving and following

**Files:** Create `src/ui/guild/{JoinButton.vue,JoinForm.vue}`; Modify `src/api/acts.ts`, `src/ui/guild/{GuildHead.vue,PositionList.vue}`, `src/ui/views/GuildView.vue`; Test `tests/unit/acts.test.ts`, `tests/e2e/guild-join.spec.ts`

**Produces:**
- `joinGuild(model: GuildModel, id: number, said: { reason?: string; accepted?: boolean }): Promise<void>` sends `_sJoinPitch` (through `toHtml`) and `_bAcceptedTheRules` only when given.
- `cancelJoin(model, id): Promise<void>`. Leaving uses `leaveGuild`.

- [ ] Unit tests: method, path and exact body, also without a reason and without rules.
- [ ] Browser tests: every row of the spec's table "Joining" has its button and line; guests go to the login page; a required reason and the rules block sending; "Ask to join" then "Request sent", cancelled from its menu; "Join" gives "Member" and one more member; Leave asks once more and gives one less; a double click sends one request; `/studios/join/20` opens the form, but not for a member, a leader or a closed one; the button next to an open position fills in "For the open position: Modelling."; when the rules fail to load the form says so with "Try again" and does not send.
- [ ] A refusal shows GameBanana's reason and keeps what was typed. Without a clear answer the page is asked for again.
- [ ] After a change the page's `profile` and members are asked for right away, which marking them old does not do. Subscribe shows for everyone but the owner.
- [ ] Commit "Join and leave studios and clubs".

### Task 6: The other tabs

**Files:** Create `src/ui/guild/{GuildSubmissions.vue,GuildFeatured.vue,GuildMembers.vue,GuildRules.vue}`; Modify `src/ui/browse/Listing.vue`, `src/api/lists.ts`; Test `tests/e2e/guild-tabs.spec.ts`

**Produces:** `Listing` gets `studio?: number`, which adds `Generic_Studio` and its own key. `featuredList` gets `studio?: number`, sent as `_idStudioRow`.

- [ ] Browser tests: each tab from its address and from a click, with Back; no request for `ProfilePage` between tabs; All has no order and no search, a section has both and asks `Mod/Index` with `_aFilters[Generic_Studio]=20`; the second page of members loads while scrolling; Owner, Leader and roles; empty Featured, Open positions and Rules say so; a rule `<b>x</b>` shows as written; a tab that fails says so and can be tried again.
- [ ] Commit "Show what studios and clubs have on their tabs".

### Task 7: Manage

**Files:** Create `src/ui/guild/GuildManage.vue`, `src/api/guildPortal.ts`; Modify `src/ui/guild/GuildTabs.vue`; Test `tests/unit/guildPortal.test.ts`, `tests/e2e/guild-manage.spec.ts`

**Produces:** `loadGuildPortal(model, id, signal?): Promise<{ groups: { name: string; items: { title: string; about: string; url: string; unset: boolean; count: number }[] }[] } | { refused: string }>`. It asks `SettingsPortal?info` first, and the list only with `_bAccessIsGranted`. GameBanana answers a refusal with status 400 and a reason in `_sErrorMessage`, which is a refusal and not a failure.

- [ ] Unit tests: the list, groups as an object and as a list, an item without a title or with an address outside GameBanana is left out, a refusal with its reason, a list without `_aCategories` throws.
- [ ] Browser tests: leaders see Manage in the head and the tabs, others in neither; a list with "Not set" and a number; "More" with three links for a studio and two for a club; refusal, failure and another form each give a sentence and the link to GameBanana's own page; "Add to your studio" and the pencils lead here; nothing is asked from `SettingsPortal` for someone who is no leader, unless they open the address.
- [ ] Commit "Let leaders manage their studio or club".

### Task 8: Community

**Files:** Create `src/ui/browse/{StudioRanks.vue,StudioAwards.vue,StudioPositions.vue}`; Modify `src/ui/views/CommunityView.vue`, `src/api/games.ts` (`readConfig`), `src/nav/links.ts`; Test `tests/e2e/community.spec.ts`, `tests/unit/games.test.ts`

- [ ] Browser tests: four buttons on Studios and none on Clubs, each with its own address and Back; Ranks starts with Recent, All sections, Submissions; a period, section and column change the address and the request; Average has no Submissions; at 390px one column shows, with a choice field; Awards by month; an open position links to `/studios/open-positions/{id}`.
- [ ] Unit test: `Studio_HighestRank` is "Worst rank first" and `Studio_LowestRank` is "Without a rank first". Other names stay GameBanana's.
- [ ] All pages lists the three under Community.
- [ ] Commit "Add ranks, awards and open positions of studios".

### Task 9: On the real site

**Files:** Modify `scripts/check-live.mjs`, `tests/firefox/interface.test.mjs`, `docs/gamebanana-data.md`, `docs/gamebanana-navigation.md`, `docs/roadmap.md`

- [ ] `check-live.mjs guilds`: studios 36825, 34005 and 39335, clubs 2665 and 1836, every tab of 36825, the three lists; an Uberstyle on 36825 and simple colours on 39335 are taken over. `cache` gets a studio with the number of requests it makes when built.
- [ ] Firefox: one studio with an Uberstyle and one with simple colours are dressed.
- [ ] `npm run test:all` in parts next to each other where they do not share a port or a build.
- [ ] `node scripts/look.mjs` for the same pages, wide and on a phone, as a guest and with `--account`. Look at every picture.
- [ ] A fresh reviewer compares the mockup with the build, item by item, and another reviews the code. Put back what was lost by accident, and list for the user what differs on purpose.
- [ ] Docs: the requests and fields, the new places, 3b done and 3c next, and that Manage was never seen with a real leader.
- [ ] Commit "Check studios and clubs on the live site".
