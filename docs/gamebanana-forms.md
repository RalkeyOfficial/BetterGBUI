# GameBanana's forms for a post

GameBanana has no data feed for making or changing a post. Its form is a normal page that sends its fields to its own address. Ours reads and sends a hidden copy of that form, see `src/form`. Read on 2027-01-02 with a normal member account, as `/{section}/add?gameid={id}`, for the 23 kinds that account can open. Staff and members with other unlocks may have more.

## How a form is built

- The page of a mod is 2.7 MB. Most of that is the list of all games and that of all studios.
- The form is `form.MainForm`. It has no address of its own and sends to the one of the page, with `POST` as `application/x-www-form-urlencoded`.
- Each part is a `fieldset` with a readable `id`, such as `Requirements`. The names of its fields are 32 letters and digits that say nothing. Read them from the form each time and never store them.
- The class says what a part is: `RequiredInput`, `OptionalInput`, or `RestrictedInput` for one that needs an unlock or a role. That one says what it needs and has no field. "Recommended" stands in a label only.
- `legend .Title` has the name of a part, and `.InputHelp` what GameBanana says about it, with the limits for uploads in `.InputRequirements`.
- A choice is a list to click, `.AdvancedElement_Switch li[data-value]`, which fills a hidden field.
- Outside the parts stand two hidden fields: one of which the name starts with `_%` at the start, and `FormName` at the end. They are the token, which works once.
- Scripts inside the page add the author groups, the first empty row of requirements, media and other sources, the files and pictures of an existing post, and its tags. They need GameBanana's own files in `/js/` and jQuery, but not `Bab.js`, which looks for ad blockers. The rest of its scripts are for the page around it, statistics and advertisements.
- A guest gets a page with `g_bIsGuest = true` in a script. What someone may not post says why in place of the form, such as not having enough points, and links to the unlock when there is one.
- The form for a new category is at `/modcats/add`, `/tutcats/add` and so on. GameBanana links to it for blogs, concepts, contests, events, jams, mods, projects, questions, scripts, sounds, sprays, tools, tutorials, wares and WiPs. For the other sections the address was never seen, so our Start page links to GameBanana's own `/add` there.

## Uploads

Pictures and files are uploaded before the form is sent. Each gets a receipt, which goes into the form.

| | Pictures | Files |
| --- | --- | --- |
| Address | `POST /responders/jfu` | `POST /responders/jfuare` |
| Token, which stands in a script | `d` | `sdpid` |
| In pieces | No | Of 1048576 bytes, with `Content-Range` |
| Answer | `files[]` with `_sFile`, `_sTicketId` and `_sCaption`, or `error` | To the last piece `_idFileRow`, `_sUploadReceiptId`, `_nFilesize` and `_tsDateAdded`, or `error` |
| What goes into the form | One list with `_sCaption` and `_sTicketId` of each | One list for each file, with `_sDescription`, `_sVersion`, `_bIsArchived` only when it is archived, `_idFileRow` and `_sUploadReceiptId` |

- Both are JSON in one hidden field, as `{"name": …, "value": …}` for each value. The button that sends the form writes them, so they are empty until it is clicked. Without uploads they are `[]`.
- Other pictures and sounds of a kind go the same way as pictures, each with the `d` of its own part.
- Sizes count in thousands: 6.1 MB is 6100000 bytes.

