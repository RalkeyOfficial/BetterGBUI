# The form for a new mod Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Post a new mod through our own step by step form, from the Start page to the finished post, which is part 2 of stage 3c.

**Architecture:** `src/form` holds everything without a screen: it opens GameBanana's own form in a hidden frame, turns it into plain data (`FormCopy`), puts the values of the user in it and sends it. `src/ui/form` holds the pages. Both only share `PostValues`, so the page works before GameBanana's form has loaded. What belongs to a part, such as its advice, stands in one list, so part 4 can add kinds with a short list each.

**Tech Stack:** TypeScript 5.9, Vue 3.5, TanStack Query, Tiptap, WXT, Vitest, Playwright, selenium-webdriver.

**Spec:** `docs/superpowers/specs/2027-01-01-posting-design.md`. The look and every text are in `.mockups/v8`: `?p=start` and `?p=new&step=1` to `8`. Parts, texts and advice are in `fields.js`, steps and the bar at the bottom in `layouts.js`, Start in `pages.js`, styles in `form.css`. Where this plan says "as in the mockup", its texts are used letter for letter. GameBanana's form for a mod, without tokens, is in `.mockups/3c-saved/forms/mods.json`, and its scripts are in `.mockups/3c-saved/gamebanana/inline.js`.

Not in this part: editing, New version, "Copy from an earlier post", and all other kinds. Those keep GameBanana's own form.

## Global Constraints

- No test, check or look at the live site writes to the real GameBanana. The live checks are done by the one who leads the work, after the user said yes to each.
- Nothing is posted without a click on "Post", and nothing is sent twice by itself.
- What someone typed or chose stays after a failure, a closed tab or an expired login.
- Nothing recommended blocks posting. Leaving it out is a deliberate click.
- The names of GameBanana's fields are read from its form each time, never stored or written down in code. Tokens are never shown, logged or committed.
- A part that was not changed is sent exactly as GameBanana's form has it.
- No new dependencies. Names from others show as plain text, HTML only through `RichText`.
- Usable from 360px wide, without sideways scrolling, with visible keyboard focus. Everything that can be dragged can also be moved with buttons.
- New class names start with `add-` and are searched for before use. Existing pieces in `src/ui/posting` are used where they fit.
- Nothing of this slows down other pages: the form is only fetched on the page of the form, and the long license texts only when one is chosen.
- Work happens on `main`, which the user agreed to. Nothing is pushed.

## Review Focus

- The form was open for hours, and the login expired or another account logged in: posting stops, says so, and nothing is lost or posted in the wrong name (Tasks 4 and 10).
- Pictures are moved, removed and added while others still upload, and two have the same name: exactly what is on screen is posted, in that order (Tasks 3 and 7).
- The same unfinished post is open in two tabs: only one of them can change and post it (Task 5).
- Someone presses Back in the browser in the middle of the steps: they get the previous step, not an empty form or another page (Task 6).
- A file of 0 bytes, a folder that was dropped, or a name without an ending or with Japanese letters and quotes: it is uploaded, or refused with a reason, and never stops the others (Tasks 3 and 7).

---

### Task 1: A hidden copy of GameBanana's form

**Files:** Create `src/form/frame.ts`, `src/form/copy.ts`, `docs/gamebanana-forms.md`, `tests/fixtures/forms.ts`; Modify `tests/fixtures/server.ts`, `CLAUDE.md`; Test `tests/unit/formCopy.test.ts`, `tests/unit/frame.test.ts`, `tests/firefox/form.test.mjs`

**Produces:**

```ts
// copy.ts: plain data, so the frame can go at once
export interface FormField { name: string; kind: 'hidden' | 'text' | 'select' | 'many' | 'check' | 'radio'; value: string; max: number; /** Value and label. */ options: [string, string][] }
export interface FormPart {
  /** The id of its fieldset, such as `Requirements`. */ id: string;
  title: string; /** GameBanana's description, as plain text. */ about: string;
  required: boolean; /** Needs an unlock, so it has no field. */ locked: boolean;
  /** What all its names start with. */ name: string;
  fields: FormField[];
  /** What its own page would send for it now. */ sends: [string, string][];
}
export interface UploadLimits { /** `d` or `sdpid`. */ token: string; slots: number; bytes: number; formats: string[]; least: number; /** Only for pictures. */ size?: { min: [number, number]; max: [number, number] } }
export interface FormCopy {
  action: string;
  parts: FormPart[];
  /** Everything in the order of the page. `part` is null for what stands outside, such as the token. */
  sends: { part: string | null; entries: [string, string][] }[];
  pictures: UploadLimits | null; files: UploadLimits | null;
}
export function readCopy(page: Document): FormCopy;
// frame.ts
export class FormRefused extends Error { /** What GameBanana says instead, as plain text. */ said: string; link: { name: string; href: string } | null }
export class FormGone extends Error { reason: 'login' | 'failed' }
export function cleanPage(html: string): string;
export function openForm(slug: string, game: number | null, signal: AbortSignal): Promise<FormCopy>;
```

