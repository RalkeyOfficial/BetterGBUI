# Remembering what was loaded

## Why

Every part of a page loads its data again when it appears. Going from Overview to Submissions on a profile shows an empty list for a second, also when that list was there a moment ago. The overview and the Submissions tab even ask for the same list twice, because the overview needs its number. Studios, clubs and the upload pages will have the same problem, so this comes before them.

## Goals

- What was on screen before shows at once when you come back to it, in tabs, between pages and with Back.
- The same data is asked for once, however many parts of a page need it.
- What you change shows everywhere it stands, without a reload.
- Everything we ask GameBanana goes through one way of loading, so new pages get this by themselves.

Not a goal: keeping data after the browser loads a new page, working offline, or loading things before you open them.

What would make this a failure: showing old data after your own change, showing something of the previous account after logging in or out, lists that jump while you read, or more requests than now.

## Approaches

| | Solves | Trade-off |
| --- | --- | --- |
| **TanStack Query** (chosen) | All of the goals | 53 KB more code, 13 KB of the 307 KB that is downloaded |
| Keeping tabs alive in Vue | Only switching tabs | Data gets old unnoticed, and double requests stay |
| A small cache of our own | The first two goals | We would slowly rebuild TanStack Query |

The user chose TanStack Query, and to use it for basically every request.

## How it behaves

- **Known data shows at once.** For one minute it counts as fresh and nothing is asked. After that it shows at once too, and is refreshed quietly. What nobody looks at is forgotten after 10 minutes.
- **A refresh that fails changes nothing on screen.** Only when there is nothing to show yet, you see what you see now: "could not be loaded" with "Try again", or GameBanana's own page.
- **Nothing refreshes by itself while you read**, so not when you return to the browser tab or the connection comes back. Both are TanStack's defaults and are turned off, and so is trying again three times before a failure shows.
- **Lists.** Opening a list starts at its first page, from memory. Back brings the whole list as you left it, and does not refresh it. TanStack would ask for every loaded page again, one after another, which this avoids. After a real page load, Back asks for the pages all at the same time, as now.
- **Things that hardly change**, such as categories, the filters of a section, artwork and the popular games, stay as long as the page is open, as now.
- **The menus in the bar** show what they had and always refresh when opened.
- **Leaving a page cancels its requests**, also those still waiting for their turn. This solves "Slow requests of a page you left hold up those of the next page" on the roadmap. At most five requests run at once, as now.

## After a change

What is on screen changes at once with GameBanana's answer, and is written to the memory too. Everything else that shows the same thing is marked as old, so it is asked for again the next time it is opened. It is not refreshed while you look at it, so nothing jumps.

| Change | Also marked as old |
| --- | --- |
| Like | Your likes, the likes of the post |
| Subscribe, unsubscribe | Your subscriptions, the subscribers of the other, for a game also the bar |
| Buddy: ask, withdraw, accept, decline, end | Both profiles with their buddies and requests |
| Thank, donate | Your points in the bar, the thankers of the post, both profiles |
| Comment, reply, edit, remove, restore, mark, stamp | The comments there in every order, the latest replies |
| Vote, issue, collection, tip | That part of the post |
| Remove a subscriber, leave a studio or club | Your profile and that list |

When the account in the tab turns out to be another one, everything that is not on screen is forgotten and the rest is marked as old.

## Other tabs of the browser

The user asked for this as something nice to have. After a change, and after logging in or out, the tab tells your other GameBanana tabs which data is old. A tab you can see asks for it again at once, the others as soon as you look at them. Only the names of what changed are sent, never the data itself, because GameBanana's own scripts on other pages could read or fake that. TanStack's own add-on for this copies all data and is marked experimental, so it is not used.

## What stays outside

- The background script that reads style files, and the fonts and measured styles of members.
- Telling GameBanana that a notification was seen. It has to be sent even when the click leaves the page.
- What the tab keeps for the next page load: the account for the bar, drafts, and the choice for a style. The account, the number of withheld posts and whether you are staff start from what was kept, so the bar still shows at once.

## Limits

- Opening a page that is still GameBanana's own loads a new page, which empties the memory. This gets rarer with every stage.
- Someone else's change can be up to a minute late when you come back to a page.

## Left to the builder

How keys are named, how the code is divided, and the wording of the code. The numbers one minute and 10 minutes stand in one place.