| Kind | Pictures: how many, size in px | Files: how large, which |
| --- | --- | --- |
| Mod | 2 to 50, 400 x 100 to 2560 x 2048 | 1.6 GB, zip rar 7z bnp json |
| Tool | 2 to 50, 250 x 100 to 2560 x 2048 | 1.6 GB, zip 7z bnp rar exe |
| Sound | None | 524.3 MB, zip rar 7z bnp json |
| Spray | 2 to 50, 400 x 100 to 2560 x 2048 | 26.2 MB, zip 7z bnp rar vtf |
| Model | 2 to 50, 400 x 100 to 2560 x 2048 | 314.6 MB, zip rar 7z bnp json |
| WiP | 2 to 64, 32 x 32 to 8000 x 8000 | 209.7 MB, zip rar 7z bnp json |
| Concept | 2 to 12, 250 x 100 to 4000 x 4000 | None |
| Project, Jam | 0 to 50, 300 x 200 to 2560 x 2048 | None |
| Tutorial | 1 to 50, 250 x 100 to 3200 x 3200 | None |
| App, Review | 2 to 50, 400 x 100 to 2560 x 2048 | None |
| Question | 0 to 12, 250 x 100 to 4000 x 4000 | None |
| Idea, Ware | At most 50 and 12, without any other limit on the page | None |

Pictures are jpg, jpeg, gif or png of at most 6.1 MB each. There can be 20 files. The limits can differ per game, so read them from the form.

## Parts with several fields

What is between brackets comes after the name of the part.

- `SubmissionAuthors`: for each group, counted from 1, `[1][group_name]`, and for each person in it `[1][author_userids][]`, `[1][author_names][]`, `[1][author_offsite_urls][]` and `[1][author_roles][]`. A member has a user id and no address. A new form starts with Key Authors, Original Authors, Contributors and Special Thanks, each with one empty person.
- `Requirements`: `[_aDescriptions][]`, `[_aUrls][]`, `[_aActions][]` (1 Required, 2 Recommended) and `[_aActionRecommendations][]` (1 Installed, 2 Uninstalled, 3 Present, 4 Absent, 5 Enabled, 6 Disabled, 7 On, 8 Off, 9 True, 10 False). Without a choice these two send the text `< select >`.
- `LicenseChecklist`: `[_bIsEnabled]` with `true` when it is ticked, and `[_aOptions][0]` to `[7]` with `yes`, `no`, `ask`, and for 2 to 5 also `only_if_same`. They are: download and install it, share it on other sites, share a changed version on GameBanana, the same elsewhere, use parts of it in something on GameBanana, the same elsewhere, use it commercially, and use it in adult content. The first is always `yes` and is not sent. The one for commercial use starts as `no`, the others as `ask`.
- `OCMMSupport`: `[mode]` is a choice of `enable_all`, `disable_all` and, when the game has managers, `enable_specific`. Inside that third choice stands a list of boxes to tick, `[managers][]`, one for each manager. The value is `mm` with the number of the tool, such as `mm21814` for `/tools/21814`. Seen in the form to edit a tool.

## The parts

How many each kind has: Mod 39, Tool 36, Sound 35, Script 23, Spray 34, Model 39, WiP 33, Concept 25, Project 19, Tutorial 26, Contest 14, Jam 17, Event 14, Ware 13, App 14, Review 11, Wiki 13, Bug 5, Game 4, Question 10, Thread 10, Idea 12, Status update 1. Articles, blogs, news, polls and requests did not open for this account.

