# BetterGBUI, first stage: top bar and Settings

## Why

GameBanana is cluttered, hard to understand and full of links. It took the user a very long time to find Settings: you have to hover an unlabelled icon in the top right and then pick "Control Center", while a second icon opens a panel with 67 links. The full project replaces GameBanana's interface with a simpler, modern one without losing features. The guiding idea, in the user's words: "GameBanana if it were modern".

It is for people who browse and download mods first, and creators must be able to do everything they can do today.

## Stages

Each stage gets its own design. This document covers stage 1 and the foundation the others build on.

1. The new top bar on every page, and one Settings page with the pages around it.
2. Home, game pages, mod lists, search and mod pages.
3. Profiles, posting and uploading.
4. The settings forms and the other account pages, in our own look instead of GameBanana's page with our sections beside it. The user asked for this; its place in the order is still open.

## Goals of this stage

- Settings is easy to find and every setting is easy to find within it.
- Everything in GameBanana's own top bar, account icons, hamburger menu and Settings panel can still be reached.
- Pages we have not rebuilt keep working under the new top bar.
- Works in current Firefox and in Chrome and other Chromium browsers, on desktop. The user's own browser is Helium, which is Chromium-based.

## Non-goals of this stage

- Rebuilding browsing, mod, profile or upload pages. They keep GameBanana's own look below our bar.
- Rebuilding settings forms. Entries open GameBanana's own forms until stage 4.
- Restyling GameBanana's content to match ours.
- Translating our interface. It is in English.
- Publishing to the browser stores, and signing for Firefox. The user loads the built extension by hand: once in Helium, where it stays, and as a temporary add-on in Firefox.
- Firefox for Android. Narrow windows on desktop do have to work.
- A light theme.

## What would make this a failure

- Someone can no longer reach something they could reach before.
- A GameBanana change leaves the user with a blank or unusable page.
- The new menu becomes another wall of links.

## Approaches considered

1. Build on top of the original: let GameBanana load, hide its content and draw ours in its place. "View original" is instant and ads might survive, but the browser does the work of both pages.
2. Stop the original and replace it, close to how OldTwitter works. Fastest and cleanest. Ads disappear on rebuilt pages, and going back to the original needs a reload.
3. Restyle the original with styling and by moving parts around. Quick to start, but tied to GameBanana's structure and easily broken by it.

The user picked option 2 as "the best and easiest", and does not mind ads disappearing.

A throwaway extension tested it on 2026-12-30, as a guest. In both Chromium and Firefox, stopping `/mods` left nothing of the original page. Our script starts before any of the page exists. The mod list from GameBanana's data feed was on the page 119 ms after our script started in Chromium and 40 ms in Firefox. Hiding GameBanana's bars on the login page also worked in both, and the login form stayed usable.

## How pages are handled

Every GameBanana page is in one of three modes, decided before the page draws anything.

| Mode | When | What happens |
| --- | --- | --- |
| Replaced | Our own views, and `/members/settings/{id}` | Stop the original page, draw ours from the data feed |
| Framed | Every other page | The original page runs, its top bar and account icons are hidden, our bar sits on top |
| Original | The user chose "View original page", or a replaced page failed | GameBanana untouched, plus a small "Back to BetterGBUI" button |

Our own views live at `https://gamebanana.com/?bgbui=<view>`, for example `?bgbui=settings/privacy`. This works for guests too, and without the extension the link simply opens the homepage. Opening `/members/settings/{id}` shows our Settings page. Moving between our views does not reload the page, and Back and Forward work.

"View original page" applies to the current tab until the user goes back. On one of our own views it opens the closest GameBanana page: Control Center for Settings and the account views, the homepage for All pages.

### When something goes wrong