- [ ] `tests/fixtures/forms.ts` makes a page for `/mods/add` like the real one, with made-up names: all 39 parts in their order with the same ids, classes, options (three of a long list are enough) and defaults, names of 32 letters, a token `FormName` that works once, and inline scripts that add the author groups, the requirement row and the lists on submit, as in `inline.js`. It also has a statistics script, a `StrangeBerry` script and a picture, each of which would leave a hit on the made-up server. The server gives it on `/mods/add`, and on `/requests/add` a page that only says "You don't have enough points (50) to make a Request!".
- [ ] Unit tests for `readCopy`, on a page with the scripts already done: 39 parts; `required` for exactly Name, Category, Article, Ported, WhoIsTheCreator, SubmissionAuthors, Screenshots, Files and AiUsage; `locked` for PortfolioImage, AnalyticsToggle, PortfolioToggle and DownloadLogMode; limits for pictures `{ slots: 50, bytes: 6_100_000, least: 2, size: { min: [400, 100], max: [2560, 2048] } }`, and for files `{ slots: 20, bytes: 1_600_000_000, formats: ['zip', 'rar', '7z', 'bnp', 'json'] }`; `sends` of all parts together is exactly what `new FormData(form)` gives, in its order; the JSON lists of pictures and files are made from the `li` of each, as its submit button does, without clicking that button. A `<` or an unknown part in the page changes nothing for the others.
- [ ] Unit tests for `cleanPage`: kept are inline scripts, scripts of GameBanana's `/js/` and jQuery of `ajax.googleapis.com`. Gone are all other scripts, `StrangeBerry`, inline scripts with `googletagmanager`, `gtag(`, `dataLayer` or `quantserve`, and every `link`, `img`, `iframe`, `style` and `meta` with `http-equiv`. It has a `base`, and a last script that says it is done.
- [ ] `openForm`: fetch with the login, `cleanPage`, a hidden frame with `srcdoc`, wait for the last script, `readCopy`, remove the frame. A page without `form.MainForm` is `FormRefused` with what it says. An answer that is the login page, or a page for a guest, is `FormGone('login')`. Longer than 20 seconds in total is `FormGone('failed')`. Stopping it removes the frame. Two at once do not get in each other's way.
- [ ] Firefox test: on the made-up site the form opens, `readCopy` gives the same number of parts and entries as in Chromium, and the statistics, `StrangeBerry` and the picture left no hit. The same in a browser test in Chromium. Until Task 6 both use a small test hook of the test build, which Task 6 removes.
- [ ] `docs/gamebanana-forms.md`, in our own words: how the form is built, sent and answered, how uploads work, the fields and values of each part, which part belongs to which kinds, and what is required where, from `.mockups/3c-saved/forms/*.json` and the lists in the design. No tokens, no names of 32 letters, no personal data. Name it in `CLAUDE.md`.
- [ ] Commit "Read GameBanana's form for a new mod".

### Task 2: The values of a post, and putting them in the form

**Files:** Create `src/form/values.ts`, `src/form/write.ts`, `src/form/licenses.ts`, `public/licenses/{gpl3,gpl2,agpl3,mpl,apache,cc0}.txt`; Modify `wxt.config.ts`; Test `tests/unit/formWrite.test.ts`, `tests/unit/licenses.test.ts`

**Consumes:** `FormCopy`. **Produces:**