| Part | Kinds | Required | What it sends |
| --- | --- | --- | --- |
| `Name` | All | Yes | One line. At most 50 letters, or 30 for an App, 60 for a Game, 70 for a Status update, 80 for a Contest, Jam, Event, Ware, Bug and Idea, and 100 for a Wiki |
| `Category` | All but App, Review, Bug, Game, Idea, Status update | Yes | The field itself has the number of the game, and the one that ends in `_chld` the number of the category. For a Model and a Wiki it is one list to choose from |
| `Article` | All but Game, Status update | Yes | HTML of 5 to 50000 letters |
| `Description` | All but Contest, Event, Bug, Game, Status update | No | One line of at most 200 letters |
| `CommentInstructions` | Mod, Tool, Sound, Script, Spray, Model, WiP, Concept, Tutorial, Jam, Idea | No | HTML |
| `ContentRatings` | All but App, Bug, Game, Status update | No | `[]` for each that is ticked: `cp` crude or profane, `st` sexual themes, `sc` sexual content, `bg` blood and gore, `au` alcohol, `tu` tobacco, `du` drugs, `ps` flashing lights, `sa` skimpy attire, `lp` lewd angles, `pn` partial nudity, `nu` full nudity, `iv` intense violence, `ft` fetishistic, `rp` rating pending |
| `Ported` | Mod, Sound, Model | Yes | `true` or `false`, starts empty |
| `WhoIsTheCreator` | Mod, Tool, Sound, Script, Spray, Model, Concept, Tutorial | Yes | `true` or `false`, starts empty. Yes also counts for who helped to make it |
| `SubmissionAuthors` | Mod, Tool, Sound, Script, Spray, Model, WiP, Concept, Tutorial, App | Yes, but not for WiP | See below |
| `Studio` | Mod, Tool, Sound, Script, Spray, Model, WiP, Concept, Project, Tutorial | No | The number of a studio of the member, `0` for none |
| `ContributingStudios` | Mod, Tool, Sound, Script, Spray, Model, WiP, Concept, Project, Tutorial | No | `[]` with the number of each studio. The list has all studios, about 3000 |
| `License` | Mod, Tool, Sound, Script, Spray, Model, WiP, Concept | No | HTML. When it stays empty, GameBanana fills in CC BY-NC-ND 4.0 |
| `LicenseChecklist` | Mod, Tool, Sound, Script, Spray, Model, WiP, Concept | No | See below |
| `Screenshots` | All but Sound, Script, Contest, Event, Wiki, Bug, Game, Thread, Status update | Yes, but not for Project, Jam, Question, Idea | A JSON list, see below |
| `Files` | Mod, Tool, Sound, Spray, Model, WiP | Yes, but not for WiP | A JSON list, see below |
| `EmbeddedMedia` | Mod, Tool, Model, WiP, Concept, Project, Tutorial, Jam, Idea | No | `[]` with the address of each video, GIF or 3D model. YouTube, Vimeo, GIPHY, gfycat, tenor, p3d, Sketchfab and ArtStation work |
| `PortfolioImage` | Mod, Model, WiP, Tutorial | No | Needs the unlock Portfolio |
| `AlternateFileSources` | Mod, Tool, Sound, Spray, Model, WiP | No | `[_aUrls][]` and `[_aDescriptions][]` for each row |
| `Tags` | All but Bug, Game, Status update | No | `[]` for each, as `Title: Value` or only a value. Both have at most 25 letters. The form has no field for it until there is a tag, so the name stands only in its script |
| `InstallationInstructions` | Mod, Tool, Sound, Spray | No | HTML |
| `Requirements` | Mod, Tool, Sound, Script, Model, Jam | Only for Jam | See below. For a Jam these are rules for entries |
| `AiUsage` | Mod, Tool, Sound, Script, Spray, Model, WiP, Tutorial | Yes | `[art]`, `[code]`, `[audio]`, `[concept]` and `[profile]`, each with `na` not part of it, `no` none, `mi` minor, `mo` moderate or `ma` major. Nothing is chosen at the start |
| `Contest` | Mod, Tool, Sound, Script, Spray, Model, WiP, Concept, Project, Tutorial, Idea | No | The number of a contest the member entered, `0` for none |
| `Version` | Mod, App | Yes, but not for Mod | One line. At most 15 letters for a Mod, 25 for an App |
| `Jam` | Mod, Tool, Sound, Script, Spray, Model, Concept, Tutorial, App | No | The number of a jam, `0` for none |
| `DevNotes` | Mod, Sound, Spray, Model, Concept | No | HTML |
| `Wip` | Mod, Sound, Spray, Model, Concept | No | The number of a WiP of the member, `0` for none |
| `Project` | Mod, Tool, Sound, Script, Spray, Model, WiP, Concept | No | The number of a project of the member, `0` for none |
| `Status` | All but Contest, Review, Bug, Game, Status update | No | `0` public, which it starts as, or `2` private |
| `DonateToggle` | Mod, Tool, Sound, Spray, Model, WiP, Concept, Project, Tutorial, App | No | `true` or `false`, which it starts as |
| `DonateRipeToggle` | Mod, Tool, Sound, Spray, Model, WiP, Concept, Project, Tutorial, App | No | `true`, which it starts as, or `false` |
| `TableOfContentsToggle` | All but Bug, Game, Question, Status update | No | `true` or `false`, which it starts as |
| `AnalyticsToggle` | All but Bug, Game, Status update | No | Needs the unlock Analytics |
| `IssuesToggle` | Mod, Tool, Sound, Spray, Model, WiP | No | `true`, which it starts as, or `false` |
| `CommentsMode` | Mod, Tool, Sound, Spray, WiP, Tutorial, Wiki, Question, Thread | No | `open`, which it starts as, `buddies`, `creator`, which it calls Authors, `locked` or `hidden` |
| `PortfolioToggle` | Mod, Model, WiP, Tutorial | No | Needs the unlock Portfolio |
| `DownloadLogMode` | Mod, Tool, Sound, Spray, Model, WiP | No | Needs the unlock Download Logs |
| `PaidContent` | Mod, Tool, Sound, Spray, Model, WiP | No | `free`, which it starts as, `freemium` or `paid` |
| `OCMMSupport` | Mod, Tool, Sound, Spray, Model, WiP | No | `[mode]` with `enable_all`, `disable_all` or `enable_specific`. Nothing is chosen at the start. The last one and the list of managers are only there when the game has managers, see above |
| `Homepage` | Tool | No | One line of at most 100 letters |
| `DownloadPage` | Tool | No | One line of at most 100 letters |
| `Icon` | Tool, Game | No | As pictures, one of 32 x 32 px |
| `Mp3Preview` | Sound | Yes | As pictures, one mp3 or ogg of at most 614.4 kB |
| `Code` | Script | Yes | Plain text |
| `Language` | Script | Yes | `cfg`, `css`, `gettext`, `html5`, `javascript`, `lua`, `text`, `xml` or `yaml` |
| `Pic` | Spray | Yes | As pictures, one of 64 x 64 to 1024 x 1024 px and at most 524.3 kB |
| `IsUvMapped` | Model | Yes | Yes or no. The values were not saved |
| `IsTextured` | Model | Yes | Yes or no. The values were not saved |
| `IsAnimated` | Model | Yes | Yes, no or not applicable. The values were not saved |
| `DevelopmentState` | WiP, Project | No | `plan`, `indev`, `comp`, `onhold` or `cancel`. Starts as `plan` for a Project and `indev` for a WiP |
| `Completion` | WiP, Project | No | A number from 0 to 100, three times: in the field itself and in those that end in `_Slider` and `_Text` |
| `FinishedProjectUrl` | Project | No | One line of at most 50 letters |
| `DifficultyLevel` | Tutorial | Yes | Beginner, intermediate or advanced. The values were not saved |
| `IsHowTo` | Tutorial | Yes | `false` for a standard tutorial, which it starts as, or step by step. That one needs an `<h1>` above each step |
| `Brief` | Contest | Yes | Long text |
| `Prizes` | Contest | Yes | One on each line, as `1st Place: $80 cash` |
| `Rules` | Contest | Yes | One on each line |
| `Type` | Contest, Ware, App | Yes, but not for Contest | For a Contest `Concept`, `Idea`, `Misc`, `Model`, `Spray`, `Sound`, `Tool`, `Tutorial`, `Map` or `Skin`. For a Ware a number from 1 to 19. For an App a choice of member, studio, club or game, of which the values were not saved |
| `EndDate` | Contest, Event | No | `[_nMonth]`, `[_nDay]`, `[_nYear]`, `[_nHour]` and `[_nMinute]`, in steps of 5 minutes. Starts at today |
| `Timezone` | Contest, Event | No | A name such as `Africa/Cairo`, starts as `UTC` |
| `Image` | Contest, Event | Yes, but not for Event | As pictures, one. 500 x 500 to 1000 x 1000 px and 1 MB for a Contest, exactly 500 x 500 px and 204.8 kB for an Event |
| `Deadline` | Jam | Yes | `[_nMonth]`, `[_nDay]` and `[_nYear]`, starts without a date |
| `Rewards` | Jam | No | `[]` for each. There is no field until one is added |
| `EntryMedal` | Jam | No | As pictures, one of 64 x 64 px |
| `BountyAwardMedal` | Jam | No | As pictures, one of 64 x 64 px |
| `StartDate` | Event | No | As the end date |
| `Repeat` | Event | No | `never`, which it starts as, `daily`, `weekly`, `monthly` or `yearly` |
| `Location` | Event | No | One line of at most 200 letters |
| `PendingMessage` | Ware | Yes | HTML, shown to the buyer before delivery |
| `DeliveredMessage` | Ware | Yes | HTML, shown after delivery |
| `Pros` | Review | Yes | One on each line |
| `Cons` | Review | Yes | One on each line |
| `Scores` | Review | Yes | As `"Graphics"=9.5,"Sound"=6.0` |
| `ClassBasename` | Wiki | No | Only for staff |
| `CustomCss` | Wiki | No | Only for staff |
| `KeywordLinking` | Wiki | No | `true` or `false`, which it starts as |
| `SourceUrl` | Bug | Yes | One line of at most 200 letters |
| `Priority` | Bug | No | Only for staff |
| `Resolution` | Bug | No | Only for staff |
| `Abbreviation` | Game | Yes | One line of at most 25 letters |
| `Platform` | Game | No | `pc`, which it starts as, `switch`, `switch2`, `wiiu`, `wii`, `psp`, `ps1`, `ps2`, `vita`, `ps3/x360`, `ps3`, `x360`, `ps5`, `android`, `3ds` or `xbox1` |

