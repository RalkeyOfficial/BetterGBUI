# BetterGBUI, stage 2b: the page of a mod and of every other post

## Why

Stage 2a rebuilt the way to a mod. The mod itself, where people read, look at pictures, download and talk, is still GameBanana's own page. This stage replaces it, together with the page of every other kind of post, because GameBanana uses one page for all of them.

The look and behaviour were worked out with the user in a clickable mockup, `.mockups/v4`, which exists only on the user's machine. The user approved it on 2026-12-30. Where this document is silent, the mockup decides. Its own comparison (`compare.js`) has a row for every part of GameBanana's page.

## Goals

- Reading, downloading and installing work without leaving the page, and the files are in view when a mod opens on a desktop.
- Everything a visitor or a member can do on these pages can still be done: comment, reply, stamp, like, subscribe, thank, vote, collect, report an issue.
- What members made or bought for themselves stays visible: name pictures, signatures, titles, second avatars, and the font and colours of their titles, also in the lists of stage 2a.

## Non-goals

- Uploading and editing posts, updates and todos. Those forms are GameBanana's own until stage 3.
- Contests, collections, studios, clubs, apps, bugs, generators, status updates and profiles. They are built differently on GameBanana and stay framed.
- The Admin tab. The author gets a link to GameBanana's.
- Tools for staff.

## What would make this a failure

- Something is posted, liked, thanked or deleted that the member did not ask for, or twice.
- A written comment is lost.
- Sensitive content shows, or its picture is requested, before the visitor agreed.
- Text by others can run scripts, or load something from another site that GameBanana would not load.
- A part that failed to load looks as if there was nothing.

## Approaches considered

1. Our page at GameBanana's address, drawn from its data feed, one component for every kind of post with own blocks per kind.
2. A page per kind of post. More files with the same content: GameBanana itself has one.
3. Our page for reading, GameBanana's own form for writing. Less work, but writing a comment would leave the page. The user wants writing in this stage.

Option 1. For the editor we take Tiptap, the library GameBanana's own editor is built on, so that text written here has the same form as text written there.

## Addresses

| Address | Page |
| --- | --- |
| `/{section}/{id}` | The post, on Overview |
| `/{section}/download/{id}` | The post, scrolled to its files |
| `/{section}/updates/{id}`, `/issues/`, `/todos/`, `/license/`, `/likes/`, `/subscribers/`, `/collections/`, `/thankers/` | The post, on that tab |

`{section}` is every section of `src/nav/sections.ts` except contests, studios, clubs and collections. All other addresses stay framed, such as `/mods/edit/1`, `/mods/embeddables/1`, `/mods/admin/…` and `/posts/{id}`.

A post that cannot be loaded, because it is gone or has no profile data, opens GameBanana's own page, as in stage 2a.

## The page

From top to bottom, on a wide window with the pictures, text and comments on the left and the files and details on the right.

**Head.** The game's artwork softly behind it. Breadcrumbs: game, section, super category, category, name. Then the name, the author's one-line summary (not while a warning covers the post), a line with the author, version, dates and state, and a line with downloads, views, comments, votes and stars for being featured. Buttons: Like, Subscribe, Collect and a menu with Copy link, Share, Embed, Request ownership and Report. The author's own post has "Edit" and "Manage" in that menu, and no Like, Subscribe or Thank.

**Tabs.** Overview, Updates, Issues, Todos, License and "People" with Likes, Subscribers, Collections and Thankers. Tabs without content are left out. Issues exist for mods, sounds, WiPs and tools.

**Notices**, together above the content: withheld, trashed, private, from the moderators, obsolete, obsolete category, paid option, content ratings, state of a question, request or jam, result in a contest, and the author's announcement.

**Pictures and videos** in one row with arrows and small pictures. A click opens them at full size. Nothing is requested from YouTube or Giphy before a click on play, except YouTube's still picture.

**Blocks of one kind of post:** sound player, code viewer, review score with good and bad points, winners and entries of a jam, votes of a poll, ratings of an idea, works of a project.