```ts
// values.ts
export interface Person { id: string; name: string; role: string; url: string; /** Their number when they are a member. */ member: number; me: boolean }
export interface Heading { id: string; name: string; people: Person[] }
export type NeedKind = 'mod' | 'file' | 'setting' | 'other';
export type NeedState = 'Installed' | 'Uninstalled' | 'Present' | 'Absent' | 'Enabled' | 'Disabled' | 'On' | 'Off' | 'True' | 'False';
export interface Need { id: string; kind: NeedKind; name: string; url: string; level: '' | 'Required' | 'Recommended'; state: '' | NeedState }
export interface Picture { id: string; name: string; caption: string }
export interface PostFile { id: string; name: string; size: number; about: string; version: string }
export type Right = 'yes' | 'no' | 'ask' | 'only_if_same';
export type Area = 'art' | 'code' | 'audio' | 'concept' | 'profile';
export type AiLevel = 'na' | 'no' | 'mi' | 'mo' | 'ma';
export interface PostValues {
  title: string; category: number; subtitle: string; version: string;
  /** HTML. */ body: string; asks: string; notes: string; install: string;
  ratings: string[]; /** "None of these", which is ours. */ unrated: boolean;
  port: '' | 'yes' | 'no';
  who: '' | 'me' | 'us' | 'them'; /** Whether others made something in it, which is ours. */ others: '' | 'yes' | 'no'; credits: Heading[];
  helpers: string[];
  license: { id: string; name: string; /** HTML, only for a text of one's own. */ own: string; rights: (Right | '')[] };
  pictures: Picture[]; files: PostFile[]; media: string[]; alt: { url: string; name: string }[];
  tags: string[]; needs: '' | 'yes' | 'no'; requirements: Need[];
  ai: Partial<Record<Area, AiLevel>>;
  oneclick: { mode: '' | 'enable_all' | 'disable_all' | 'enable_specific'; managers: string[] };
  /** Settings, lists to choose one from and simple parts we do not know, by the id of their part. What is not in it stays as GameBanana has it. */
  plain: Record<string, string>;
}
export const emptyValues = (): PostValues => …;
// write.ts
export interface Uploaded { /** What GameBanana gave for each picture, by our id. */ pictures: Map<string, { ticket: string }>; files: Map<string, { row: string; receipt: string }> }
export function write(copy: FormCopy, values: PostValues, texts: { license: string }, done: Uploaded): [string, string][];
/** Parts that the page must have and know, or that are required and unknown to us. Not empty means GameBanana's own form. */
export function strange(copy: FormCopy): string[];
/** Optional parts we do not know: those we can show, and those we can only name. */
export function unknown(copy: FormCopy): { simple: FormPart[]; other: FormPart[] };
// licenses.ts
export interface License { id: string; name: string; about: string; rights: Right[]; text: string | null }
export const LICENSES: [group: string, licenses: License[]][];
export function licenseText(id: string, name: string, year: number): Promise<string>; // HTML
```

- [ ] The most important test: `write` with `emptyValues()` gives exactly what the form itself sends. Then one test for each part that changing only that part changes only the entries of that part, with these values:

| Value | Entries, after the name of the part |
| --- | --- |
| `title`, `subtitle`, `version`, the four texts | one value |
| `category: 30395` | `_chld` = `30395`, and the part itself keeps the game |
| `port: 'no'`; `who: 'us'`; `who: 'them'` | `false`; `true`; `false` |
| two headings, one empty | `[1][group_name]`, then for each person `[1][author_userids][]`, `[1][author_names][]`, `[1][author_offsite_urls][]`, `[1][author_roles][]`. The empty heading and empty people are left out, and the others count on from 1 |
| a member; someone who is not | the number and no address; an empty number and the address |
| a requirement `XXMI`, Required, Installed | `[_aDescriptions][]`, `[_aUrls][]`, `[_aActions][]` = `1`, `[_aActionRecommendations][]` = `1` |
| one of kind `other` | `< select >` as the last |
| `needs: 'no'`, or no name in any row | as the form itself has it |
| `license.id: 'gpl3'` | the text in License, `[_bIsEnabled]` as its box sends it when ticked, `[_aOptions][1]` to `[7]` = `yes only_if_same only_if_same only_if_same only_if_same yes yes` |
| `license.id: ''` | both parts as the form itself has them |
| ratings, tags, media, helpers | one `[]` for each. None at all: as the form itself has it |
| alternate sources | `[_aUrls][]` and `[_aDescriptions][]` |
| `ai` with all five | `[art]` to `[profile]` |
| two pictures, moved | one JSON list `[{"name":"_sCaption",…},{"name":"_sTicketId",…}, …]` in the order of `values.pictures` |
| two files | JSON `[[{"name":"_sDescription",…},{"name":"_sVersion",…},{"name":"_idFileRow",…},{"name":"_sUploadReceiptId",…}], …]` |
| `plain: { Status: '2' }` | `2` |

- [ ] Tests for `strange` and `unknown`: a required part `NewThing` is strange, and so is a page without `Files`. An optional part with one select, one line of text or one choice is `simple`, one with two fields is `other`. Both kinds are sent as the form has them when nobody touched them.
- [ ] Licenses are taken over from `.mockups/v8/build-licenses.py`, with its names, descriptions and answers (`y` is yes, `n` no, `a` ask, `s` only_if_same). The six long texts come from `/usr/share/licenses/spdx` into `public/licenses`, open to the page in `wxt.config.ts` like the fonts. As HTML, a blank line starts a new `<p>`, any other line break is a `<br>`, and everything is escaped. Tests: each license has seven answers; `licenseText('mit', 'A & B', 2027)` has `Copyright (c) 2027 A &amp; B`; no `{name}` or `{year}` stays in any.
- [ ] Commit "Put the values of a post in GameBanana's form".

