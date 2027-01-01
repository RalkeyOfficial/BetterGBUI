# Updates and todos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let members add and change updates and todos of their posts in our own pages, which is part 1 of stage 3c.

**Architecture:** `src/api/logs.ts` sends updates and todos through the data feed, always starting from the record as GameBanana gave it. The dialog for an update is made of small pieces in `src/ui/posting`, which New version and the form use again in parts 2 and 3. The text field is taken out of `PostEditor` into `TextPad`, and what someone types is kept in IndexedDB through `src/drafts.ts`.

**Tech Stack:** TypeScript 5.9, Vue 3.5, TanStack Query, Tiptap, WXT, Vitest, Playwright, selenium-webdriver.

**Spec:** `docs/superpowers/specs/2027-01-01-posting-design.md`, the parts "Updates and todos", "Text", "What is kept" and the table "Updates and todos use the data feed". The look is in `.mockups/v8` (`?p=updates`, `?p=todos`, `?p=version`; code in `pages.js`, styles in `form.css`). Read `docs/loading.md` and `docs/testing.md` first.

Parts 2, 3 and 4 get their own plans when they start, because they depend on what reading all forms again and the first live check show. Offering finished todos as lines of an update comes with New version in part 3.

## Global Constraints

- No test and no check writes to the real GameBanana.
- Something is only sent after a click on the button that says so. Enter in a field of the update dialog never sends it. Only a new todo is added with Enter.
- Nothing is sent again by itself. Without a clear answer the page says that it may have worked.
- A change sends the whole record back, with only what the user changed replaced. That is what GameBanana's own page does.
- Recommended parts never block posting. Leaving one out is a deliberate click.
- Every change goes through `useAct`, and makes the post and its tab old, as in `docs/loading.md`.
- No new dependencies. Names from others show as plain text, HTML only through `RichText`.
- Usable from 360px wide, without sideways scrolling, with visible keyboard focus.
- All styles end up in one file. New class names start with `upd-`, `todo-` or `pad-` and are searched for before use.
- Work happens on `main`, which the user agreed to. Nothing is pushed.

## Review Focus

- The blurb of an older update holds something our editor does not know, and only the version is changed: the blurb goes back letter for letter (Tasks 1 and 4).
- An older update belongs to files that are no longer on the post: they stay in it after a change (Task 4).
- GameBanana gives no answer while posting, and the tab is closed: the update is not posted twice without a warning (Task 3).
- Two accounts use the same browser: neither sees what the other was writing (Task 3).
- Ticking a todo fails, or is double-clicked: one request, and the box shows how it is on GameBanana (Task 5).

---

### Task 1: A text field on its own

**Files:** Create `src/ui/editor/TextPad.vue`, `src/ui/editor/lost.ts`; Modify `src/ui/editor/PostEditor.vue`, `src/ui/editor/createEditor.ts`; Test `tests/unit/lost.test.ts`, existing `tests/e2e/writing.spec.ts`

**Produces:**
- `lostIn(html: string, styles: boolean): string[]` in `lost.ts`: what the editor would take out of this text, in words for people, such as `<iframe>` or `style on <p>`, each once. Empty when nothing. It puts the text through an editor made with the same extensions as `createEditor`, and compares the elements, attributes and words of both. `rel`, `target` and `class` on links, the order of attributes, white space between blocks and empty paragraphs at the end do not count.
- `TextPad`, with the heading, Write and Source, the toolbar, its panels and the names after `@`:

```ts
props: { label: string; /** HTML, as it was before anyone typed. */ start: string; locked?: boolean; onPictures?: (files: File[]) => void; /** Keeps what the editor does not know. */ exact?: boolean }
model: string // HTML
expose: { finish(): string } // takes over what was typed as source, and gives the text to send
slot: default // between the heading and the field
```

  The model is exactly `start` as long as nothing changed, also after typing something and taking it away. With `exact` and something in `lostIn(start)`, it opens as Source, and what is typed there is the model letter for letter.

