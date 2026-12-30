# Post pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace GameBanana's page of a mod and of every other post with our own, including everything a member can do on it.

**Architecture:** `src/mode.ts` gets a `post` view. `src/api/post.ts` turns a `ProfilePage` answer into one `Post`, with the blocks of a kind of post as optional parts. `PostView` draws it from small components under `src/ui/post`. Comments, lists and actions have their own API files, and every action that changes the account goes through one helper that keeps a button from sending twice. The editor is Tiptap without a Vue wrapper.

**Tech Stack:** TypeScript 5.9, Vue 3.5, WXT, Tiptap 3.35, Vitest, Playwright, selenium-webdriver.

**Spec:** `docs/superpowers/specs/2026-12-30-post-pages-design.md`. The look is in `.mockups/v4` (`main.js`, `post.css`).

## Global Constraints

- Only the requests in the design's table "Changes to the account" change anything, each after a click on a button that names it.
- No test and no check writes to the real GameBanana.
- Sensitive pictures are not requested before the visitor agrees. Nothing is requested from YouTube before a click, except its still picture from `i.ytimg.com`.
- Text by others only reaches the page through `safeHtml` or `postHtml`.
- At most five requests at once. The head, files and text wait only for `ProfilePage`.
- Colours, corners and font as in stage 1. Text on artwork has a contrast of at least 4.5 to 1. Usable from 360 px wide, visible keyboard focus.
- Work happens on `main`, which the user agreed to. Nothing is pushed.

## Review Focus

- A post with almost nothing: no game, category, files, text, author or pictures. No "undefined", no empty boxes.
- Two quick clicks on Like, Post or Thank send one request.
- Going from one post to another while the first still loads: nothing of the first ends up on the second, drafts included.
- A comment that fails to send, also because the login expired, keeps its text and can be sent again.
- Hostile text: `javascript:` links, event attributes, styles that cover the page, frames, forms, unclosed elements.

---

### Task 1: Addresses

**Files:** Modify `src/nav/sections.ts`, `src/mode.ts`, `src/ui/views/router.ts`, `src/ui/views/ViewsApp.vue`; Create `src/ui/views/PostView.vue` (heading only); Test `tests/unit/mode.test.ts`; the tests that use `/mods/123` as a framed page move to `/apps/123`.

**Produces:**
- `Section.own?: boolean` on contests, studios, clubs and collections: "Its posts have a page of their own kind, which stays GameBanana's".
- `View` gains `{ name: 'post'; model: string; id: number; tab: PostTab }`, `type PostTab = 'overview' | 'files' | 'updates' | 'issues' | 'todos' | 'license' | 'likes' | 'subscribers' | 'collections' | 'thankers'`. `files` is `/{section}/download/{id}`.

- [ ] Tests: each address of the design's table parses to its view and back; `/contests/1`, `/studios/1`, `/mods/edit/1`, `/mods/embeddables/1`, `/posts/1`, `/mods/1/x`, `/apps/1` stay framed; `originalHref` keeps the address.
- [ ] Red, green, whole suite, commit "Give posts an address of their own".

### Task 2: Reading a post

**Files:** Create `src/api/people.ts`, `src/api/post.ts`, `src/api/postLists.ts`; Modify `src/session.ts`, `src/api/types.ts`; Test `tests/unit/post.test.ts`, `tests/unit/session.test.ts`

**Produces:**
- `people.ts`: `interface Person { id; name; url; avatar; hoverAvatar; namePicture; title; signature }`, `toPerson(record): Person | null` (null without a name), `interface Look { font; color; hover; border; borderColor; borderHover }`, `toLook(shaper): Look | null` (only `#rgb`/`#rrggbb` colours, a font name of letters, digits, spaces and dashes).
- `post.ts`: `interface Post`, `toPost(answer, model): Post`, `loadPost(model, id): Promise<Post>`, `loadRights(model, id): Promise<{ access: Record<string, boolean>; own: boolean }>`, `loadInstall(model, id): Promise<{ text: string; managers: Installer[] }>`, `loadContents(file): Promise<Tree>`; `type Gate = 'trashed' | 'withheld' | 'private' | 'hidden' | 'warned' | null`, `gateOf(post): Gate`.
- `postLists.ts`: `ListSource`s `updateList`, `todoList`, `issueList`, `personList(kind)`, `collectionList`, `voteList`, `ratingList`, `entryList`, and `loadMore(post): Promise<{ title; href; entries: Entry[]; most: number }[]>`.
- `session.ts`: `Account.prefs: { namePictures; titleLooks; language; translate: [string, string]; unlocks: string[] }`; an account cached without `prefs` counts as none.