### Task 3: Uploading pictures and files

**Files:** Create `src/form/upload.ts`, `src/form/picture.ts`, `src/ui/form/useUploads.ts`; Modify `src/api/client.ts`, `tests/fixtures/server.ts`; Test `tests/unit/upload.test.ts`, `tests/unit/picture.test.ts`, `tests/unit/useUploads.test.ts`

**Produces:**

```ts
// picture.ts
export type Plan = { do: 'keep' } | { do: 'convert'; size: [number, number]; why: string } | { do: 'refuse'; why: string };
export function planFor(file: { name: string; type: string; size: number }, size: [number, number], limits: UploadLimits): Plan;
export function prepare(file: File, limits: UploadLimits): Promise<{ file: File; note: string }>; // throws an Error with the reason
// upload.ts
export function sendPicture(file: File, token: string, signal: AbortSignal): Promise<{ ticket: string; shown: string }>;
export function sendFile(file: File, token: string, signal: AbortSignal, on: (part: number) => void): Promise<{ row: string; receipt: string; added: number }>;
export function versionIn(name: string): string;
// useUploads.ts
export type UploadState = { at: 'waiting' } | { at: 'busy'; part: number } | { at: 'done' } | { at: 'failed'; why: string };
export function useUploads(limits: () => { pictures: UploadLimits; files: UploadLimits } | null): {
  add(kind: 'picture' | 'file', id: string, file: File): void; remove(id: string): void; again(id: string): void; stateOf(id: string): UploadState;
  /** Resolves when all of these are done, and rejects when one failed. */ settle(ids: string[]): Promise<Uploaded>; busy: ComputedRef<boolean>;
}
```

- [ ] `planFor`: a png of 1920x1080 and 2 MB is kept; webp, avif and bmp are converted with "Converted from WebP" (or the other name); 3840x2160 becomes 2560x1440; 3000x3000 becomes 2048x2048; a png of 8 MB is converted to jpg, in steps of quality from 0.92 down to 0.6 until it fits; a gif that fits is kept, any other gif is refused with the limit, because converting it stops it moving; smaller than 400x100 is refused with the limit; something that is no picture is refused by name. Alpha becomes white in a jpg.
- [ ] `sendPicture` posts `d` and the file as `files[]` to `/responders/jfu`. `sendFile` posts to `/responders/jfuare` with `sdpid`. Up to 1048576 bytes it goes in one piece, above that in pieces of that size with `Content-Range: bytes 0-1048575/3000000` and `Content-Disposition: attachment; filename="…"` with the name through `encodeURI`. The answer to the last piece counts. An `error` in the answer is the reason. A piece that fails on the network is sent once more, since nothing is posted by it, and then the file is "failed" with a button to try again. No time limit for a whole file, 60 seconds for a piece.
- [ ] `useUploads`: one at a time for each of the two kinds, in the order they were added. It waits for the limits when GameBanana's form is not there yet. Removing something stops its request and goes on with the next. A failed one does not stop the others. `settle` only looks at the ids it gets. Tests: three pictures of which the first is slow, the second is removed and the third fails once; two files with the same name keep their own ticket; a file of 0 bytes is refused with "This file is empty".
- [ ] `versionIn`, from `layouts.js`: `compact-numbers-1.2.zip` gives `1.2`, `mod_v2.0.1.7z` `2.0.1`, `ellen-4k.zip` and `skin-2024.zip` nothing.
- [ ] The made-up server answers both addresses like the real ones, and remembers what it got.
- [ ] Commit "Upload pictures and files".

### Task 4: Sending a new post

**Files:** Create `src/form/send.ts`; Modify `tests/fixtures/server.ts`, `tests/fixtures/forms.ts`, `src/queries/changes.ts`, `docs/gamebanana-forms.md`; Test `tests/unit/formSend.test.ts`, `tests/unit/changes.test.ts`

**Live check 1** was done on 2027-01-02 with an empty, private form, and made no post. A refused form comes back with status 200 on the same address, `/mods/add?gameid=…`, without a redirect, as the whole form with a new token. At the top stands `ul.LogMessages li` with "Woops - something went wrong. Please check the form". Each wrong part has the class `InputHasError` and its message in `p.InputError`:

