# BetterGBUI, stage 3c: posting and editing, updates and todos

## Why

Posting on GameBanana is a pain. The form of a mod has 39 parts over six tabs, and many do not say what they are for. Authors has premade groups with empty fields, Requirements has two hidden choices nobody understands, and pictures end up in a random order with thumbnails too small to sort them. What matters to the people who download it, such as the version, counts as optional, so it gets skipped. Of 83 recent mods, 38 had a version, 10 had requirements, and about 76 had the license GameBanana fills in by itself. A new version takes two forms: one for the files and one for the update.

The user wants posting to be easy and wants the page to push people into making proper posts. They got stuck on these forms themselves.

The look and behaviour are in a clickable mockup, `.mockups/v8`, which exists only on the user's machine. The user approved it on 2027-01-01. `?p=` opens a page of it: `start`, `new`, `edit`, `version`, `updates` or `todos`, with `&step=1` to `8` and `&full`. Where this document is silent, the mockup decides.

## Goals

- Someone who never posted before knows what each setting does, and what happens without it.
- Everything GameBanana's forms can do can still be done.
- What helps the reader is asked for, with the reason. Leaving it out is a deliberate click, never an oversight.
- Pictures and files keep the order the user gave them.
- A new version is one form.
- All kinds of posts use the same form, so a kind is a short list and not a page of its own.

## Non-goals

- The forms of Requests, Blogs, Articles, News, Polls, Clubs and Studios. This account cannot open them, so nobody could see what we build. They stay GameBanana's own.
- The forms for a new category, which stay GameBanana's own too. The start page links to them.
- Keeping the file names of the user. GameBanana renames what is uploaded.
- Permits, history and the other admin pages.

## What would make this a failure

- Saving an edit loses something the user did not touch, such as credits, tags or files.
- Something is posted twice, or posted without a click on the button that says so.
- Text someone typed is gone after a failure, a closed tab or an expired login.
- A page says it was posted while it was not, or the other way round.
- A change in GameBanana's form makes ours send something wrong in silence.

## Approaches considered

GameBanana has no data feed for posts. Its form is a normal page of 2.7 MB that sends its fields to its own address. The fields have names of 32 letters and digits. Each part of the form is a `fieldset` with a readable, fixed `id`, such as `Requirements`.

1. **A hidden copy of GameBanana's form, which we read and send.** We fetch the form and let GameBanana's own scripts fill it in, in a hidden frame. Our page reads the values from it, and on sending replaces only what the user changed. Everything else goes back exactly as GameBanana had it. It costs a second of loading.
2. **Reading the fetched page without running its scripts.** Lighter. But on the edit form the files, pictures, credits, tags, sources and requirements are not in the fields. They are inside scripts, so each needs its own way to be read, and one that we miss is wiped on saving.
3. **Moving GameBanana's own fields into our steps.** Nothing can be forgotten, but it keeps the random order of pictures, the two hidden choices and the unexplained inputs, which are what this stage is about.

The user left the how to us. We take option 1. It was tried on 2027-01-01 with a saved edit form of a real tool in Chromium: all files, pictures, credits, tags, sources and requirements came back, without errors.

For the many kinds of posts there were two ways: a page per kind, or one form that gets a list of parts per kind. The 23 forms this account can open together have 81 parts, and a mod has 39 of them. Most other kinds are a selection of those with one to seven small parts of their own. So there is one form, with a list of parts per kind.

## The pages

| Address | Page |
| --- | --- |
| `/add`, `/add?gameid={id}` | Start, with the game chosen |
| `/{section}/add?gameid={id}` | The form for a new post |
| `/{section}/edit/{id}` | The same form for a post that is there |
| `/{section}/edit/{id}?bgbui=version` | New version |
| `/{section}/updates/{id}`, `/{section}/todos/{id}` | The tabs of the post that are built already, now with the controls of the owner |

A section or a part that we do not have opens GameBanana's own form. So does `?bgbui=original`. An address of the form with a part behind `#`, such as `#AnalyticsToggle`, opens the step of that part and shows it. "Analytics" in the Admin menu uses that, which the roadmap asked for.

Edit and New version are for who may edit, as the buttons on a post already decide. A guest goes to the login page and comes back. What GameBanana says instead of a form, such as "Requests cost 50 points", is shown as it is, with a link to its page.

### Start

Unfinished posts first, each with "Go on" and a way to remove it. Then the game, by search or from the games the user follows or posted in. Then what to add, with a line on what it is for, in the groups of the mockup. Kinds that do not belong to a game work without one. Kinds that are locked for this account are not known beforehand, so they can be chosen and then say why not.