- [ ] Tests from real answers with made-up names: a full mod, a bare post, each kind's own part, the gate order, files with and without warnings and managers, requirements as pairs and as plain lines, hostile colours and fonts, a file without a download address.
- [ ] Red, green, commit "Read posts, their files and their lists".

### Task 3: Text by others

**Files:** Modify `src/ui/safeHtml.ts`; Create `src/ui/post/RichText.vue`; Test `tests/unit/safeHtml.test.ts`

**Produces:** `postHtml(html): { html: string; heads: { level; id; name }[]; length: number; pictures: number }`; `<RichText :html>` which turns `button[data-video]` into a YouTube frame on click and shows a spoiler on click or Enter.

- [ ] Tests: allowed elements and classes; mentions keep their link; `//` addresses become https; http pictures are dropped; frames of YouTube become play buttons, others vanish; the hostile inputs of Review Focus; headings get ids `h0`, `h1`; text is not lost when an unknown element is dropped.
- [ ] Red, green, commit "Show the text of posts safely".

### Task 4: The page

**Files:** Create in `src/ui/post/`: `PostHead.vue`, `PostTabs.vue`, `PostGate.vue`, `PostNotices.vue`, `Gallery.vue`, `PostFiles.vue`, `FileRow.vue`, `FileTree.vue`, `HowToInstall.vue`, `PostNeeds.vue`, `PostText.vue`, `AuthorBox.vue`, `PostCredits.vue`, `PostDetails.vue`, `MemberName.vue`, `MemberFace.vue`, `MoreOf.vue`, `post.css`; Modify `PostView.vue`, `icons.ts`, `format.ts` (`longAgo`, `size`); fixtures `tests/fixtures/posts.ts`; Test `tests/e2e/post.spec.ts`

- [ ] Browser tests: head, breadcrumbs, facts; files (four, more, archived, info with contents, one manager, several, remote install); gallery by arrow, thumb, keyboard, full size and Escape; no request to YouTube before play; every gate for guest and member, with no request for a covered picture; text folds and its contents list jumps; a bare post; `/mods/download/{id}` starts at the files; artwork; a missing post opens the original once; no sideways scrolling at 1440, 900 and 360; order on a phone.
- [ ] Red, green, commit "Replace the page of a mod".

### Task 5: Every other kind of post

**Files:** Create `SoundBlock.vue`, `CodeBlock.vue`, `ReviewBlock.vue`, `VoteBlock.vue`, `JamBlock.vue`, `BountyBox.vue`, `ProjectBlock.vue`; Test `tests/e2e/post-kinds.spec.ts`

- [ ] Browser tests: a sound plays with the shared player; a script of 900 lines opens closed, opens fully, copies, downloads, full screen; review, poll results and voters, idea ratings, jam winners and entries, request points and wishes, project works; question states.
- [ ] Red, green, commit "Give every kind of post its own part".

### Task 6: The tabs

**Files:** Create `UpdateItem.vue`, `PostUpdates.vue`, `PostTodos.vue`, `PostIssues.vue`, `PostPeople.vue`, `PostLicense.vue`; Test `tests/e2e/post-tabs.spec.ts`

- [ ] Browser tests: every tab by click and by address, Back between tabs keeps the post without asking for it again, endless lists, private collections counted instead of shown one by one, empty lists, a failing list with "Try again".
- [ ] Red, green, commit "Add the updates, issues, todos, license and people of a post".

### Task 7: Taking part