**Text** with its table of contents, folded when long. Then the latest update, what is still to do, and the comments.

**Right column:** files, how to install, points to win, requirements, author, studio, credits, details, notes on how it was made, more from this author, WiPs of this author, more from the studio, more in this category.

On a phone everything is one column in this order: notices, pictures, files, text, updates, author, details, more, comments. The "more" blocks scroll sideways, so the comments are close.

### Files

- Each file: name, description, version, size, date, result of the virus check, and one warning in words. "File info" opens the exact size, MD5, downloads, all warnings and what is inside, without leaving the page.
- "Download" downloads right away. "Install with" is one button for one mod manager and a menu for several, with "Remote install" where a manager supports it.
- Four files show at first. Archived files are behind their own button. "Also on" lists other sites.
- "How to install" shows the author's instructions, and which mod managers the game works with.

### Comments

- Popular or Newest, pinned ones first, 15 at a time with "Show more comments". Replies open on a click. Under each comment its stamps with GameBanana's icons, and the member's signature or title.
- Buttons follow the rights GameBanana gives per comment (`_aAccess`): Reply, Edit, Stamp, Pin, Make top answer, Exemplify and Delete, and their reverses. Copy link and Report are always there. A comment in another language than the one the member chose has "Translate".
- Comments that are locked say so. Hidden ones are not shown at all.

### Writing

- The editor has "Write" and "Source", the buttons and keyboard shortcuts of GameBanana's editor, and a list of the shortcuts. Members who unlocked pictures from their computer or extra colours get those too.
- What the author asks of commenters shows above it.
- A draft is kept in the tab until it is posted or thrown away with a second click on "Discard". A failed post keeps the text and shows GameBanana's reason.
- A post button works once and waits for the answer.

### Sensitive and closed pages

In this order, as GameBanana does it: trashed, withheld, private, hidden, then a warning.

- `warn`: the head shows, the rest after "Show it". Members can also go to their settings. Pictures are not requested before.
- `hide`: guests are asked to log in or sign up. Members who hid this kind of content are pointed to their settings.
- Private, trashed or withheld without access: only the name and the reason.

## Titles and names as members made them

GameBanana sells members a font, colours and a border for the titles of their posts. Tiles, lines and stories show them, except for games, when `_aNavOptions._bEnableSubjectShaper` is on. Name pictures show on posts and comments when `_bEnableUpics` is on. Guests get what GameBanana gives guests. A colour with less contrast than 3 to 1 against our background is made lighter until it can be read. Fonts by name are only those a computer already has: nothing is loaded for them.

## Changes to the account

Every one follows a click on a button that names it, and uses the request of GameBanana's own button. Guests go to the login page instead.

| Action | Request |
| --- | --- |
| Like, and back | `POST` or `DELETE {Model}/{id}/Like` |
| Subscribe, and back | `POST {Model}/{id}/Subscription/Add`, `DELETE Subscription/{row}`, for the post and its author |
| Thank | `POST {Model}/{id}/Thank/Add` with the points, chosen from GameBanana's amounts, 10 at first |
| Buddy request, taking it back, ending it | `POST` or `DELETE Member/Buddy/{id}/Request`, `DELETE Member/Buddy/{id}` |
| Collect | `POST {Model}/{id}/AddToCollection`, `DELETE …/RemoveFromCollection`, `POST Collection/Add` |
| Comment, reply, edit, delete | `POST {Model}/{id}/Post/Add`, `POST Post/{id}`, `PATCH Post/{id}`, `DELETE Post/{id}` |
| Stamps, pin, top answer, exemplify | `PATCH Post/{id}/Stamp`, `PATCH` or `DELETE Post/{id}/Pin` and `/TopAnswer`, `PATCH Post/{id}/Exemplify` and `/Unexemplify` |
| Vote, rate, and back | `POST`, `PATCH` or `DELETE Poll/{id}/Vote` and `Idea/{id}/Rating` |
| Add an issue, close or reopen it | `POST {Model}/{id}/Issue/Add`, `PATCH Issue/{id}` |
| Request ownership | `POST {Model}/{id}/OwnershipRequest` with the reason |
| Send a file to a paired mod manager, and pair one | `POST RemoteInstall/{file}/{manager}`, `POST RemoteInstall/Enroll/{manager}` |