### The form

Eight steps: Files, Installing, Pictures, Text, Credits, License, Settings, Check. Every step can be opened at any time. Required and recommended parts are open, all others are one line with what they are set to now. Parts of GameBanana keep their names, except where the mockup has another.

**Required and recommended.** Required is what GameBanana requires, read from its form. Recommended is ours: version, requirements, installation instructions, subtitle, content ratings, license, what is in each file when there are several, a text of at least 100 characters, and what each credited person made. "Next" with something open stops once and lists it with the reason. Then "Fill it in" goes there, and "Leave it out" goes on. Check lists everything that was left out again. Nothing recommended ever blocks posting.

**Advice** shows at a part once there is something to say it about, as in the mockup. It never changes what the user typed.

**Copy from an earlier post** lets the user choose one of their own posts of the same kind. It takes over credits, license with its checklist, requirements, installation instructions, AI use and settings, but no title, texts, pictures or files. What was filled in already stays. It reads the edit form of that post, so it comes with part 3. Until then the button is not there.

**Files.** Order by dragging and buttons, the first is the main download. The version is read from the name of the user's own file, because GameBanana takes the dots out of names. It fills the version of that file and, when still empty, of the post.

**Installing.** Requirements first ask whether anything is needed. Each requirement is a mod or program, a file, a setting or something else, and only gets the words of GameBanana's second list that fit it:

| Kind | Second choice |
| --- | --- |
| Mod or program | Installed, Uninstalled |
| File | Present, Absent |
| Setting | On, Off; or Enabled, Disabled; or True, False |
| Something else | None |

The first choice is Required or Recommended, and starts at Required. On an existing post the kind follows from the second choice, and without one it is "Something else". One without a first choice keeps having none until the user picks one. Names are suggested from GameBanana's search and from the requirements of the user's latest posts, and fill in the link.

"No, only the game" and "None of these" at the content ratings are not sent, because GameBanana has no field for them. When editing, an empty answer to either is therefore not asked about again.

**Pictures.** Each picture gets its place at once, sorted by name within what was added together. What finishes uploading first does not matter. Too large, too heavy or a format GameBanana does not take, such as WebP, is converted in the browser and says so. A GIF is never converted, because it would stop moving. When it is too large, the page says what the limit is.

**Text.** Categories go to any depth, and every level can be chosen. Long texts use the editor of stage 2b. It cannot hold everything GameBanana allows, such as own styles and some embeds. So an existing text is compared with what the editor would make of it. When something would be lost, the part opens as plain HTML source, which is sent exactly as typed, and says why. "Use the editor" names what goes away first. A text that was not changed is always sent as it was. This counts for every long text. The buttons above Body and Installation Instructions put in a start. Parts between brackets that are still there are advised about.

**Credits.** As in the mockup: headings with any name, each with its own list. "I made it", "I made it with others" and "Someone else made it" set GameBanana's "Did you create this Mod?" and put the user in or out. Kinds without that question only get the headings. An existing post shows its own groups as they are.

**License.** A list of known licenses, "Ask me first", or a text of one's own. Choosing one fills in the text and the checklist, and turns the checklist on. An answer that differs from the license is marked, with a way back. The table of answers and where the texts come from are in `.mockups/v8/build-licenses.py`. Programs and CC0 get the complete text, the other Creative Commons licenses the notice with the link, as GameBanana does itself. Without a choice nothing is sent, and GameBanana fills in its own. An existing text that is exactly one of ours shows as that license. Any other shows as "my own text", and GameBanana's default shows as no choice.

**Settings** start with GameBanana's own defaults, read from its form. 1-Click Support has none for a new post, so it starts as "Not chosen" and is then not sent, as on GameBanana. The mockup starts at "All", which would decide something the user did not. What is locked says what it costs and links to it.

**Check** shows what is missing and a preview. Everything in it can be clicked. Here the user chooses who can see it, which is GameBanana's "Access", and posts. The edit form of a public tool has no Access. Whether that of a private post has it is looked up with the private test mod. If it has not, "Only I can see it for now" gets the way GameBanana has to make it public, and is left out when there is none.

### Editing

The same steps. The bar at the bottom names what changed, with "Undo all" and "Save changes". Extra parts: archiving a file, Obsolescence with its notice, and Edit Reason. Nothing is asked before saving, except when a file is removed for good.

Only the edit form of a tool was seen, because an edit form only opens for one's own posts. All kinds follow the same rules: what we know gets our controls, and the rules for unknown parts below cover the rest.