- [ ] Unit tests for `lostIn`: `[]` for every markup in the table `EVERY` of `writing.spec.ts`, for a mention, a YouTube video, a table and `<a href="https://x.example" target="_blank" rel="nofollow">x</a>`. `['<iframe>']` for an iframe of another site, `['style on <p>']` for `<p style="font-size:40px">`, `['<font>']` for `<font size="5">`. With `styles` false, a colour is lost, and with true it is not.
- [ ] Red, implement, green. `createEditor` gives its list of extensions as a function, so both use one list.
- [ ] Move the field out of `PostEditor`. It keeps the pictures, the buttons, the draft and what `asks` shows, in the slot. Every test in `writing.spec.ts` passes without a change to it.
- [ ] The note of `exact`: "Our editor does not know everything in this text: {list}. So you see its source, and GameBanana gets it exactly as it is here." Below it a button "Use the editor", which asks once more with "This takes out {list}. Go on?". Its browser test comes with Task 4, the first place that uses it.
- [ ] Commit "Take the text field out of the editor for comments".

### Task 2: Reading and sending updates and todos

**Files:** Create `src/api/logs.ts`; Modify `src/api/postLists.ts`, `src/queries/changes.ts`, `src/ui/views/GuildView.vue`, `tests/fixtures/posts.ts`; Test `tests/unit/logs.test.ts`, `tests/unit/postLists.test.ts`, `tests/unit/changes.test.ts`

**Produces:**
- `postLists.ts`: `Update` gains `mayEdit: boolean; mayTrash: boolean; raw: object`. `Todo` becomes:

```ts
export interface Todo {
  key: number; text: string; priority: string; /** 1 low, 2 normal, 3 high. */ level: number; percent: number; done: boolean;
  /** As 2027-01-31, or empty. */ deadline: string; /** As #00b8e6, or empty. */ color: string; sticky: boolean;
  mayEdit: boolean; mayTrash: boolean; raw: object;
}
export function toTodo(record: any): Todo | null;
```

  Rights come from `_aAccess.Update_Edit`, `Update_Trash`, `Todo_Edit`, `Todo_Trash`. `_nPriority` can be text, and without it `level` is 2. A colour or deadline in another form is empty.
- `logs.ts`:

```ts
export const CHANGES = ['Addition', 'Improvement', 'Bugfix', 'Removal', 'Adjustment', 'Amendment', 'Feature', 'Optimization', 'Overhaul', 'Refactor', 'Suggestion', 'Tweak'] as const;
export interface Change { kind: string; text: string }
export interface UpdateForm { title: string; version: string; changes: Change[]; text: string /* HTML */; files: number[]; significant: boolean }
export const emptyUpdate = (): UpdateForm; // significant, the rest empty
export const formOf = (update: Update): UpdateForm; // from `raw`, without cleaning anything
export function addUpdate(model: string, id: number, form: UpdateForm): Promise<void>;
export function editUpdate(update: Update, form: UpdateForm): Promise<Update>;
/** The kinds of posts with files. */
export const WITH_FILES = ['Mod', 'Tool', 'Wip', 'Sound', 'Spray', 'Model'];
export interface FileChoice { id: number; name: string; version: string; archived: boolean; added: number }
export function loadFileChoices(model: string, id: number, signal?: AbortSignal): Promise<FileChoice[]>; // GET {Model}/{id}/Files

export interface TodoForm { text: string; level: number; percent: number; deadline: string; color: string; sticky: boolean }
export function addTodo(model: string, id: number, text: string, level: number): Promise<void>;
export function editTodo(todo: Todo, form: TodoForm, plus: boolean): Promise<Todo>;
export function toggleTodo(todo: Todo): Promise<Todo>;
export function removeTodo(todo: Todo): Promise<void>;
```

- `changes.ts`: `askAgain(all: QueryKey[]): void` asks at once for what is on screen and marks the rest old. It replaces the line in `GuildView.vue` that does this.

