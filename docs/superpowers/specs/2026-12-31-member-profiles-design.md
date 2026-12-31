# BetterGBUI, stage 3a: member profiles

## Why

Every name and picture on the pages of stage 2 leads to a member's profile, which is still GameBanana's own page. It shows the name twice, spreads the main numbers and buttons over boxes that each member arranges differently, and fills the profile of someone new with "No information set." This stage replaces the profile and the lists behind it.

Members put a lot of work into their profiles, and some pay for that. Many of the active ones have an Uberstyle, CSS of their own for their profile. The user wants to see how much of such a style we can take over, with a way to turn it off or see the original always there.

The look and behaviour are in a clickable mockup, `.mockups/v5`, which exists only on the user's machine. The user approved it on 2026-12-31. Where this document is silent, the mockup decides. Its comparison (`compare.js`) has a row for every part of GameBanana's page.

## Goals

- Who someone is, what they made and how to follow them is visible without scrolling, in the same place for everyone.
- A profile with an Uberstyle is recognisably theirs, and every text on it can be read.
- Everything a visitor, a member or the owner can do on these pages can still be done.

## Non-goals

- Studios and clubs. They come right after this and open GameBanana's own pages until then.
- The settings forms. The pencils and "Edit profile" open GameBanana's forms, with our Settings beside them, until stage 4.
- The pages under "More": contributions, updates, posts, collections, bitpit, apps, points log, stamps log, statistics, support tickets and history.
- The list of all members, the leaderboards and the public logs.
- A copy of an Uberstyle that is exact. That is what GameBanana's own page is for.

## What would make this a failure

- A style by others makes our page unreadable, moves or hides a part of it, or reaches the top bar or another page.
- A slow or broken style keeps the profile from showing.
- Points are donated, a buddy or subscriber is removed, or a studio is left without the member asking for it.
- A part that failed to load looks as if there was nothing.

## Approaches considered

For profiles with an Uberstyle:

1. Our page in our own look, with a clear way to their version. Simple and always readable, but the work people put into it is one click away.
2. GameBanana's own page below our bar for everyone with an Uberstyle. Exact, but then exactly these profiles stay cluttered, and every profile works differently.
3. Our page, which takes over their background, colours, frames and fonts.

The user picked option 3 to see what can be achieved, with option 1 always available: "On", "Off" and "See it as they made it".

For reading a style:

1. Read the CSS and work out which rules matter. Styles import others, override GameBanana's and build on its exact structure, so we would be rebuilding a browser.
2. Let the browser apply it to a hidden, empty copy of GameBanana's page and read the result.

Option 2. A trial on 2026-12-31 read styles this way from a stopped GameBanana page. In Chromium all 272 values of each of the six styles tried equalled those behind the mockup. In Firefox at least 269 of the 272 were the same for each of the four tried, once differences in writing such as quotes around font names were left aside. The rest was the default font, the position of an animated background, and one colour by a thousandth.

## Addresses

| Address | Page |
| --- | --- |
| `/members/{id}` | Overview |
| `/members/submissions/sublog/{id}` | Submissions |
| `/members/submissions/{section}/{id}` | Submissions, with that section chosen |
| `/members/featured/{id}`, `/members/discussions/{id}` | Featured, Discussions |
| `/members/network/{buddies, subscribers, subscriptions, studios, clubs}/{id}` | Network, with that list chosen |
| `/members/stats/medals/{id}`, `/members/stats/medalprogress/{id}` | Medals |
| `/members/lists/{likes, thankedsubs, votedpolls, ratedideas, contributedbounties, awardedbounties, participatedcontests, solvedquestions}/{id}` | Lists, with that list chosen |

`{section}` is every section that has post pages of ours (stage 2b). `?selectedTab=` keeps its meaning, because our own menus use it: 1 and 2 are the incoming and outgoing requests of Buddies, and on Subscriptions 0 to 3 are submissions, members, studios and games. All other addresses under `/members/` stay as they are.

Moving between tabs does not reload the page or the head, and Back and Forward work. A profile that cannot be loaded opens GameBanana's own page, as in stage 2.

Settings, "My activity" and "People" link to some of these addresses. They now open our version. The list of settings beside the page is not shown there, because the profile has its own tabs.

## The page

**Head.** Breadcrumbs, picture with the second one on pointing, name, name picture, honorary title and Ripe badge, title, studio banner, the online line, join date and ID. Then a row of numbers: submissions, subscribers, points with the rank, medals, featured and thanked. All but "Thanked" open their list. `_aCoreStats` of the profile has these numbers only for members who show that part. For the others they come from `Member/{id}/StatsOverview`, which has the same values, and the medals from `Member/{id}/Medals`. "Bananite", the title of everyone without one, is left out, as on posts.