### New version

One page: new files, what happens to the old ones, version, what changed, whether it is significant, and optionally a title and blurb. As soon as there is a new file the old ones are set to Archive, which the user can change for each. Todos that were completed after the last update are offered as lines. The kinds of changes are GameBanana's twelve.

Sending it has two parts: saving the form of the post with the new files and version, then posting the update with those files. When the first fails, nothing happened. When the second fails, the page says that the files and the version are live but the update is not, keeps everything that was typed and only tries the second part again. Without a new file and a new version only the second part is sent.

What the page has follows from the form of the kind. Only mods and apps have a version on the post itself. For tools, sounds, sprays, models and WiPs the version goes on the new files and on the update, and the page says so. A kind without files has no New version but "Add update", see below.

### Updates and todos

On their tabs, for who has the right (`Update_Add`, `Todo_Add`, and the `_aAccess` of each). "Add update" opens a dialog with the version, what changed, significance, title, blurb and, when the post has files, which of them belong to it. It works for every kind with an Updates tab, also those whose form stays GameBanana's own. Once New version is there, it takes the place of "Add update" for kinds with files. Updates are changed in the same dialog. Deleting one opens GameBanana's own page for that, with `Update_Trash`, because there is no request for it. The mockup deletes in place, which is not possible. A todo is added with Enter, ticked when done, and changed in its place. Deadline, color and sticky only show with the unlock Todos+ (`todosplus`).

## All kinds of posts

The parts of the mod form stand in the step they have in the mockup. Own parts:

| Kind | Its own parts, and their step |
| --- | --- |
| Tool | Homepage, Download Page (Files), Program Icon (Settings), Mod Manager Logging when editing (Settings) |
| Sound | Preview in mp3 or ogg (Files) |
| Script | Code, Language (in place of Files) |
| Spray | Picture of the spray itself (Pictures) |
| Model | UV mapped, textured, animated (Files) |
| WiP | Development State, Completion (Text) |
| Concept | None |
| Project | Finished Project URL, Development State, Completion (Text) |
| Tutorial | Difficulty, standard or step by step (Text) |
| Contest | Brief, Prizes, Rules, Type, End, Timezone (Text), Image (Pictures) |
| Jam | Deadline, Rewards (Text), two medals (Pictures). Its Requirements are rules for entries, one text per line |
| Event | Start, End, Timezone, Repeat, Location (Text), Image (Pictures) |
| Ware | Type, messages before and after delivery (Text) |
| App | Type (Text) |
| Review | Pros, Cons, Scores (Text) |
| Wiki | Class, CSS, keyword links (Settings) |
| Bug | Address, Priority, Resolution (Text) |
| Game | Abbreviation, Platform (Text), Icon (Pictures) |
| Question, Thread, Idea, Status update | None |

- A step without parts is not there. Questions, threads, ideas, apps, reviews, bugs, games and status updates are short, so they are one page without steps, with the same parts below each other and the button to post at the end. They have no Check.
- Advice and recommendations come with the part, so a kind has those of the parts it has. "Subtitle" is not recommended for a kind that is one page.
- Scores, prizes, rules, pros and cons are lists with a button to add one, and are sent in the format GameBanana describes at the field.
- A part that is in the form without a field, because this account may not use it, is left out. Those with an unlock say what they need. Priority and Resolution of a bug, Class and CSS of a wiki and Rewards of a jam had no field here.
- Jam is not on GameBanana's page for adding, nor in the mockup, but it has a form. It stands after Contest on our start page.
- What GameBanana says at a part is the source for our description of it.
- Which parts each kind has is in `.mockups/originals/forms.json`. Its descriptions are cut off and the fields made by scripts and the values of choices are missing. So part 2 starts with reading all forms again through the hidden copy, logged in and only reading. That gives `docs/gamebanana-forms.md`, in our own words, and the made-up forms for the tests.

**Parts we do not know.** GameBanana can add a part at any time, or this account does not see it. An optional one that is nothing more than a choice, a list to choose from or a line of text is shown in Settings with GameBanana's own name and description. That also covers Analytics, Portfolio and Download Log for members who unlocked them, which nobody here has seen. Any other optional one is sent back as it was, and Settings names it with a link to GameBanana's own form. When a required one is unknown, or one that we need is missing, the whole form is GameBanana's own.

## Talking to GameBanana's form

**Reading.**