## The answer

How an accepted form is answered is not known yet. `src/form/send.ts` only says that something was posted when it ends at the address of a post, such as `/mods/123`. What is neither that nor a refused form can have been posted. The one exception is a fresh page for a guest without a form, at the address of the form itself or at `/members/account/login`, because GameBanana takes no posts from guests.

When a connection breaks without an answer, Chromium and Firefox can send the form again by themselves, and only the token, which works once, should keep it from being posted twice. What the answer to that second one looks like is not known. It can be a form without a message at any part, so such a form means that it is unclear and not that it was refused.

So the button Post in `src/ui/form/useSending.ts` is the only thing that sends a post, once for each click. It first keeps with the draft that it went out. A draft that went out before is looked up among the member's submissions before it can go out again, whatever the answer was.

Look at this the first time a mod is really posted from our form:

- The address and status an accepted form ends with.
- Whether `Status` with `2` makes the post private, whether a private post is in the list that `findPost` reads, how soon, and with which time.
- Whether a title with `&`, `<` or Japanese letters comes back the same.
- What the form says to a token that was used before or is hours old.

A refused form comes back with status 200 at the same address, without a redirect, as the whole form with a new token. Above it stands `ul.LogMessages li` with "Woops - something went wrong. Please check the form". Each part with a mistake has the class `InputHasError`, and its message in `p.InputError`. An empty form for a mod gives:

| Part | Message |
| --- | --- |
| `Name`, `Ported`, `WhoIsTheCreator` | Field was blank |
| `Category` | Category was invalid |
| `Article` | Value must be between 5 and 50000 characters |
| `SubmissionAuthors` | No authors were specified! |
| `Screenshots` | At least 2 files are required |
| `Files` | At least 1 file is required |
| `AiUsage` | Please select an AI usage level for every mod area. |