**Buttons.** Subscribe, Add buddy, and a menu with Donate points, Copy link, Their page on GameBanana and Report. Add buddy shows the state it is in: "Request sent", or "Buddies", which can be ended. `_bBuddyRequestExistsWithAccessor` does not say who asked whom, so when it is set the visitor's own requests are looked up: a request from this member shows Accept and Decline instead. When neither list has it, the button leads to the visitor's requests. On your own profile "Edit profile" takes the place of the two buttons, with the forms for name and picture, about you, announcement, layout and style, and a link to "Your profile" in Settings. Guests get the login page for everything that needs an account.

**Tabs.** Overview, Submissions, Featured, Discussions, Network, Medals, Lists and More.

### Overview

- The parts the member chose, in their order. Wide: announcement, long texts of their own, staff bio, submissions, comments. At the side: everything else.
- Submissions always show, also when the member did not add them: the latest eight, with a button for each section and its number.
- Comments show when the member has them on the profile, and work as on posts. When the member may not write one, that is said instead of offering it.
- Empty parts are left out. The owner gets "Add to your profile" with the parts they chose that are still empty, and a pencil next to those that are filled in. GameBanana does not say whether a part outside the layout is empty, so below the list "Arrange your profile" leads to the form for the layout.
- Own texts come from the member's own layout. Everything in it that is GameBanana's code is taken out, and the texts go through the same filter as posts. A text without a visible word or picture is left out.
- Apps by others only work on GameBanana's page. One line says how many there are and links there.
- Portfolio, Awards, Points log and Featured are not in the mockup, because none of its members show them. Portfolio and Featured are tiles, the other two are lines with a date, as in GameBanana's script (`_aPortfolio`, `_aFeaturedSubs`, `_aAwards`, `_aPointsLog`).
- A part of a kind we do not know is left out, unless it is a list of names and values, which is shown under GameBanana's name for it.

### Submissions

All of them in one list, which goes on while scrolling, with GameBanana's six orders, both directions and a search by name. With a section chosen it has the orders and filters of that section, as in the lists of stage 2a. Trashed and withheld ones that GameBanana includes say so. Titles have the font and colours the member chose.

### Network, Medals, Lists

As in the mockup, 15 at a time. On your own profile these lists have GameBanana's buttons, which the mockup does not show:

| List | Buttons |
| --- | --- |
| Buddies | Unbuddy. Requests to you: Accept, Decline. Your requests: Withdraw |
| Subscribers | Remove |
| Subscriptions | Unsubscribe |
| Studios, Clubs | Leave |
| Liked | Remove like |

After one of these the row goes away and the number changes. Unbuddy, Remove and Leave ask once more.

### Banned members

Name, "Banned", since when, for how long and the notice. No buttons, numbers or tabs, as on GameBanana. Nobody has seen a real one yet, so anything missing in that data is left out and does not count as a failure.

## Their style

### Reading it

- `Member/UiConfig?_sUrl=/members/{id}` has the address of the style in `_sUberstyleUrl`. The page of `/members/{id}` has the addresses of GameBanana's own CSS files, and the number of posts per section.
- A hidden frame gets an empty copy of a profile: GameBanana's structure and CSS, and the member's style after it. It may not run scripts and holds nothing about the visitor. It is as wide as a desktop window, also on a phone, because styles are made for that.
- We read the calculated values of a fixed list of elements (`themes.mjs` in the mockup has the list) and remove the frame. It gets 7 seconds. After 2.5 seconds without an answer the style is asked for once more under another address, because Chromium sometimes never finishes a style with imports. When nothing came in the end, the page says so with a button to try again, because browsers apply nothing of a style while something it imports is still on its way.
- The profile shows in our own look right away and changes once when their style is ready. Nothing on the page moves by more than their frames need.
- The result is kept in the tab for that style address, so the next tab or visit has it at once.

### Taking it over

| Theirs | Ours |
| --- | --- |
| Background of the page and of the area behind the boxes, as colour, picture or pattern | The same |
| Colour, frame, corners and shadow of a box | The same, with a frame of at most 5 and corners of at most 18 pixels. A see-through box above a picture gets at least 86% ground |
| Colour, font, capitals and bar of the titles | The same |
| Colour and font of the name | The same |
| A picture behind the name | A banner above the head |
| Colours of text and links | The same. Links also colour the main button and what is selected |
| Font of longer texts | Ours |
| Animations, moved or hidden parts, texts and pictures added by the style, another site logo | Left out |

- `dress.js` in the mockup has the rules. Text has 7 to 1 contrast with its box, and titles, links and quiet text 4.5 to 1. A colour below that is moved towards white or black until it is enough. On a box of a middle shade even black and white do not reach 7 to 1. There the better of the two is used, which is always above 4.5. This includes the colours a member chose for their titles.
- Only values we have read and checked reach our page: colours, sizes, gradients, names of fonts, and pictures over https or written into the style itself (`data:image/`). An address with http becomes https, as the browser does on GameBanana. Never a rule from the style itself.
- It counts for the whole profile below the top bar, on every tab, and is gone on the next page.
- A style that changes nothing we take over has no "On" and "Off", only "See it as they made it".