| Part | Message |
| --- | --- |
| Name, Ported, WhoIsTheCreator | Field was blank |
| Category | Category was invalid |
| Article | Value must be between 5 and 50000 characters |
| SubmissionAuthors | No authors were specified! |
| Screenshots | At least 2 files are required |
| Files | At least 1 file is required |
| AiUsage | Please select an AI usage level for every mod area. |

This goes into `docs/gamebanana-forms.md`, and the made-up server answers a refused form in the same way. How a form that is accepted is answered is not known yet.

**Produces:**

```ts
export type Sent =
  | { is: 'posted'; id: number }
  /** GameBanana said no, or `write` threw `NoPlace` and nothing was sent. Messages that belong to a part, and the others. */
  | { is: 'refused'; parts: Record<string, string>; rest: string[] }
  /** It may have worked. `said` is a message that belongs to no part. */ | { is: 'unclear'; said: string }
  | { is: 'stopped'; why: 'login' | 'account' | 'strange' | 'failed'; said: string };
export function sendPost(ask: { slug: string; game: number | null; account: number; /** Who is logged in now, asked anew. */ who: () => Promise<number | null>; values: PostValues; done: () => Promise<Uploaded> }, signal: AbortSignal): Promise<Sent>;
export function findPost(account: number, model: string, title: string, since: number): Promise<{ id: number; /** Not older than `since`. Up to five minutes older is found too, for a clock that is off. */ sure: boolean } | null>;
```

- [ ] `sendPost` waits for the uploads, opens a new copy of the form each time, because a token works once and the page can be hours old, checks with `who` that the same account is still logged in, and that nothing in the form is strange, then sends it as `application/x-www-form-urlencoded`. It is `posted` only when the answer is the page of a new post, which is an address of `/{slug}/{number}`. It is `refused` when the form comes back with a message at one or more parts. Without one it is `unclear`, because a browser repeats a request by itself when a connection breaks, and the answer can be that of the repeated one. Everything after the request began that is neither is `unclear`, also a page we do not know. Everything before that is `stopped`, except `NoPlace`, which gives its reasons as `refused`. Line breaks go out as CRLF, as a browser sends them.
- [ ] Tests, each with the number of requests that reached `/mods/add`: posted (1); refused with a message for Name, which lands at the part; no answer (1, never 2); a 500 (1, unclear); the login expired while the form was open (0); another account (0); a required part we do not know (0); Access on Private while the form has no Access, which is `refused` with its reason (0).
- [ ] `findPost` looks through the latest submissions of the member for one with the same title that is not older than `since`. Private ones may not be in there, so nothing found does not mean that it failed.
- [ ] `after.posted(model, game, member)` in `changes.ts` makes the lists of the section, the game and the member old.
- [ ] Commit "Send a new post to GameBanana".

### Task 5: The Start page and unfinished posts

**Files:** Create `src/ui/form/StartView.vue`, `src/ui/form/kinds.ts`, `src/ui/form/form.css`, `src/form/unfinished.ts`; Modify `src/drafts.ts`, `src/mode.ts`, `src/ui/views/ViewsApp.vue`, `src/ui/views/router.ts`; Test `tests/unit/unfinished.test.ts`, `tests/unit/mode.test.ts`, `tests/e2e/start.spec.ts`

**Produces:**

```ts
// mode.ts, View gains
| { name: 'start'; game: number }                       // /add, /add?gameid=1. 0 is none
| { name: 'add'; model: string; game: number; draft: string } // /mods/add?gameid=1&draft=k3f9, only for models in FORMS
export const FORMS: readonly string[] = ['Mod'];
// drafts.ts
export function draftsOf<T>(account: number, start: string): Promise<{ place: string; draft: Draft<T> }[]>;
// unfinished.ts
export interface Unfinished { model: string; game: { id: number; name: string; icon: string }; step: number; values: PostValues; /** Recommended parts that were left out. */ skipped: string[]; /** Names of pictures and files that are not kept. */ missing: string[] }
export const newDraftId = (): string => …; // 8 letters and digits
export function listUnfinished(account: number): Promise<{ id: string; at: number; sent: boolean; post: Unfinished }[]>; // newest first
export function keepFile(account: number, draft: string, id: string, file: File): Promise<boolean>; // false when it is full
export function filesKept(account: number, draft: string): Promise<Map<string, File>>;
export function dropUnfinished(account: number, draft: string): Promise<boolean>; // with its files
export function claim(draft: string): Promise<(() => void) | null>; // null when another tab has it
```