- [ ] `tests/fixtures/posts.ts`: `updatesOf(total, more?)` and `todosOf(open, done, more?)`, where `more` is added to each record. Updates get `_aFileRowIds`, `_bIsSignificant` and `_aAccess`, todos `_nPriority` and `_aAccess`, all rights false. Existing tests stay as they are. A new answer `Files` for the full mod: two files, one of them archived.
- [ ] Unit tests on updates, each with the exact method, path and body:
  - `addUpdate('Mod', 7, …)` sends `POST Mod/7/Update`. Empty title, version and text are left out of the body, because GameBanana shows an update with an empty title without a name. `_aChangeLog`, `_aFileRowIds` and `_bIsSignificant` are always there. Lines without text are left out, and a change without a kind has `cat: ''`.
  - `editUpdate` sends `PATCH Update/5` with everything of `raw`. Changing only the version changes only `_sVersion`: a `cat` of `-`, HTML with an iframe, and the number of a file that is gone stay. A title that was there and is emptied is sent as `''`. One that was never there stays away.
  - The answer's `_aUpdate` is put over `raw`. Without it, the result is what was sent.
- [ ] Unit tests on todos: a new one sends `{"_nCompletion":0,"_nPriority":2,"_sText":"…"}`. A change without Todos+ leaves `_sColor`, `_dsDeadline` and `_bIsSticky` out of the body, and one with it sends them. `PATCH Todo/3/Toggle` without a body, whose answer is put over the record, and without `_bIsComplete` in the answer the todo is the other way round. `DELETE Todo/3`.
- [ ] Unit test on `askAgain`: what is on screen is asked once, what is not is only old.
- [ ] Red, implement, green. Commit "Read and send updates and todos".

### Task 3: Adding an update

**Files:** Create `src/drafts.ts`, `src/ui/posting/{suggest.ts,UpdateBox.vue,PartBox.vue,ChangeLines.vue,BumpChoice.vue,FoldRow.vue,posting.css}`; Modify `src/ui/post/{OwnerActions.vue,PostUpdates.vue,ModalBox.vue}`; Test `tests/unit/suggest.test.ts`, `tests/unit/drafts.test.ts`, `tests/e2e/updates.spec.ts`, `tests/e2e/owner.spec.ts`

**Consumes:** `TextPad`, everything on updates in `logs.ts`, `askAgain`.

**Produces:**
- `suggest.ts`: `nextVersions(now: string): { version: string; about: string }[]`, and `readLines(text: string): Change[]` for a pasted list.
- `drafts.ts`, in IndexedDB `bgbui`, store `drafts`, with the key `[account, place]`:

```ts
export interface Draft<T> { at: number /* seconds */; sent: boolean; value: T }
export function readDraftOf<T>(account: number, place: string): Promise<Draft<T> | null>; // never rejects
export function keepDraft(account: number, place: string, draft: Draft<unknown> | null): Promise<boolean>; // false when the browser keeps nothing
```

- `UpdateBox` with props `{ update?: Update }` and the event `close`. Without `update` it adds one.
- `PartBox` `{ title; about; mark?: 'wanted' | 'done' }`, `ChangeLines` with model `Change[]`, `BumpChoice` with model `boolean`, `FoldRow` `{ title; about; value: string }` with a slot. These know nothing of a post.
- `ModalBox` gains `wide?: boolean` (900px) and a slot `foot` that stays in view.

