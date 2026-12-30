# BetterGBUI, stage 2a: home, games, lists, search and community

## Why

Browsing and downloading is what people do most on GameBanana. Stage 1 put a new bar on top; this stage replaces the pages between that bar and a mod. The guiding idea stays "GameBanana if it were modern": the same functions under the same names, calmer and easier to read.

The look and behaviour were worked out with the user in a clickable mockup, `.mockups/v3`, which exists only on the user's machine. Every page in it was compared with GameBanana's own version, and what moved, changed or was left out is listed under "What changed compared with GameBanana". Where this document is silent, the mockup decides.

## Goals

- Home, the list of games, a game with all its sections and categories, the lists of every section, featured, search and community in our own look.
- Everything those pages can do on GameBanana can still be done, here or one click away.
- Lists can be shared and reopened: the address holds the order and the filters, and Back returns to the same place in the list.

## Non-goals

- The mod page, and reading a community post. They share comments, likes, sharing and following, so they get one design of their own, stage 2b. Until then they open on GameBanana's own page under our bar, where voting and commenting keep working.
- Profiles, studio and club pages, posting and uploading. Those are stage 3.

## What would make this a failure

- Something that could be found or done on these pages before cannot be found any more.
- Adult pictures show without the visitor's consent.
- A page looks finished while a part of it failed to load.

## Approaches considered

1. Our pages at GameBanana's own addresses, such as `/games/6498`, drawn from its data feed. Every link anywhere on the web opens the new page, and without the extension the same address still works.
2. Our pages at addresses of our own, as Settings has. Simple, but every link on framed pages would keep leading to the old pages.
3. Restyling GameBanana's lists in place. Tied to its structure, and it cannot offer the category column or the filters in the address.

Option 1, because it is what "replaces the interface" means and stage 1 already works this way for `/members/settings/{id}`.

## Addresses

| Address | Page |
| --- | --- |
| `/` | Home |
| `/games` | All games |
| `/games/{id}` | A game, on its Mods tab |
| `/{section}/games/{id}` | A game, on the tab of that section |
| `/{section}/cats/{id}` | A category of a section, inside its game |
| `/games/start/{id}`, `/games/rules/{id}` | A game, on Get started |
| `/games/featured/{id}`, `/games/discussions/{id}`, `/collections/games/{id}` | A game, on that tab |
| `/?bgbui=game/{id}/about` | A game, on About, which GameBanana has no address for |
| `/{section}` | Everything of one section in all games |
| `/{section}/featured` | Best of GameBanana, on that section |
| `/search?_sSearchString=…` | Search |
| `/?bgbui=community`, `/discussions`, and the lists of threads, blogs, polls, jams, news, questions, requests, ideas, wikis, initiatives, studios and clubs | Community, on that tab |

Lists keep GameBanana's own names in the address: `_sSort` and `_aFilters[…]`. Any other address, including one with an unknown section, stays framed. A category that belongs to no game is shown without the game around it.

"View original page" opens the same address on GameBanana's own page. For community it opens the homepage, and for About the game's main page.

## The pages

### Home

- "Best of GameBanana": today's twelve picks at one size, today first. "All featured" leads to the rest.
- Games: Trending, Classics and New with 18 games, a field that finds a game while typing, and "All games".
- "From the community": the first five of the spotlight, and "All of the community".
- "Mods and more": the mixed feed in the orders Trending, New and Updated, with "Only games I follow" for members and "Hide games". Hidden games are kept in the browser.
- Guests also see one line that says what GameBanana is, with a link to sign up.

### Games

Four sets: All games in GameBanana's six orders (Most Submissions first), Trending, Classics and New. A search field over all games, and "Add a game".

### A game

- Breadcrumbs, banner, name, number of subscribers, "Subscribe", and "Upload for this game" with GameBanana's groups and "Category missing? Add one".
- Tabs: Mods, then Questions, Requests, Sounds, Tools, Tutorials and WiPs, then "More" with Latest replies, Collections, Featured, the other sections and Exchange, then Get started and About. Sections without entries are left out.
- Counts are the ones GameBanana's feed gives, also where its own list turns out shorter. The user decided this: "we should show what the gamebanana api gives".
- The Mods tab starts with the carousel "Best of" for today up to all time. It turns every 7 seconds. A ring around the pause button fills up until the turn, yellow while it counts and grey while it waits: when paused, when the pointer or keyboard focus is on it, when it is out of view or the tab is hidden. It starts paused for visitors who asked for less motion.
- The list: Trending, New, Updated, Most liked, Most downloaded and Most viewed, each only where the section offers it. "Mods only" is on at first; off gives GameBanana's mix of everything.
- Trending exists only for a whole section of a game without filters. GameBanana cannot rank a category or a filtered list, so there the list starts with New.
- Filters are built from what GameBanana says the section offers (`{Model}/ListFilterConfig`), so new ones appear by themselves.
- Categories in a column on the left, up to three levels deep, by name or count, with "Find a category" and "Show empty". On a phone they are select fields. A category page has a small "Report this category".
- Get started: welcome text, essential guides, mod managers and the rules. About: the game's own community spotlight, details, managers and studios.