- [ ] Places in the store: `New/{draft}` for the values, `New/{draft}/{id}` for a file. Files are kept as long as all of one post are at most 100,000,000 bytes together. `claim` uses `navigator.locks`, and without that always works. Tests: two accounts, removing takes the files along, a file over the limit, and a second claim.
- [ ] `/add?gameid=` and `/mods/add` without a game open Start. `/sounds/add?gameid=1` stays GameBanana's form, and so does `?bgbui=original`. `originalHref` of both views is the same address. Guests go to the login page, like on the account pages.
- [ ] Start as in the mockup: unfinished posts with "Go on" and a remove button that asks once more, the game with a search and the games the member follows or posted in, the kinds in the groups of `GROUPS`, with Jam after Contest and no line about points, `NOGAME`, and "A new category for". Each kind is a link to its address on GameBanana, so the ones that are not ours open GameBanana's form. The chosen game is in the address, and "Change" takes it out.
- [ ] Browser tests: from "Upload" in the bar to the form with two clicks; choosing a game with the keyboard; a guest; another account does not see the unfinished post; 360px wide.
- [ ] Commit "Add the page where a new post starts".

### Task 6: The steps

**Files:** Create `src/ui/form/AddView.vue`, `src/ui/form/useForm.ts`, `src/ui/form/parts.ts`, `src/ui/form/FormFoot.vue`, `src/ui/form/PartRow.vue`, `src/ui/form/fields/{LineField,TextField,ChoiceField,PickField}.vue`; Modify `src/ui/form/form.css`, `src/ui/posting/PartBox.vue`; Test `tests/unit/formParts.test.ts`, `tests/e2e/form.spec.ts`

**Produces:**

```ts
// parts.ts, without Vue
export type PartKey = 'files' | 'version' | 'alt' | 'reqs' | 'install' | 'oneclick' | 'pics' | 'media' | 'title' | 'category' | 'subtitle' | 'body' | 'ratings' | 'tags' | 'notes' | 'authors' | 'port' | 'ai' | 'studio' | 'helpers' | 'license' | 'paid' | 'comments' | 'asks' | 'issues' | 'donations' | 'ripe' | 'toc' | 'jam' | 'contest' | 'wip' | 'project' | 'locked';
export interface PartInfo {
  /** The ids of GameBanana's parts behind it. */ ids: string[];
  title: string; about: string;
  /** For what GameBanana requires: what is missing, such as "a title". */ need?: string;
  filled(values: PostValues): boolean;
  /** What would make it better, or empty. */ advice?(values: PostValues): string;
  /** In one line, for a closed part and for Check. */ shown(values: PostValues, copy: FormCopy | null): string;
}
export const PARTS: Record<PartKey, PartInfo>;
export const STEPS: { title: string; about: string; parts: PartKey[] }[];
export function missing(values: PostValues, copy: FormCopy | null): PartKey[];
export function wanted(values: PostValues, skipped: string[]): { part: PartKey; why: string }[];
// useForm.ts, given on with provide
export interface FormState {
  values: Ref<PostValues>; copy: ShallowRef<FormCopy | null>; account: number; game: { id: number; name: string; icon: string };
  step: Ref<number>; skipped: Ref<string[]>; /** What GameBanana said about a part. */ said: Ref<Record<string, string>>;
  uploads: ReturnType<typeof useUploads>; files: Map<string, File>; go(part: PartKey): void;
}
export function useForm(): FormState;
```

- [ ] `PARTS` and `STEPS` are `F` and `STEPS` of the mockup, with the same titles, texts and advice. What is required comes from the form of GameBanana once it is there, and until then from the nine of Task 1. Unit tests give each advice once and its opposite: a version in the title, capitals, a body under 100 characters, parts between brackets, a file without a description when there are several, and so on through all of `want` in `fields.js`.
- [ ] `AddView`: the trail, title, "Change game" and "Site rules" of `top1`, the eight steps with their marks, the parts that are required or recommended open and the others as one line, and the bar at the bottom. GameBanana's form loads behind it from the first moment, and typing does not wait. When it is refused, the page shows what GameBanana says, with its link. When it is strange or does not load, the page says why and links to GameBanana's own form, and what was typed stays.
- [ ] "Next" with something open stops once with "Before you go on". "Fill it in" goes to the first part, "Leave it out" goes on and remembers it. The steps at the top never stop anyone.
- [ ] The step is in the address as `#files` to `#check`, each with its own place in the history. Back and Forward change the step. `#Requirements`, the id of a part of GameBanana, opens its step and the part itself.
- [ ] With the first thing that was filled in, a draft begins and its id goes into the address without a new place in the history. Every change is kept, as in `UpdateBox`. The bar says "Kept on this computer", or that nothing is kept when the browser refuses. A draft of this kind and game that exists already is offered at the top with "Go on". One that is open in another tab says so, and offers to start another post. An address with a draft that is gone starts empty and says so.
- [ ] The simple parts work: title, subtitle, version with "1.0, this is the first version", body, DevNotes, Installation Instructions and Comment Instructions with `TextPad` and the start buttons, and all parts of the step Settings except 1-Click Support. Pictures inside a text work as they do in `PostEditor`. Studio, contest, WiP, project and jam come from the form's own lists, and are not there when GameBanana only offers "none".
- [ ] Browser tests: filling in the simple parts and coming back after a reload, Back and Forward through the steps, Next with something open, GameBanana's form arriving late or refused, two tabs, another account logging in, 360px wide, and all of it with the keyboard.
- [ ] Commit "Add the steps of the form for a new mod".