1. Fetch the page of the form. Our own steps show at once, and do not wait for it where they can: a new post can be filled in while it loads. Editing waits, with a skeleton.
2. Put it in a hidden frame with `srcdoc`, because GameBanana forbids frames of its own addresses (`X-Frame-Options: DENY`). Keep the inline scripts, GameBanana's own files from `webfiles.gamebanana.com/js/` and jQuery from `ajax.googleapis.com`, which its form needs. Leave out all other scripts, `StrangeBerry`, pictures, styles and frames, and add a `base` address. Do not wait for `load`, but for the last inline script.
3. Read each part by the `id` of its `fieldset`. The limits for pictures and files, the allowed formats, `d` and `sdpid` for uploads, and what is required also come from it, because they differ per game and kind.
4. The category is filled in later by a request of the form itself. Use the one of the post's `ProfilePage`.

**Checking an edit.** Before anything can be edited, the numbers of files, archived files, pictures, credits, tags, requirements and alternate sources from the form are compared with those of `ProfilePage`. When they differ, the form was not read well, and GameBanana's own form opens with a line that says why.

**Sending.**

1. Take all fields of the hidden form as a browser would send them, including the files, pictures and other lists that its own script puts together on submit. Replace the parts that were changed. An empty row of a list is left out.
2. Send it with `POST` to the address of the form, as `application/x-www-form-urlencoded`. The token in it is used once. After a failure the form is fetched again and the changes are put on the new one.
3. It worked when the answer is another page than the form, and for a new post that page has its number. Otherwise its messages are shown at their parts where possible, and everything stays.
4. Without a clear answer, such as a timeout, it may have worked. Nothing is sent again by itself. For a new post we look for one with the same title among the user's latest submissions. When it is there, we go to it. When not, the page says that it is unknown, and "Try again" is a click of the user.

The button works once until there is an answer. Leaving the page while sending or uploading asks first.

**Uploads** go one after the other for pictures and files, in the background, and do not stop someone from filling in the rest. Posting waits for them.

| What | Request |
| --- | --- |
| Pictures | `POST /responders/jfu` with `d` and the file. The answer has `files[]` with `_sFile`, `_sTicketId`, `_sCaption`, or `error` |
| Files | `POST /responders/jfuare` with `sdpid`, in pieces of 1048576 bytes with `Content-Range`. The answer to the last has `_idFileRow`, `_sUploadReceiptId`, `_nFilesize`, `_tsDateAdded` |
| Other pictures and sounds of a kind | As pictures, with the `d` of their own part |
| Categories | `Mod/Categories?_idGameRow=` and `?_idCategoryRow=`, with the model of the kind |
| Members | `GET /responders/us?name=` |
| Tags | `GET /responders/sar?method=Webpage\Generic\Edit\EditForm\Tags&section=Mod&catid=` |

How the fields of each part are named is in the notes of the research, which go into `docs/gamebanana-forms.md`:

- Authors: `[i][group_name]`, and for each person `[i][author_names][]`, `[author_roles][]`, `[author_userids][]`, `[author_offsite_urls][]`. Members have a user id and no address.
- Requirements: `[_aDescriptions][]`, `[_aUrls][]`, `[_aActions][]` (1 Required, 2 Recommended), `[_aActionRecommendations][]` (1 Installed, 2 Uninstalled, 3 Present, 4 Absent, 5 Enabled, 6 Disabled, 7 On, 8 Off, 9 True, 10 False). Without a choice GameBanana sends the text `< select >`, and so do we.
- Alternate File Sources: `[_aUrls][]`, `[_aDescriptions][]`. Tags: `[]` with "Title: Value" or only a value.
- License checklist: `[_bIsEnabled]`, `[_aOptions][0]` to `[7]` with `yes`, `no`, `ask`, `only_if_same`. The first is always `yes`.
- AI Usage: `[art]`, `[code]`, `[audio]`, `[concept]`, `[profile]` with `na`, `no`, `mi`, `mo`, `ma`.
- 1-Click Support: `[mode]` with `enable_all`, `disable_all` or `enable_specific`. The last one and the list of managers are only there when the game has managers, so "Only these" is too.
- Category: the field itself has the number of the game, the one that ends in `_chld` has the category.
- Pictures: one JSON list of `{name, value}` with `_sCaption` and `_sTicketId` for each. Files: a JSON list with such a list for each file, with `_sDescription`, `_sVersion`, `_bIsArchived` only when archived, `_idFileRow` and `_sUploadReceiptId`.

**Updates and todos** use the data feed.