### Section lists, featured and search

- A section list works like the list of a game, with the game of each entry shown.
- Featured: today's picks, then everything featured per section, latest featured first, with the other orders and filters of that section.
- Search: one row with the term, "Any section", "Any game", Search and Options (order, and which fields to look in). Below it the sections with their number of results, then the results. "Any" shows matching games in a row of their own first. Searching within one game offers "Search in all games".
- The search field in the bar gets a search button.

### Community

Tabs: Spotlight, Latest replies, Threads, Blogs, Polls, Jams, News, Studios, Clubs, and the smaller ones under "More". Latest replies can be narrowed to one section, with the choices GameBanana offers.

## Shared rules

- **Tiles** for things with a picture that matters: picture, name, category or game, author, likes, views, comments and the most recent date. **Lines** for text sections and sounds.
- **Sensitive content.** Anything GameBanana marks as something else than `show` is covered with GameBanana's pixelated copy or without a picture. A click uncovers it. The real picture is not requested before that. GameBanana's mark already follows the member's own content settings.
- **Sounds** play in the list, one at a time.
- **More loads while scrolling**, one page at a time, and says so when it ends. After every three pages it waits for a click on "Show more", so that the footer can be reached. When a page fails, the list keeps what it has and offers "Try again".
- **Artwork.** The game's wide artwork lies dimmed behind the title and fades out into the page, on game pages and when searching within a game. Home takes the artwork of one of the games in today's picks, another one on every visit. No artwork means a plain page. Text on it keeps a contrast of at least 4.5 to 1. The user saw it behind the whole page too and rejected that.
- **Text by others** is shown as text. Where formatting matters (welcome text and rules) only plain formatting and links to web addresses pass.
- A part that fails says so where it would have been. Only when the main part of the first page fails does GameBanana's own page open, as in stage 1.

## Changes to the account

Only "Subscribe" and its reverse on a game, with the requests of GameBanana's own button: `POST Game/{id}/Subscription/Add` and `DELETE Subscription/{id}`. Guests are sent to the login page. Everything else opens GameBanana's own page.

## What changed compared with GameBanana

| On GameBanana | Here |
| --- | --- |
| Picks on home: one large, eleven small | All twelve at one size |
| The one-line text over a pick on home | Left out, it is on the mod's own page |
| "Ripe" | "Trending", because "Ripe" does not explain itself |
| "Advanced Filters" on home, which only hides games | "Hide games" |
| Picture of the author on tiles | The name in words |
| Both dates on a tile | The most recent one, both when pointing at it |
| Mixed list on a game | Mods first, the mix behind "Mods only" |
| "Main", "Sections" and "Rules" tabs | The Mods tab, the section tabs, and part of Get started |
| Category column on the right, empty ones shown | On the left, empty ones hidden at first |
| "Studio Releases" | In Filters, as Release Type |
| Questions and threads as pictures of their first words | Lines |
| Volume and position on every sound | On the sound that plays |
| Category Tree page | The tabs and the column, which searches all levels |
| Games: newest first | Most submissions first |
| Games: name starts with, ends with, equals | Left out, typing finds the game |
| Admin tab of a game | On the original page, for now |

## Where the pages differ from the mockup

The user chose these, so they are not mistakes:

- Spotlight posts, on home and Community, have no first lines, votes, comments or age. GameBanana's list does not include them, and each post would need its own request.
- The tabs of Community and Best of GameBanana, and Latest replies, Collections and Featured under "More" of a game, have no numbers. Each number would need its own request.
- Get started has no Discord button. The link is in the welcome text, as the game's managers wrote it.

## Data

`docs/gamebanana-data.md` lists the requests and what is known about them.

## Testing

- Unit tests for the addresses, for reading GameBanana's records (missing and unexpected fields included) and for the list requests.
- Browser tests on made-up data: each page, order, filter, category level, endless loading, Back, sensitive content, a failing part, and guest against member.
- The Firefox set gets one page of this stage.
- `scripts/check-live.mjs` also checks the requests of this stage on the live site, as a guest.
- Pictures of the built pages next to the mockup at three widths.

## Left to the builder

How the code is divided, exact spacing, and the wording of short notices.