- A replaced page that throws an error, gets a failed or unexpected response, or has no data after 10 seconds opens the original for that one page load, with a short notice that BetterGBUI could not show it. It must not loop.
- A logged-out visitor who opens an account view gets GameBanana's login page.
- On a framed page, if our bar is not on the page within 3 seconds of the document being ready, GameBanana's own bars become visible again.
- A page without GameBanana's normal structure, such as a Cloudflare check, is left completely alone.
- If one menu cannot load its data, that menu says so and links to the matching GameBanana page. The rest of the bar keeps working.

## Top bar

`docs/gamebanana-navigation.md` lists every link in GameBanana's own bars, menu and footer with its new place, and the data requests behind them. It is the checklist for "nothing gets lost".

All menus open on click, never on hover. They work with the keyboard, close with Escape and return focus to their button.

```
[GameBanana] [Browse v] [Search...            ] [game icons] [My games v] [Upload] [bell] [messages] [avatar v]
```

| Item | Contents |
| --- | --- |
| Logo | Homepage |
| Browse | Mods, Games, Discussions, Ideas, Wikis, Clubs, Studios, Members, then "All pages" |
| Search | GameBanana's suggested search words while typing. Enter or a suggestion opens `/search?_sSearchString=...` |
| Game icons | Up to five followed games in the user's own order. Hidden on narrow screens |
| My games | All followed games, and "Order of your games". A game opens to show its sections, as in GameBanana's own menu. The sections are fetched when it is opened |
| Upload | A plain button to `/add`, where GameBanana asks for the game and the type |
| Bell | Notifications, "Reminders" and "Activity feed", with a dot when there is something new |
| Messages | Recent messages, then Profile messages, Posts and Legacy PMs |
| Avatar | Name and points at the top, linking to the points stats, then the list below |

The avatar menu holds: Your profile, My uploads, My activity, People, Account status, a line, Settings, View original page, a line, Log out. Members who made their own shortcuts (an unlockable extra on GameBanana) see them there too, under "Your shortcuts". Staff also get "Staff tools". GameBanana's Manage and Admin menus return an error for normal members, so that is how staff are recognised. Nobody on the project can see those menus, so for now "Staff tools" opens the original page.

A withheld submission puts a warning dot on the avatar and the number next to Account status.

Guests see Browse, Search, trending games instead of followed games, Log in, Sign up and View original page.

Opening the messages menu marks messages as seen, and using "Activity feed" does the same for activity, as GameBanana's own icons do when you point at them. Notifications are only marked as seen when the user presses "New" on one or "Mark all as seen". Opening a notification does not mark it. These are the only changes to the account that our own code makes in this stage.

### All pages

One view with everything from GameBanana's hamburger menu and footer, grouped and searchable, so Browse can stay short. The groups and links are in `docs/gamebanana-navigation.md`. Mod managers come from GameBanana's own list and only show once that group is opened, because there are about 70.

## Settings and the account views

`docs/gamebanana-settings.md` lists all 66 items with their paths. The new names, descriptions, groups and order are in `2026-12-30-settings-names.js` next to this document, taken from the approved mockup. The lists below use GameBanana's own names.

Settings has five sections:

- Account and security (10): Identity, Login, Change Password, 2FA, Trusted Devices, Email Log, Apps, Ripe, Exchange, Scrubber. Scrubber is shown last as "Delete account".
- Privacy and content (3): Content Filtering, Visibility, Blocker.
- Site appearance (5): NavOptions, Subscribed Games Order, Translation, Browsing Uberstyle, Shortcuts.
- Your profile (15), in two groups. Shown on your profile: Bio, Contacts, PC Specs, Gaming Devices, Software Kit, Communities, Staff Profile. Layout and style: Profile WYSIWYG Editor, Profile Template, Uberstyle, Online Status, SubjectShaper, Cooltip, CubeAtar, Unlocks.
- Creating (3): Donation Methods, Default License, GSA.

The other 30 items live elsewhere:

- My activity (17), in four groups. Following and installing: Subscriptions, Remote Installs. Submissions: Liked, Thanked, Featured. Community: Solved Questions, Voted Polls, Rated Ideas, Contributed Bounties, Awarded Bounties, Participated Contests. Points and medals: Overview, Points, Points Log, Stamps Log, Medal Gallery, Medal Progress.
- People (4): Buddies, Subscribers, Studios, Clubs.
- Account status (6): Withholds, Freezes, Gags, Bleeps, Support Tickets, GM Apps.
- My uploads (1): Sublog. This view also shows the user's submission types with their counts, Collections, Contributions, Bitpit and Stamps, from GameBanana's Submissions menu.
- Bell (1): Reminders. Avatar menu (1): Logout.

Rules:

- Every item has a plain name and a one-line description. GameBanana's own name stays findable.
- "Find a setting" searches all 66 items by new name, old name, description and place, and each result says where it lives.
- The list is read from GameBanana each time (`/apiv13/Member/{id}/SettingsPortal`). Items are recognised by their path, not their title, because titles may be translated.
- An item we do not know appears under "Other" in Settings with GameBanana's own name and description. An item GameBanana no longer returns is not shown.
- Counts GameBanana provides, such as withheld submissions, are shown next to the item.

Choosing an item opens GameBanana's own page in framed mode. Pages that belong to Settings also get our list of sections beside them and a link back, so it still feels like one Settings area. The original form itself is untouched and saves the way it always did.

NavOptions also controls GameBanana's own top bar and account icons, which we hide. Above that form we show one line saying that those options only affect the original pages. The options for page width and lists keep working on framed pages.

## Look

The approved style is `.mockups/v2`, which exists only on the user's machine and is outside git. The user approved it as the general style, not as the final layout.

- Near-black neutral greys (`#1a1a1a` background, `#252525` raised, `#353535` lines), light text (`#ededed`, `#a6a6a6` for secondary text), and one banana-yellow accent (`#f7ce3e`).
- Geist, shipped with the extension. No fonts or other files from outside services.
- Rows with thin lines rather than cards. 6px corners.
- No glows, gradients or decorative animation.
- Usable from phone width up, with visible keyboard focus and readable contrast. On phones the bar scrolls away with the page.
- GameBanana's styling and ours must not affect each other.

## Data, privacy and permissions

- Access to `https://gamebanana.com/*` only.
- No analytics, and nothing is sent anywhere except GameBanana.
- One request, `Member/UiConfig`, feeds the bar on each page. Menus fetch their own data when they are opened, and the withheld count is refreshed at most once every five minutes.
- The user's GameBanana data is kept only in the current tab, to draw the bar quickly on the next page. It is cleared on logout.

## Technology

TypeScript, Vue for the interface, and WXT to build the Firefox and Chrome versions from one codebase. These were proposed to the user, who raised no objection. The licence is GPL-3.0.

## Testing

- Unit tests for choosing the page mode, for recognising settings items (including unknown and missing ones) and for the settings search.
- Browser tests against saved, made-up responses, so they need no account: every menu, every view, all 66 items and every link in the navigation inventory reachable, and each case under "When something goes wrong".
- The browser tests run in Chromium. Firefox gets a smaller set covering the three modes.
- A separate check, run by hand as a guest, that the live site still has the structure and data we rely on.
- Tests never use a real account and never send changes to GameBanana.

## Risks

- GameBanana's data feed is not a promised interface and can change. The fallback to the original page is what protects users.
- In Firefox, a stopped page counts as complete, but its "load" event never fires. The tab does not keep showing a spinner: Firefox no longer marked the tab as loading about 60 ms after our Settings and All pages views opened. This was measured without a visible window and on the made-up site.
- Stopping the page while logged in works in Chromium on the real site. In Firefox it was only tested on the made-up site, where the login cookie goes along with our requests.
- GameBanana has no separate page for a conversation, it only exists inside the menu we hide. Until we build our own, opening a conversation or "New message" shows the original page.

## Left to the builder

- How the code is divided, how styling is isolated, and exact spacing.
- The wording of short notices, as long as they say what happened and what to do.
- The text of each notification, following what GameBanana's own menu shows.