Deleting a comment, ending a friendship and thanking with points ask once more. Adding and giving out points of a request or jam, and deleting comments of others, open GameBanana's own page.

## Text by others

`safeHtml` keeps building text up again from a list of allowed elements. For posts it also lets through tables, foldable parts, pictures over https, GameBanana's colour and spoiler classes, mentions, and rulers. A YouTube frame becomes a play button. Styles, other frames, forms and all other attributes are dropped. Our own styles decide the look. Text that a member may edit goes into the editor through the same filter.

## What changed compared with GameBanana

Only what moved, changed or was left out. Everything else is where the mockup shows it.

| On GameBanana | Here |
| --- | --- |
| Numbers, likes, subscribe, collections and share in four places | Together at the top |
| "A Mod for Genshin Impact" | The breadcrumbs say it |
| Report and Embed as tabs | In the menu with three dots. Embed codes were on the page twice |
| Edit and Admin as tabs, "Add Update" below the pictures | Buttons at the top, for whoever may use them |
| Likes, Subscribers, Collections, Thankers as tabs | Under "People" |
| Files below the text | At the top right |
| Guests go to a page before downloading | Downloads right away |
| File info on another page | Under the file |
| A button for every mod manager with every file | One button, or a menu |
| Videos above the pictures | In the same row |
| Updates above the text | Under it, only the latest |
| Credits first at the side | Under the author, the first six |
| AI usage, five lines | One line |
| Subscribe to the game | On the game's page, one click on the breadcrumbs |
| Poll chart | The bars under Results say the same |
| Waveform of a sound, text size of code | Left out |
| "Bananite", the title of everyone without one | Left out |
| Promotion of a creator's Checkpoint page | Left out |

## For the owner

An owner cannot like or follow their own post, so the numbers of both stand with the other counts, and these take the place of the buttons:

- "Add update", "Edit" and "Admin" with ownership requests, points log, permits, withhold, tickets, history, analytics and trash. People with a permit get the first two, moderators also "Admin".
- "Analytics" says what it does or why it is not there. Without the unlock it has a lock and leads to the unlocks, with it but turned off for this post it leads to the edit form, and without numbers yet it leads nowhere. The question goes out when the menu opens.
- The tabs Updates and Todos, also when they are empty, with a way to add something.
- A withheld post says who withheld it, which rules are fixed, the moderators' notes and how the review goes, and leads to the withhold page. That is where the owner talks to the moderators and asks for a review.
- Tips from the moderators, on mods, WiPs, questions and tutorials. The owner can tick them off and remove them.
- "Hand out points" and, for everyone who may, "Add points" on requests and jams.

The forms are GameBanana's own until stage 3. An address with `?bgbui=original` shows GameBanana's page below our bar where we have a view of our own. In lists, a visitor's own posts are "by you".

## Data

`docs/gamebanana-data.md` describes the requests and fields. At most five requests run at once. The files, text and author come with the first one, everything else loads after it and may fail by itself.

## Testing

- Unit tests: addresses, reading posts with missing and unexpected fields, the text filter with hostile input, title styles, and every request that changes something.
- Browser tests on made-up data: each kind of post, the order of the closed pages, files, pictures by mouse and keyboard, tabs, comments, writing with buttons, shortcuts and Source, drafts, failures, double clicks, guest against member, and author.
- No test ever writes to the real GameBanana. The first real comment, like and stamp are placed by the developer.
- Firefox: one post with a comment written. `scripts/check-live.mjs` opens real posts of every kind as a guest.
- Pictures of the built page next to the mockup at three widths.

## Left to the builder

How the code is divided, exact spacing, and the wording of short notices.
