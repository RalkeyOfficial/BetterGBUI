# BetterGBUI, stage 3b: studios and clubs

## Why

Studios are teams that make mods together, clubs are groups around a subject. Posts, profiles and the Community page all link to them, and every one of those links still ends on GameBanana's own page. That page starts with a large empty banner, spreads the main numbers over boxes that each studio arranges differently, and only says after opening "Join" whether you can join at all. Three pages about studios, Ranks, Awards and Open Positions, cannot be reached from our Community page.

This stage does for studios and clubs what stage 3a did for members.

The look and behaviour are in a clickable mockup, `.mockups/v6`, which exists only on the user's machine. The user approved it on 2027-01-01. Where this document is silent, the mockup decides. `compare.js` in it has a row for every part of GameBanana's pages. Where the mockup is silent, member profiles decide (`2026-12-31-member-profiles-design.md`).

## Goals

- What a studio or club is, who leads it, whether it is active and how to join it is visible without scrolling.
- Everything a visitor, a member or a leader can do on these pages can still be done.
- A studio or club with its own style is recognisably theirs, and every text on it can be read.

## Non-goals

- The forms for leaders, and adding a studio or club. They stay GameBanana's own until stage 4.
- The admin pages Withhold, Tickets and Ownership Requests. We only link to them.
- Apps by others, and an exact copy of a style.

## What would make this a failure

- Someone joins, asks to join or leaves without meaning to.
- The button promises something else than what happens, such as "Join" where a request is sent.
- Someone who is no leader sees leader controls, or a leader cannot find theirs.
- A style reaches the top bar or another page, or makes a text unreadable.
- A part that failed to load looks as if there was nothing.

## Approaches considered

1. One page for both, which shares its parts with member profiles. A studio is a club with posts, subscribers and a rank, so what a club does not have is left out.
2. Separate pages for studios and clubs. Simpler to read each, but nearly everything would exist twice.
3. GameBanana's own page with our colours over it. Quick, but it keeps the clutter and breaks when GameBanana changes its page.

The user was shown all three with a recommendation for option 1, and approved the mockup that follows it.

## Addresses

| Address | Page |
| --- | --- |
| `/studios/{id}`, `/clubs/{id}` | Overview |
| `/studios/join/{id}`, `/clubs/join/{id}` | Overview, with the form to join open when the visitor can join |
| `/studios/members/{id}`, `/clubs/members/{id}` | Members |
| `/studios/rules/{id}`, `/clubs/rules/{id}` | Rules |
| `/studios/settings/{id}`, `/clubs/settings/{id}` | Manage |
| `/studios/featured/{id}` | Featured |
| `/studios/open-positions/{id}` | Open positions |
| `/studios/submissions/{section}/{id}` | Submissions, with that section chosen |
| `/studios/ranks`, `/studios/logs/awards`, `/studios/all-open-positions` | Community, on Studios, with that list chosen |

`{section}` is every section that has post pages of ours. All submissions of a studio together have no address on GameBanana. The tab uses `/studios/{id}?bgbui=submissions`, which GameBanana answers with the studio's own page. `?bgbui=original` keeps its meaning. All other addresses, such as `/studios/admin/…` and the forms behind Manage, stay as they are.

Moving between tabs does not reload the page or the head, and Back and Forward work. A studio or club that cannot be loaded opens GameBanana's own page, as with members. One that is trashed (`_bIsTrashed`) does so too, because GameBanana has its own notice for it.

## The page

**Head.** Breadcrumbs (Community, Studios or Clubs, name), banner, name, flag, motto, who leads it, last activity, start date and ID. Without a banner its place is left out. "Led by" names the owner, and the number of other leaders opens Members. The owner is the leader with `_bIsOwner` in the list of members, or else `_aSubmitter`.

**Numbers.** Studios: members, submissions, subscribers, rank of all studios, featured. Clubs: members and comments. Members, submissions and featured open their tab, the rank opens Ranks. A rank of 0 or nothing is "Not yet".

**Buttons.** Subscribe for studios, which GameBanana does not have for clubs. Everyone gets it except the owner, so also other leaders, who do not have it in the mockup. Then joining, as below, and a menu with Copy link and This page on GameBanana. GameBanana has no Report on these pages, so neither do we.

**Tabs.** Studios: Overview, Submissions, Featured, Members, Open positions, Rules. Clubs: Overview, Members, Rules. Leaders also get Manage.

### Joining

