# The data behind the browsing pages

All paths are under `https://gamebanana.com/apiv13/`. Checked as a guest on 2026-12-30. Requests of the top bar and the account are in `gamebanana-navigation.md`.

## Lists

| Request | Gives |
| --- | --- |
| `{Model}/Index?_nPerpage=15&_nPage=` | Entries of one section, in all games. Takes `_sSort` and `_aFilters[…]`, up to 50 per page |
| `{Model}/ListFilterConfig` | The orders and filters that section offers: `_aSorts`, `_aFilters` with `_sType` (`hidden`, `name`, `bool`, `select`) |
| `Game/{id}/Subfeed?_sSort=default\|new\|updated&_nPage=` | Everything of a game in GameBanana's own order. `_csvModelInclusions=Mod` for one section, `_sName` for text in the title. No other filters, always 15 per page |
| `Util/Homepage/Submissions?_sSort=default\|new\|updated&_nPage=&_nPerpage=15` | The feed of the homepage. `_bFilterBySubscribedGames=true` for followed games, `_csvGameRowIdExclusions=1,2` leaves games out |
| `Util/List/Featured?_nPage=` | Everything ever featured, latest first, with `_sModelName` or `_idGameRow`. `_sSort` is ignored. The most liked are in `{Model}/Index` with `_aFilters[Generic_WasFeatured]=true` |
| `Util/Generic/Discussions?_nPage=&_nPerpage=10` | Latest replies as pairs of `_aSubmission` and `_aPost`, with `_sModelName` and `_idGameRow` |
| `Util/Search/Results?_sSearchString=&_sOrder=&_csvFields=&_nPage=` | Search, with `_sModelName` and `_idGameRow`. Needs two letters. `_sOrder` is `best_match`, `popularity`, `date` or `udate`. `_aMetadata._aSectionMatchCounts` has the number of results per section, only without `_sModelName`. `_nRecordCount` stops at about 1,000 |

Lists answer with `_aRecords` and `_aMetadata` (`_nRecordCount`, `_nPerpage`, `_bIsComplete`).

- `_aFilters[Generic_Name]` needs an operator: `contains,`, `equals,`, `starts_with,` or `ends_with,` before the text. The text ends at a comma. In all but `equals`, `_` is any one character and `%` any number, so `_` can stand in for a comma. `_sName` of a `Subfeed` takes a comma as it is.
- `Generic_WasFeatured` and the other yes or no filters only take `true`.
- `Generic_LatestUpdated` leaves out entries that were never updated.
- A category filter includes everything below that category.

## Games

| Request | Gives |
| --- | --- |
| `Game/{id}/ProfilePage` | Name, banner, `_nSubscriberCount`, `_aSections` with counts and addresses, `_aModRootCategories`, `_aModInstallers`, `_aManagers`, `_sWelcomeMessage`. For members also `_bAccessorIsSubscribed` and `_idAccessorSubscriptionRow` |
| `Game/{id}/TopSubs` | The carousel: three entries for each `_sPeriod` (`today`, `week`, `month`, `3month`, `6month`, `year`, `alltime`) |
| `Game/{id}/GetStartedPage`, `Game/{id}/Rules`, `Game/{id}/CommunitySpotlight` | The parts of Get started and About |
| `{Model}/Categories?_idGameRow=\|_idCategoryRow=&_sSort=a_to_z\|count&_bShowEmpty=` | Categories, one level at a time. `_sSort` is required |
| `{Model}Category/{id}/ProfilePage` | A category's name, text and game. It does not say which category it is part of |
| `Member/UiConfig?_sUrl=/games/{id}` | `_aGame._sBackgroundUrl`, the wide artwork. Small games have none |
| `Util/Homepage/TopGames` | Trending, Classics and New, with `_aModCounts` |
| `Util/Game/NameMatch?_sName=` | Up to five games per page for a name or an abbreviation |
| `Util/Homepage/Features`, `Util/Homepage/CommunitySpotlight` | The twelve picks, and the spotlight with studios and clubs |

The counts do not always agree. For Super Smash Bros. Ultimate `TopGames` counts 33,285 mods, while the list holds 17,101. We show what the feed gives.

## Following a game

GameBanana's own button sends `POST Game/{id}/Subscription/Add`, or `DELETE Subscription/{_idAccessorSubscriptionRow}` when the game is already followed. It copies the answer over the game's data, so the answer has the new `_bAccessorIsSubscribed` and `_idAccessorSubscriptionRow`.

## Pictures and sensitive content

- `_aPreviewContent.screenshot` has `_sBaseUrl` and the file names `_sFile220`, `_sFile530` and `_sFile`, not always all of them. Text sections often have only `_sFile220`.
- `_sFile220Sfw` is a pixelated copy, for sensitive entries.
- `_aPreviewContent.audio._sUrl` is the sample of a sound. `_aPreviewContent.identity` has the banner and icon of games, studios and clubs.
- `_sInitialVisibility` is `show`, `warn` or `hide`. GameBanana covers `warn` and `hide`. The spotlight leaves it out for jams, studios and clubs, and GameBanana shows those.