| Action | Request |
| --- | --- |
| Post or change an update | `POST {Model}/{id}/Update`, `PATCH Update/{row}` with `_sName`, `_sVersion`, `_aChangeLog` as `[{text, cat}]`, `_sText`, `_aFileRowIds`, `_bIsSignificant` |
| Delete an update | None. GameBanana only has its own page for it, `/updates/admin/trash/{row}` |
| Files to choose from | `GET {Model}/{id}/Files` |
| Add or change a todo | `POST {Model}/{id}/Todo/Add`, `PATCH Todo/{row}` with `_sText`, `_nPriority` 1 to 3, `_nCompletion`, and with Todos+ `_dsDeadline`, `_sColor`, `_bIsSticky` |
| Tick a todo, delete it | `PATCH Todo/{row}/Toggle`, `DELETE Todo/{row}` |

Every change follows `docs/loading.md`. Posting and saving make the post, the lists of its section and game, and the user's own lists old. Updates and todos make the post and its tab old.

## What is kept

- What someone fills in is kept in the browser, in IndexedDB, until it is posted or removed: one for each new post, and for an edit only the parts that were changed. It belongs to the number of the account, and is never shown to another one.
- Pictures and files up to 100 MB together are kept with it. Larger files have to be chosen again, and the page says which.
- Uploads are not trusted to still exist later. Going on with a post uploads again what was not sent.
- An edit that is opened again is put on the form as it is then. When a part was changed on GameBanana in the meantime, the page names it and asks which one to keep.
- When the browser does not allow storage or it is full, the page says that nothing is kept.

## Order of the work

Each part is finished, tested and looked at before the next one starts, and works by itself.

1. **Updates and todos**, with "Add update". They do not need the form. The dialog is used again in New version.
2. **The form, for a new mod.** Start, all eight steps, uploads, drafts, sending.
3. **Editing and New version**, for mods and tools, with new tools and "Copy from an earlier post". It starts with taking the fields and the draft out of `UpdateBox.vue`, so New version can use them, and with one `editsOf` for updates, todos and the form.
4. **All other kinds**, in three groups: to download (Sound, Script, Spray, Model), while you make it (WiP, Concept, Project, Tutorial, Contest, Jam), and the rest. Until a kind is done it has GameBanana's own form.

The work is done by subagents, each with a task of its own, and a fresh one reviews each task. In part 2 reading and sending the form, and the steps on screen, can be made at the same time once the values of each part are agreed on. In part 4 the three groups can.

## Testing

- Unit tests: reading each part from a form and writing it back. The most important one: a full edit form that is read and sent without changes gives exactly the fields GameBanana's own page would send. One more for each part that only that part differs.
- Unit tests for the version in a name, the kind of a requirement, each license with its answers, pictures that need converting, and drafts of two accounts.
- Browser tests on a made-up GameBanana with forms made from the real ones, without tokens and personal data: posting a mod from start to end, leaving things out, a refused form, no clear answer, an expired login, double clicks, pictures that finish in another order, closing the tab and going on, editing, a new version of which the second part fails, an unknown optional and an unknown required part, and each kind once.
- Firefox early in part 2: the hidden frame was only tried in Chromium.
- `scripts/check-live.mjs` gets a part that reads the real forms and compares their parts with our list, so a change at GameBanana is noticed.
- Someone who did not build it compares the pages with the mockup, wide and on a phone, and as the owner of a post.

**On the live site.** No test ever writes to the real GameBanana. What it answers to a form is the one thing nobody has seen. Three checks are needed, and the user is asked before each one. Other kinds are not tried for real, because their form works the same and the user does not want to fill GameBanana with tests:

1. Before the sending is built: send a new, empty form. GameBanana should refuse it, and its answer shows how mistakes look.
2. After part 2: one private test mod by the user. Its edit form is then looked at, for Access and for what differs from that of a tool.
3. In part 3: an edit and a new version of that private mod, which is trashed afterwards.

## Risks

- The hidden frame runs GameBanana's own scripts, as its page would. When they fail or take longer than 20 seconds, GameBanana's own form opens.
- The names of the fields were the same in two loads, but could change. They are read each time and never stored.
- After a change at GameBanana the form could be read wrong without an error. The comparison before editing, and the live check, are there for that.
- The first real post of another kind than a mod or tool is the first time that kind is tried. Its answer is read as strictly as any other, and what was typed stays.
- Checklist answers for licenses are our reading of them. They are shown before posting and can be changed.
- The license texts and the form are large. They should not slow down other pages.

## Left to the builder

How the code is divided, how steps and parts are described in code, exact spacing, and the wording of short notices.