### Task 7: Files and Pictures

**Files:** Create `src/ui/form/fields/{FilesField,PicturesField,DropZone,LinesField}.vue`, `src/ui/form/useOrder.ts`; Modify `src/ui/form/form.css`; Test `tests/e2e/form-files.spec.ts`, `tests/unit/useOrder.test.ts`

**Produces:** `useOrder(list: Ref<{ id: string }[]>)` for dragging and buttons, also used for headings and people in Task 9: `{ start(id), over(id), end(), by(id, step) }`.

- [ ] Both as in the mockup: dropping, pasting pictures, choosing several. What is dropped anywhere on the page goes to its own part, pictures to Pictures and the rest to Files. What was added together is sorted by name, where `2.png` comes before `10.png`, and after that only the user changes the order. A folder is refused with "Put it in a zip first". Too many, or an ending GameBanana does not take, is refused by name, and the others go on.
- [ ] Pictures: large thumbnails with the number, "Shown in lists" on the first, the name of the user's own file, caption, earlier and later, see it large, remove, "Sort by name", how far the upload is, what was converted, and a failed one with its reason and "Try again". After a move by button the focus stays on that button.
- [ ] Files: "Main download" on the first, description, version and size. `versionIn` fills the version of the file, and that of the post while it is empty, which then says "Taken from the name of your file".
- [ ] Going on with a draft uploads again what was not sent. What could not be kept is named, with a button to choose it again, and its caption or description stays.
- [ ] Video links and Alternate File Sources are lists with "Another one". An address without `https://` gets it, and one that is no address says so.
- [ ] Browser tests: ten pictures whose uploads end in the reverse order are posted in the order on screen; moving and removing during an upload; the same name twice; `試作 "v2".zip`; an empty file; a WebP; a reload in between; leaving during an upload asks first.
- [ ] Commit "Add files and pictures to the form".

### Task 8: Installing and Text

**Files:** Create `src/ui/form/fields/{NeedsField,OneClickField,CategoryField,RatingsField,TagsField}.vue`, `src/form/suggest.ts`; Modify `src/api/games.ts`, `src/ui/form/form.css`; Test `tests/e2e/form-text.spec.ts`, `tests/unit/formSuggest.test.ts`, `tests/unit/games.test.ts`

**Produces:** in `suggest.ts` `findNeeds(text, signal): Promise<{ name: string; url: string; about: string }[]>` from GameBanana's search for tools and mods, `earlierNeeds(member): Promise<{ name: string; url: string }[]>` from the requirements of their five latest posts, `findMembers(text, signal): Promise<{ id: number; name: string }[]>` from `/responders/us`, and `tagsFor(category): Promise<[group: string, tags: string[]][]>` from `/responders/sar`.

- [ ] Requirements as in the mockup: first "Yes, it needs something" or "No, only the game", then the four kinds, each with the words of the table in the design. The line reads as a sentence, "is Required to be Installed". "Other words" changes On and Off into Enabled and Disabled or True and False, and keeps the same side. A new one starts at Required with the first word. A suggestion fills in the name and the link.
- [ ] Category to any depth, where every level can be chosen: `allCategories` and `categoryPath` go on until there is nothing below, instead of three levels. The path at the top, the categories inside as tiles with their picture, and a search through all of them that shows where each one is. Test with a category five levels deep, and with one that is chosen while it has others inside.
- [ ] Content Ratings with "None of these", which takes the others away and the other way round. Tags from the library of the chosen category and of one's own, up to 25 characters, each once. 1-Click Support starts as "Not chosen", and "Only these" is only there when the form has a list of managers.
- [ ] Browser tests for each of these, up to what is sent in the end, and for a search that fails: typing everything by hand still works.
- [ ] Commit "Add requirements, categories, ratings and tags to the form".

### Task 9: Credits and License

**Files:** Create `src/ui/form/fields/{CreditsField,PortField,AiField,HelpersField,LicenseField}.vue`, `src/form/credits.ts`; Modify `src/ui/form/form.css`; Test `tests/e2e/form-credits.spec.ts`, `tests/unit/credits.test.ts`