### Fonts

- Only the fonts used for the name and the titles are loaded, from where the style gets them, as GameBanana does. Until one is there, and when it does not load, our own font is used.
- To know where a font comes from, the style and the styles it imports have to be read as text. GameBanana's file servers do not allow that to pages, so a small background script does it. It only reads CSS from addresses on `gamebanana.com` and its subdomains, without the login. Imports from other sites are read by the page itself, which works where that site allows it, as Google Fonts does.

### On, Off and the original

- "On" and "Off" stand below the numbers of every profile with a style. A choice counts for that profile and is kept in the tab.
- It starts on, or off for members who turned Uberstyles off on GameBanana (`_aNavOptions._bEnableUbers`). GameBanana's own page leaves the style out for them too, so "See it as they made it" is then replaced by a link to that setting.
- While it is off nothing is requested from the style, not even its pictures.
- "See it as they made it" opens GameBanana's own page at `/members/{id}?bgbui=original`, below our bar.
- When a style cannot be read, the page stays in our look and says so next to that link.

## Changes to the account

Every one follows a click on a button that names it, works once and waits for the answer. Guests go to the login page instead. A failure keeps everything as it was and shows GameBanana's reason.

| Action | Request |
| --- | --- |
| Subscribe, and back | `POST Member/{id}/Subscription/Add`, `DELETE Subscription/{row}` |
| Buddy request, taking it back, ending it | `POST` or `DELETE Member/Buddy/{id}/Request`, `DELETE Member/Buddy/{id}` |
| Accept, decline | `PATCH Member/Buddy/{id}/Accept` or `/Decline` |
| Remove a subscriber | `DELETE Subscription/{row}/Revoke` |
| Leave a studio or club | `PATCH Member/{own id}/LeaveGuild` with `_sGuildType` and `_idGuildRow`. GameBanana's button does not send a choice for `_bDepartSilently` either |
| Remove a like | `DELETE {Model}/{id}/Like` |
| Donate points | `POST Member/{id}/DonatePoints` with `_nAmount` and `_sMessage` |
| Comments | As on posts, for the model `Member` |

Donating opens a form with the amount and a message. The amount is a whole number from 1, and at most the points the visitor has. The button names both: "Donate 50 points to Himemary". When it worked, the page says so with GameBanana's own words.

## Permissions

Stage 1 set access to `https://gamebanana.com/*` only. This stage asks for more: the background script needs `https://*.gamebanana.com/*`, because a style file is at `files.gamebanana.com` and is passed on to one of several numbered servers. This is still only GameBanana, and there is still nothing sent anywhere else. A style can load pictures and fonts from other sites, as it does on GameBanana.

## Data

`docs/gamebanana-data.md` describes the requests and fields. `ProfilePage` comes first and is all the head needs. Everything else loads after it and may fail by itself, with a line that says so. Without the page of `/members/{id}` there are no numbers per section, so those buttons are left out, and the style is not taken over.

## Testing

- Unit tests: addresses, reading a profile with missing and unexpected fields, own layouts with hostile input, every request that changes something, and the translation of a style. For that last one the measured values of the mockup's ten styles are kept as fixtures, and every text colour that comes out is checked for contrast.
- Browser tests on made-up data: guest, member, owner, a new member, a banned one, every tab and list, donating, double clicks and failures. A made-up style that hides, moves and animates everything must not change anything but what the table above allows. A style that never answers must not hold up the page.
- Firefox: one profile with a style and a font, because the hidden frame and the background script are the parts most likely to differ.
- `scripts/check-live.mjs` opens real profiles as a guest, with and without a style, and checks that a style can still be read.
- No test ever writes to the real GameBanana. The first real subscription, buddy request and donation are made by the developer.
- Pictures of the built page next to the mockup, wide and on a phone, for all of its examples.

## Risks

- The copy of the profile follows GameBanana's structure. When that changes, styles are read wrong or not at all. The page itself keeps working in our own look.
- The numbers per section come from HTML and not from the data feed.
- The number of submissions in the head can differ from the one in the tab, which is that of the list behind it. Both are GameBanana's, which seems to count other kinds in the first.
- Three of the ten styles in the mockup use fonts that do not load on GameBanana either.
- That the address of a style also comes when Uberstyles are turned off follows from GameBanana's script and was not seen. If it does not, those members get no switch, as on GameBanana.

## Left to the builder

How the code is divided, exact spacing, and the wording of short notices. Reading a style in the built extension, with the font, is built first in both browsers. If that does not work out, the rest goes on without it and the user hears about it.
