# GameBanana's navigation and where it goes in BetterGBUI

Everything in GameBanana's top bar, account icons, hamburger menu and footer, read from the live site on 2026-12-30 with a normal member account and as a guest. `{id}` is the member's own number. The 66 items of the Settings panel are in `gamebanana-settings.md`; its 67th link is the Control Center page itself.

## Top bar

| GameBanana | Path | New place |
| --- | --- | --- |
| Logo | `/` | Logo |
| Followed games, each with its own links | `/games/{game}`, `/add?gameid={game}`, `/games/cattree/{game}`, and one `/{section}/games/{game}` for each entry of `Game/{game}/NonEmptySections` | Game icons, and My games where each game can be opened to show its sections |
| Order of subscribed games, Manage subscriptions, All games | `/members/settings/subbedgameorder/{id}`, `/members/network/subscriptions/{id}?selectedTab=3`, `/games` | My games |
| Search | `/search?_sSearchString=` | Search |
| Version | `/blogs/{latest}` | All pages, "What's new" |
| Points | `/members/logs/pointslog/{id}` | Avatar menu header |
| Log in, Signup | `/members/account/login`, `/members/account/signup` | Bar, guests only |

## Account icons

| GameBanana | Links | New place |
| --- | --- | --- |
| Notifications | Each notification, and marking one or all of them as seen | Bell |
| Personal | Profile, Identity, Unlocks, Apps, Control Center, Subscriptions, Subscribers, Logout | Avatar menu, Settings, My activity, People |
| Personal: own shortcuts | Links the member made themselves, an unlockable extra | Avatar menu, "Your shortcuts" |
| Buddies | `/members/network/buddies/{id}`, and open requests at `?selectedTab=1` | People, with the number of open requests |
| Submissions | One link per type with a count, Sublog, Collections, Contributions, Bitpit, Stamps (each at `/members/submissions/{name}/{id}`), GM Apps | My uploads. GM Apps is under Account status |
| Activity | `/activity` | Bell, "Activity feed" |
| Reminders | `/members/reminders/{id}` | Bell |
| Medals | `/members/stats/medals/{id}`, `/members/stats/medalprogress/{id}`, medal library `/wikis/1950`, medal perks `/wikis/1997` | My activity. The library and perks are in All pages, "Activity logs" |
| Messages | Conversations, `/members/messages/{id}`, `/members/submissions/posts/{id}`, `/pms` | Messages. Conversations can only be read, answered and started inside this menu, so ours opens the original page for them |
| Stats | `/members/stats/overview/{id}`, `/members/logs/pointslog/{id}`, `/members/public/logs/points` | My activity. The public log is in All pages |
| Installers | About 70 mod managers, and the Installers Wiki `/wikis/1999` | All pages, "Mod managers" |
| NavOptions | `/members/settings/navoptions/{id}` | Settings, Site appearance |
| Settings | 67 links | Settings and the account views |
| Manage, Admin | Staff only, contents unknown | Avatar menu, "Staff tools" |

## Hamburger menu

All of it is in All pages. Links marked with * are in Browse too.

| Group in All pages | Links |
| --- | --- |
| Content | Mods* `/mods`, Games* `/games`, Apps `/apps`, Generators `/generators`, Models `/models`, Reviews `/reviews` |
| Community | Discussions `/discussions`, Ideas `/ideas`, Wikis `/wikis`, Clubs `/clubs`, Studios `/studios`, Bugs `/bugs`, Initiatives `/initiatives`, Status Updates `/statusupdates` |
| Members | All Members `/members`, Online `/members/public/online`, Honorary `/members/public/honorary`, Portfolio `/members/public/portfolio` |
| Leaderboards | Under `/members/public/leaderboards/`: `donors`, `donees`, `exemplifications`, `submitters`, `subscribers`, `thankers`, `thanked` |
| Activity logs | `/members/public/logs/awards`, `/medals`, `/members/public/logs/points`, `/members/public/logs/unlocks` |
| GameBanana | Ripe `/ripe`, Checkpoint `https://checkpoint.cc`, version `/blogs/{latest}` |

Add (`/add`) is the Upload button, and in All pages for guests, who do not get that button. It opens our own page where a new post starts. From there a mod goes to our own form, and every other kind to that of GameBanana. `/mods` is not in GameBanana's own menu; we add it because browsing mods is the main thing people do.

Browse also has Best of GameBanana (`/mods/featured`) and Community, whose tabs hold discussions, threads, blogs, polls, jams, news, studios, clubs, questions, requests, ideas, wikis and initiatives. What the pages for browsing changed is in the table of `superpowers/specs/2026-12-30-browsing-pages-design.md`, and the data behind them in `gamebanana-data.md`. The same for mods and other posts is in `superpowers/specs/2026-12-30-post-pages-design.md`. Members and their lists are in `superpowers/specs/2026-12-31-member-profiles-design.md`, and studios and clubs in `superpowers/specs/2027-01-01-studios-and-clubs-design.md`.