| Who | Button | Line below it |
| --- | --- | --- |
| `_sJoinMode` is `auto_accept` | Join | Anyone can join right away |
| `basic_approval` | Ask to join | The leaders decide who joins |
| `pitch_approval` | Ask to join | The leaders decide, and want a reason |
| `close` | Closed, which cannot be clicked | Not taking new members |
| Any other value | Join, as a link to GameBanana's own form | None |
| Request sent (`_bAccessorHasPendingJoinRequest`) | Request sent, a menu with Cancel the request | The leaders have not answered yet |
| Member (`_bAccessorIsInGuild`) | Member, a menu with Leave, which asks once more | None |
| Leader | Manage studio or Manage club | None |
| Guest | As above by the setting, and leads to the login page | As above |

The button opens a form. With approval it has a reason, in a plain text field as in the mockup and in our form to request ownership, which is required for `pitch_approval`. It is sent as HTML, as GameBanana's own form does. When there are rules it shows them, with "I have read and accept the rules", which has to be ticked. A studio without rules that takes everyone has nothing to fill in, so the form then only names it and has the button. The last button says "Join" or "Send request", like what happens.

An open position has the same button, which opens the form with "For the open position: {skill}." already in the reason.

After joining, the head, the number of members and the button follow at once.

### Overview

- The parts the leaders chose (`_aProfileModules`). Wide, always in this order: About, long texts of their own, Picked by the leaders, Submissions, Open positions, Comments. At the side everything else, in the order of the leaders, with short texts of their own last. Profiles work the same way.
- Submissions always show on a studio, as one list of the latest eight with a button for each section and its number. All parts that end in `Releases` are covered by that.
- Open positions and awards show whenever there are any. Identity, Stats and Subscribe are in the head.
- Rank shows the place in each section by the number of submissions, with a link to Ranks.
- Comments show when the leaders have them on the page, and work as on posts.
- Empty parts are left out. Leaders get "Add to your studio" or "Add to your club" with what is still empty: motto, about, social links, rules, and for studios skills, games and open positions. Those and the pencils next to filled parts lead to Manage, because GameBanana does not say which form is for what.
- Own texts and apps by others work as on profiles (`readTemplate`).
- A part of a kind we do not know is left out.

### The other tabs

- **Submissions:** everything together comes from the studio's feed, which has one order, and no search. With a section chosen it has the orders, filters and search by name of that section, as in the lists of stage 2a.
- **Featured:** tiles, with one line that says what it is.
- **Members:** everyone, 15 at a time while scrolling, with Owner or Leader, role and join date.
- **Open positions, Rules:** as in the mockup, with a sentence when there are none.

### Manage

Nobody on this project leads a studio or club, so this was not seen for real. What is known comes from GameBanana's script: its settings page asks `{Model}/{id}/SettingsPortal?info`, and with `_bAccessIsGranted` it shows the list from `{Model}/{id}/SettingsPortal`. That list has the same form as the one of a member, with a title, description, address, "Not Set" and sometimes a number.

- Manage shows that list, with GameBanana's own groups, names, descriptions, marks and numbers, and nothing we made up. Below it, under "More": Tickets (`/{studios or clubs}/admin/tickets/{id}`), Withhold (`…/admin/withhold/{id}`), and for studios Ownership requests (`/studios/admin/ownershipreqs/{id}`), which clubs do not have.
- Each item opens GameBanana's own form or page.
- A visitor is a leader when `_bAccessorIsSubmitter` is set or they are in `_aLeadership`. Nothing extra is asked for anyone else.
- When the list does not load or access is refused, Manage says so, with GameBanana's reason, a button to try again and a link to GameBanana's own page.
- Anyone else who opens the address gets the same: GameBanana's reason and that link.

## Community

Studios gets four buttons below the tabs: All studios, Ranks, Awards and Open positions. All studios is the list of stage 2a. Clubs does not change.

- **Ranks:** recent, all time or average, a section, and a click on a column for the order. Each row has the place, the change since the day before, the banner, and for each column the amount and the place. It starts as GameBanana does with recent submissions, but for all sections together (`all`) instead of each section mixed (`any`), so each studio is there once. Average has no column for submissions. On a phone only the chosen column shows, and the order is a choice field.
- **Awards:** by month, newest first.
- **Open positions:** per studio, which links to its own Open positions.

GameBanana's order "Highest Rank" in the list of studios starts with the worst one, and "Lowest Rank" with those that have no rank. We name both by what they do: "Worst rank first" and "Without a rank first".

## Their style

Works as on profiles, with "On", "Off" and "See it as they made it", and the same rules for what is taken over and for contrast. What differs:

- There are two kinds. An Uberstyle is a CSS file (`_sUberstyleUrl` of `Member/UiConfig`). Simple colours are a list of names and values in the profile (`_aEzUber`), which GameBanana sets as CSS variables on `:root`. A page can have one, both or none. Of the eleven in the mockup, one has only colours and one has both.
- The hidden copy has GameBanana's structure and CSS for that kind of page: `Studio Profile` or `Club Profile`, with `Headline` inside `MainContentWrapper`.
- Of the simple colours only names of letters, digits and dashes count, and only values the browser accepts as a colour.
- What is remembered of a style and the choice for "On" or "Off" belong to the kind and the number together. Today a choice is kept by the number of a member alone, and a studio can have the same number.
- It counts on every tab. GameBanana only has it on Overview.
- A visitor who turned Uberstyles off on GameBanana (`_bEnableUbers`) still gets simple colours there. So a page with only colours starts on for them, with the normal link to the original. A page with an Uberstyle starts off as a whole, also when it has colours too, and links to that setting as on profiles.

## Changes to the account

Each follows a click on a button that names it, works once and waits for the answer. A failure keeps everything as it was and shows GameBanana's reason.

| Action | Request |
| --- | --- |
| Subscribe, and back | `POST Studio/{id}/Subscription/Add`, `DELETE Subscription/{row}` |
| Join, or ask to | `POST {Model}/{id}/Join` with `_sJoinPitch` and `_bAcceptedTheRules`, each only when the form has it |
| Cancel the request | `DELETE {Model}/{id}/JoinRequest` |
| Leave | `PATCH Member/{own id}/LeaveGuild`, as on profiles |
| Comments | As on posts, for the models `Studio` and `Club` |

Joining, leaving and cancelling make these old: this page with its members, the visitor's own profile and the visitor's lists of studios and clubs. Whether an owner can leave is not known. GameBanana's answer is shown.

## Data

| What | Request |
| --- | --- |
| The page | `{Model}/{id}/ProfilePage`, which is all the head needs except who the owner is. Only members who are logged in get `_bAccessorIsSubscribed` and `_idAccessorSubscriptionRow` |
| Whether the visitor may comment | `{Model}/{id}/Config`, `Post_Add` |
| Members, 15 a page | `{Model}/{id}/Members?_nPage=` |
| Rules, a list of texts | `{Model}/{id}/Rules` |
| All submissions | `Studio/{id}/SubFeed?_nPage=&_nPerpage=` |
| One section | `{Section}/Index` with `_aFilters[Generic_Studio]={id}` |
| Featured | `Util/List/Featured?_idStudioRow={id}&_nPage=` |
| Rank, awards | `Studio/{id}/Rank`, `Studio/{id}/Awards` |
| Numbers per section, GameBanana's CSS files | The page of `/studios/{id}` or `/clubs/{id}` itself, as on profiles |
| Ranks | `Studio/AllRanks` with `_sSort` and `_aFilters[Section]`. The orders are `Count`, `ViewCount`, `DownloadCount`, `PostCount` and `LikeCount`, each with `Recent` or `Average` before it or nothing. There is no `AverageCount` |
| Awards, open positions of all studios | `Studio/AllAwards`, `Studio/AllOpenPositions` |

Notes of an open position, About and own texts are HTML by others and go through the filter of posts. Rules are plain text. Numbers come as text in some answers. The data goes into `docs/gamebanana-data.md`, and everything loads as `docs/loading.md` says. Everything but the first request may fail by itself, with a line that says so.

## Testing

- Unit tests: addresses both ways, reading a page with missing and unexpected fields, every join setting including an unknown one, every request that changes something, simple colours with hostile names and values, and a studio and a member with the same number.
- Browser tests on made-up data: guest, visitor, request sent, member, leader and owner, a studio and a club, every tab, each way of joining, rules that are not accepted, double clicks and failures. Manage with a list, with a refusal and with a failure.
- Profiles keep passing all their tests, because their parts are shared.
- `scripts/check-live.mjs` opens real studios and clubs as a guest, with an Uberstyle, with simple colours and without, and Ranks, Awards and Open positions.
- Firefox: one of each kind of style.
- No test ever writes to the real GameBanana. The first real request to join is made by the user.
- Someone who did not build it compares the built pages with the mockup, wide and on a phone.

## Risks

- Manage follows from a script and not from a real page. When the list has another form, the message with the link to GameBanana's page takes its place.
- What GameBanana answers after joining, asking and cancelling was not seen. We only count on success or failure, and ask for the page's data again right away, which marking it as old does not do by itself.
- `pitch_approval` and `close` come from the script. None of the eleven has them.
- Studios and clubs that are private or withheld were not seen either.

## Left to the builder

How the code is divided and what moves out of the member folder, exact spacing, and the wording of short notices.