**Produces:** in `credits.ts` `setWho(values, who, me): void`, `readPeople(text): Person[]` for a pasted list of "name, what they made, link", `others(values): string[]` with the names whose work is in it, and `HEADS`.

- [ ] Credits as in the mockup: who made it, then the headings. "I made it" puts the user in Key Authors, "Someone else made it" takes them out. Headings have any name, suggestions with an explanation, and "Your own". Headings and people are moved with the mouse, buttons and the arrow keys, people also to another heading. A member is found by name and links to their profile. Changing the name after that makes it a plain name again. Removing a heading with names in it asks once more. "Is anything in it made by someone else?" adds Included Work.
- [ ] Posting needs at least one name, and a name for every heading with people in it. Empty rows are never in the way.
- [ ] AI use with "No AI was used" for everything at once. The port question with its link. Contributing Studios as a search through the 2976 names in GameBanana's own list, without putting them all on the page.
- [ ] License as in the mockup: choosing one fills in the text and the checklist. The name in it starts with that of the account. An answer that differs is marked, with "Put back what the license says". Choosing another license sets the answers anew. Without a choice it says what GameBanana fills in. The note about the work of others names them.
- [ ] Browser tests: the credits of a post with Key Authors and four entries under Included Work, as in `tools/25732` but with made-up names, come out the same in what is sent; GPL 3.0 with one other answer; a text of one's own; a pasted list.
- [ ] Commit "Add credits and the license to the form".

### Task 10: Check, and posting

**Files:** Create `src/ui/form/{CheckStep,PostPreview}.vue`; Modify `src/ui/form/{AddView,FormFoot,useForm}.*`, `src/ui/form/form.css`; Test `tests/e2e/form-post.spec.ts`

- [ ] Check: what is missing, then what would make it better, also what was left out before, each with "Fill in". Below it the post as others will see it. Everything in it is a button that opens that part in a `ModalBox`, without leaving Check. Parts we do not know stand in Settings, and those that can only be named link to GameBanana's own form.
- [ ] "Everyone can see it" or "Only I can see it for now", and "Post". With something required missing, Post goes to the first one and names them all.
- [ ] While it sends, the button is busy and the form cannot be changed, and the page says whether it waits for uploads or for GameBanana. Leaving asks first. The draft is marked as sent before the request goes out.
- [ ] After that:

| `Sent` | What happens |
| --- | --- |
| `posted` | The draft is removed, `after.posted`, and the new post opens with "Posted" |
| `refused` | Each message stands at its part, the others at the top, and the first one opens |
| `unclear` | `findPost`. When it is there and sure, as `posted`. When it is not sure, the page shows it and asks whether this is the one. When there is none, "GameBanana gave no answer, so it may be posted" with a link to the submissions of the member and "Try again", which is a click of the user |
| `login`, `account` | It says who was logged in and who is now, with a way to log in in another tab. Nothing was sent |
| `strange`, `failed` | It says why, and links to GameBanana's own form |

- [ ] A draft that was sent without an answer, and is opened again, first looks with `findPost` and then says the same as `unclear`. Before a draft is sent again, whatever the answer was, `findPost` looks first. When there is a post with this title since the first time, the page shows it and asks whether to post another one.
- [ ] Browser tests: a mod from Start to the new post with every part filled in, comparing all entries that reached the server; one with only what is required; every row of the table; a double click on Post; closing the tab while it sends and coming back; a part we do not know, optional and required. The first one also in Firefox.
- [ ] Commit "Post a new mod from our own form".

### Task 11: The whole page

**Files:** Modify `scripts/check-live.mjs`, `docs/roadmap.md`, `docs/gamebanana-navigation.md`, `docs/testing.md`, `README.md`

- [ ] `node scripts/check-live.mjs forms --account` reads the real forms, and fails when a part of the mod form is unknown to us, a known one is gone, or a field of one has another shape. It compares all other kinds with `docs/gamebanana-forms.md` by the ids of their parts. It only reads.
- [ ] Someone who did not build it compares every step with the mockup, wide and at 360px, and fills in a whole mod on the made-up site as a member who never posted before. What they find is fixed.
- [ ] On the real site, only reading: Start, all steps with a real game, the categories below Sunbringer, search for members and tags. The time until GameBanana's form is ready is measured, and other pages are not slower than before.
- [ ] `npm run test:all`. The documents say what is there now, and part 3 is next in the roadmap.
- [ ] Commit "Check the forms on the real site, and describe the form for a new mod".

After this the user posts one private test mod, which is live check 2 of the design.