- [ ] Unit tests for `nextVersions`: `1.2` gives `1.2.1` small fix, `1.3` something new, `2.0` big change. `1.2.29` gives `1.2.30`, `1.3`, `2.0`. `v1.2` keeps its `v`. `3` gives `3.1` and `4.0`. `''`, `beta 2`, `1.2.3.4` and `2026.12.30` give nothing.
- [ ] Unit tests for `readLines`: `- A small size, Addition` is `{ kind: 'Addition', text: 'A small size' }`, also with `addition` or `*`. `Red, green and blue` stays whole. Empty lines are left out.
- [ ] Unit tests for `drafts.ts` without IndexedDB and with one that throws: reading gives null, keeping gives false. How it keeps things is tested in the browser.
- [ ] The dialog, as `upBox` and `version` in the mockup, titled "Add update", in this order:
  - **Version**, "Only on this update. The version of the post itself is under Edit.", recommended. When the post has another version than the latest update, a button offers that one, "{version}, on your post now". Then those of `nextVersions` for the latest update, or for the post when there are none.
  - **What changed**, "One line for each change, so people can see whether they want it.", recommended. Buttons for the first four of `CHANGES` and "Something else", and "Paste a list". Each line has its kind, its text, "Move up" on all but the first, and "Remove". Enter in a line adds the next one. The examples in empty lines are those of the mockup.
  - **Files**, "The files that belong to this update.", for `WITH_FILES` when the post has any. Archived ones say so. Files that were added after the latest update are chosen already. When they fail to load, this part says so with "Try again", and the rest works.
  - **Is this a significant update?**, "Only say yes when there is something to see." Yes: "It has something new. It goes to the top of the lists for a while." No: "A correction or a small fix. It stays where it is." It starts at Yes, as on GameBanana.
  - Optional: **Title**, "Without one it is called "Version {version}"." and **Blurb**, "A text below the changes, for a story about the update or what does not fit in a list.", with `TextPad` and `exact`.
- [ ] The button is "Post version {version}" or "Post update", and is off while nothing is filled in. With the version or the changes open, a click shows "Before you post" with each and its reason from the mockup, "Fill it in", which goes to the first, and "Post without it".
- [ ] "Add update" in `OwnerActions` opens the dialog instead of GameBanana's page. The link above the tab goes away, because the button is in the head of every tab. After posting: "Your update is posted.", one more update on the post, and the list and the latest update are asked for with `askAgain`.
- [ ] Browser tests: a whole update, from an empty dialog to the exact body. Leaving the version out, and "Fill it in" puts the focus in it. Enter in the version and in a title sends nothing. A double click sends one. Moving a line up. A pasted list. A refusal shows GameBanana's reason and keeps everything. A question has no Files and asks nothing from `/Files`. The first update of a post. In `owner.spec.ts` the button takes the place of the link.
- [ ] Browser tests on keeping: closing the dialog, or the tab, and opening it again gives everything back, with "You were writing this {ago}." and "Start over". Another account gets an empty one. Nothing is kept after posting. `sent` is set before sending, and taken away by a clear refusal. With it, the dialog opens with "This was on its way {ago}, without an answer. Look at the updates of this post before you post it again." When nothing can be kept, the dialog says so once something was typed: "This browser keeps nothing for GameBanana, so this is gone when you close it."
- [ ] The dialog cannot be closed while it is sending. At 360 and 1440px nothing scrolls sideways, and the button to post stays in view.
- [ ] Commit "Add updates on our own page".

### Task 4: Changing and deleting updates

**Files:** Modify `src/ui/post/{PostUpdates.vue,UpdateItem.vue}`, `src/ui/posting/UpdateBox.vue`; Test `tests/e2e/updates.spec.ts`

**Consumes:** `UpdateBox` with `update`, `editUpdate`, `formOf`, `list.change` of `useList`.

- [ ] On the tab, an update has "Change this update" with `mayEdit`, and "Delete this update" with `mayTrash`, which is a link to `/updates/admin/trash/{row}`. The overview shows neither.
- [ ] The dialog is titled "Change this update" and its button is "Save". It asks nothing before saving, offers no versions, and chooses no files by itself. Save is off while nothing changed. What was typed is kept under the number of the update. After saving: "The update is changed.", and the item changes in its place.
- [ ] Files of the update that are no longer on the post are named from its `_aFiles`, with "no longer on the post". They can be taken out.
- [ ] Browser tests: the exact body after changing only the version, with a blurb that holds an iframe and a file that is gone. That blurb opens as Source with its note, changing it there sends it letter for letter, and "Use the editor" names the iframe first. Someone with only one of both rights sees only that one. Changing an update on the second page leaves the list as long as it was. An unfinished change of one update does not show in another one or in a new one.
- [ ] Commit "Change updates on our own page".