Studio ranks `/studios/ranks`, Studio awards `/studios/logs/awards` and Open positions `/studios/all-open-positions` are beside the list of studios in Community, and in All pages.

## Footer

Also in All pages, and below every page of ours except All pages. Our footer leaves out logging in and signing up, which are in the bar. GameBanana's own footer stays visible on pages we have not rebuilt.

| Group in All pages | Links |
| --- | --- |
| Help | About `/wikis/1931`, FAQ `/wikis/1890`, Contact `/wikis/16`, Feedback `/ideas/add`, Report a bug `/bugs/add` |
| Rules and policies | Site Rules `/rules`, Terms of Service `/wikis/334`, Privacy Policy `/wikis/1873`, DMCA Policy `/wikis/677`, Sexual Harassment `/wikis/2097`, Age Restrictions `/wikis/2036`, Do Not Sell My Personal Information (opens the original homepage at `#ccpa-optout`, because GameBanana's own page has to handle it) |
| Network | BananaExchange `/exchange`, Fileservers `/fileservers`, gbAPI, old gbAPI, genr8rs, banana.org |
| Follow GameBanana | Discord, Steam, Bluesky, Twitter, YouTube, Facebook |

## Data behind it

All paths are under `https://gamebanana.com/apiv13/` and use the visitor's own login.

| Request | What we use from it |
| --- | --- |
| `Member/UiConfig?_sUrl={path}` | `_bIsLoggedIn`, `_idMemberRow`, `_sAvatarUrl`, `_aSubscribedGames`, `_aTrendingGames`, `_aNavOptions._aSubscribedGameRowIdsOrdering`, `_aPointDetails._nPoints`, `_aLatestSystemUpdate`, `_aNavigator` (`_bHasUnseenNotifications`, `_bHasUnseenActivities`, and `_bHasUnseenDms` when there are new messages) |
| `Member/PersonalNotifications?_nPage=` | `_aRecords[]` with `_aFocus` (name, link, picture, `_sInitialVisibility`), `_bIsSeen`, `_aRowIds` and `_aNotifications[]` with `_sSentence` (HTML), `_tsDate`, `_iPoints` and `_aLinks` (names by address, or an empty list). `_aMetadata._bIsComplete` marks the last page |
| `DirectMessages` | `_aRecords[]` with `_idRow`, `_sSubject`, `_bIsSeen`, `_tsLastReply` and `_aParticipants[]` (`_sName`, `_sAvatarUrl`). Read from GameBanana's script, because the test account had none |
| `Member/Reminders/Summary` | `_nWithheldSubmissions`, for Account status in the avatar menu. Not for Reminders, whose page can say "No reminders!" while this is 1 |
| `Member/{id}/Reminders` | How many `_aWithheldSubmissions` has, for the number at Reminders. On 2027-01-01 it answered with nothing at all |
| `Member/BuddyOverview` | `_aMetadata._nTotalBuddyCount` and `_aMetadata._nPendingRequestsCount` |
| `Member/Navigator/Personal` | `_sUsername`, `_sProfileUrl`, and `_sShortcuts` (HTML) for members who have that extra |
| `Member/Navigator/Submissions` | `_aSubmissionLinks` by type with `_sPluralTitle`, `_sUrl`, `_nSubmissionCount`, the same fields in `_aSubcontentSubmissionLinks` and `_aCategorySubmissionLinks`, and `_nCollectionsCount` |
| `Member/Navigator/Installers` | `_aModManagers` with `_sInstallerName`, `_sInstallerUrl`, `_sIconUrl`, `_aGameRowIds` |
| `Member/Navigator/Manage`, `Member/Navigator/Admin` | `_sErrorCode` for normal members |
| `Member/{id}/SettingsPortal` | `_aCategories` by group name, each a list with `_sTitle`, `_sDescription`, `_sUrl`, and sometimes `_nCount` |
| `Game/{game}/NonEmptySections` | A list of model names, such as `Mod` and `Tutorial`. Their titles and paths are in GameBanana's `common.js` |
| `Util/Search/Suggestions?_sSearchString=` | Up to ten words or phrases |

Marking as seen. The first two are sent by GameBanana's own script the first time the mouse enters the icon, the last two when their button is clicked:

- Messages: `PATCH Member/Navigator/MarkAsSeen` with `_sPane: "Messages"`.
- Activity: `PATCH Member/Activity/MarkAsSeen`.
- One notification: `PATCH Member/PersonalNotifications/MarkAsSeen` with its `_aRowIds`.
- All notifications: `PATCH Member/PersonalNotifications/MarkAllAsSeen`.

`Member/UiConfig` answers guests with `cache-control: public, max-age=600` and members with `no-store`. A request that may use the browser's cache can therefore still say "guest" for ten minutes after logging in, so ours never use it.