**Files:** Modify `src/api/client.ts` (`apiSend(method, path, body?)`, `ApiError.reason` with GameBanana's own words); Create `src/api/acts.ts`, `src/ui/post/useAct.ts`, `ThankMenu.vue`, `CollectMenu.vue`, `Dialog.vue`, `IssueForm.vue`; Test `tests/unit/acts.test.ts`, `tests/e2e/post-acts.spec.ts`

**Produces:** `useAct(act: () => Promise<void>): { busy: Ref<boolean>; failed: Ref<string>; run(): Promise<boolean> }`: ignores a call while busy, sends guests to the login page.

- [ ] Tests: method, address and body of every row of the design's table except comments; a double click sends once; a refusal shows GameBanana's words and leaves the button as it was; guests go to the login page and nothing is sent; own posts have no Like, Subscribe or Thank.
- [ ] Red, green, commit "Let members like, follow, thank, collect, vote and report issues".

### Task 8: Reading comments

**Files:** Create `src/api/comments.ts`, `src/ui/post/PostComments.vue`, `CommentItem.vue`, `StampIcon.vue`, `src/ui/post/stampIcons.ts`; Test `tests/unit/comments.test.ts`, `tests/e2e/comments.spec.ts`

**Produces:** `interface Comment { key; id; by: Person | null; at; edited; text; pictures; pinned; labels; stamps: { name; category; count }[]; replies; language; can: Record<string, boolean>; removed: string }`, `commentList(model, id, order)`, `replyList(comment)`, `translateComment(id, language)`.

- [ ] Tests: popular and newest, pinned, removed, name pictures on and off, signature or title, replies, nested replies, locked and hidden, "Show more comments", Translate, Copy link, nothing asked before the comments come near the window.
- [ ] Red, green, commit "Show comments with their stamps and replies".

### Task 9: Writing comments

**Files:** Create `src/ui/editor/{createEditor.ts,PostEditor.vue,emoji.ts,draft.ts}`, `src/ui/post/StampPicker.vue`; Modify `src/api/comments.ts`, `package.json`; Test `tests/unit/draft.test.ts`, `tests/e2e/writing.spec.ts`

**Produces:** `createEditor(element, { html, advanced, onChange, onMention }): Editor` with GameBanana's extensions and shortcuts; `<PostEditor v-model :draft-key :label :send>`; `addComment`, `addReply`, `editComment`, `removeComment`, `loadStamps`, `saveStamps`, `setPin`, `setTopAnswer`, `setExemplified`, `uploadPicture`, `findMembers`.

- [ ] Tests: every button and shortcut gives GameBanana's markup; Source and back keeps it; an empty text is not sent; `@` finds a member and its id goes along; drafts survive going to another tab and back and are gone after posting; Discard asks again; a refusal keeps the text; reply, edit, delete, stamp, pin; locked stamps; pictures only with the unlock; pasted markup is filtered.
- [ ] Red, green, commit "Let members write comments, replies and stamps".

### Task 10: Titles as their makers made them

**Files:** Create `src/ui/titleLook.ts`; Modify `src/api/entries.ts` (`look: Look | null`), `EntryTile.vue`, `EntryLine.vue`, `EntryStory.vue`, `PostHead.vue`; Test `tests/unit/titleLook.test.ts`, `tests/e2e/lists.spec.ts`

**Produces:** `titleStyle(look): { '--c'; '--h'; '--shadow'; '--shadow-hover'; fontFamily }`, `readable(color): string` (at least 3 to 1 on `#1a1a1a`, only lighter, the same hue).

- [ ] Tests: the four borders, missing border colours, a dark colour made readable, the preference off, games never.
- [ ] Red, green, commit "Show the fonts and colours members chose for their titles".

### Task 11: Proof

**Files:** Modify `scripts/check-live.mjs`, `tests/firefox/interface.test.mjs`, `docs/gamebanana-data.md`, `docs/gamebanana-navigation.md`, `README.md`

- [ ] Firefox: a mod opens, a comment is written with a shortcut and sent to the fake site.
- [ ] The live check opens one real post of every kind and passes as a guest.
- [ ] Pictures at 1440, 900 and 390 px next to the mockup; contrast on artwork; the size of `content.js`.
- [ ] `npm run check`, `npm test`, both browser sets. Final review by a fresh reviewer, fixes, commit "Check the post pages on the live site".