### Task 5: Todos

**Files:** Create `src/ui/post/{TodoNew.vue,TodoRow.vue,TodoEdit.vue}`; Modify `src/ui/post/{PostTodos.vue,TodoItem.vue,PostTabs.vue}`, `src/ui/post/post.css`; Test `tests/e2e/todos.spec.ts`, `tests/e2e/owner.spec.ts`

**Consumes:** everything on todos in `logs.ts`, `askAgain`, `readDraft` and `writeDraft` of `src/ui/editor/draft.ts`, `ConfirmButton`, `Choices`.

- [ ] For everyone: what is open first, sorted by sticky and then priority, and what is done below the heading "Done". `TodoItem` shows the deadline as "Before 31 January 2027", the colour as a line at its left, "At the top" for a sticky one, and how far it is as a bar with its number in the title. A visitor gets no controls.
- [ ] `TodoNew`, for `Todo_Add`, as in the mockup: the field "What do you want to do?" of at most 200 characters, Low, Normal and High, and "Add". Enter adds it. Below it "Subscribers get a notification when you complete one." Afterwards the field is empty and has the focus, the list is loaded again and the post has one more. The text is kept with `writeDraft` until then, also after a refusal or when the login expired.
- [ ] `TodoRow`, with `mayEdit`: a box to tick, and "Change". Ticking sends at once. The box is off while it is on its way, and goes back when it fails, with the reason in the row. Afterwards the row moves, the focus goes with it, and the number in the tab is right.
- [ ] `TodoEdit`, in the place of the row: text, priority and how far it is, from 0 to 99 in steps of 1, or to 100 when it is there already. A done one has no slider. With the unlock `todosplus` also Deadline, Color with "No color", and "Keep it at the top". Without it nothing is said about them. "Save" puts the focus back on "Change". Escape or "Cancel" leaves it. "Delete", with `mayTrash`, asks "Really delete it?".
- [ ] Browser tests with the exact requests for adding, ticking, back, changing with and without Todos+, and deleting. An open one at 42 percent of which only the text changes still sends 42. A double click on a box sends one request. A failed tick puts the box back. Someone with `Todo_Trash` but without `Todo_Edit`, and the other way round, gets only what they may. A text of 200 letters without spaces at 360px. In `owner.spec.ts` the field takes the place of the link.
- [ ] Commit "Add, tick and change todos on our own page".

### Task 6: On the real site

**Files:** Modify `scripts/check-live.mjs`, `tests/firefox/interface.test.mjs`, `docs/gamebanana-data.md`, `docs/loading.md`, `docs/roadmap.md`

- [ ] `check-live.mjs posts`: the first update of mod 440088 has `_aChangeLog`, `_aFileRowIds`, `_bIsSignificant` and `_aAccess`, its first todo `_nPriority`, `_nCompletion` and `_aAccess`, and its `Files` is a list with `_idRow`, `_sFile` and `_bIsArchived`. It only reads.
- [ ] Firefox: the dialog opens on the test server, something typed is there after closing and opening it, and an update is sent.
- [ ] `npm run test:all`.
- [ ] `node scripts/look.mjs` for `/mods/updates/440088` and `/mods/todos/440088` as a guest, and with `--account` for the user's own tool with a click on "Add update", wide and on a phone. Nothing is filled in or sent there. Look at every picture.
- [ ] A fresh reviewer compares the mockup with the build, item by item and as the owner of a post. Another one reviews the code. Put back what was lost by accident, and list for the user what differs on purpose: no deleting in place, "Move up", a question before a skipped version also here.
- [ ] Docs: the requests and fields in `gamebanana-data.md`, `askAgain` in `loading.md`. The roadmap says that part 1 of 3c is done and part 2 is next, and that no real update or todo was sent from our pages yet.
- [ ] Commit "Check updates and todos on the live site".
