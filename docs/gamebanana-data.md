# The data behind the browsing, post, profile, studio and club pages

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

The counts do not always agree. For Super Smash Bros. Ultimate `TopGames` counts 33,285 mods, while the list holds 17,101. The number of mods shown for a game is the one of `TopGames`. A game that is not in there gets the sum of its categories.

GameBanana does not rank collections: `Game/{id}/Subfeed` for `Collection` is empty, so that list starts with the newest.

Names are not always HTML, some have a `<` of their own.

## Following a game

GameBanana's own button sends `POST Game/{id}/Subscription/Add`, or `DELETE Subscription/{_idAccessorSubscriptionRow}` when the game is already followed. It copies the answer over the game's data, so the answer has the new `_bAccessorIsSubscribed` and `_idAccessorSubscriptionRow`.

## Pictures and sensitive content

- `_aPreviewContent.screenshot` has `_sBaseUrl` and the file names `_sFile220`, `_sFile530` and `_sFile`, not always all of them. Text sections often have only `_sFile220`.
- In `_aPreviewContent.screenshots` of a post's page only the first picture has `_sFile220` and `_sFile530`. The others have only `_sFile100` and `_sFile`, and the addresses of the missing sizes give a 404.
- `_sFile220Sfw` is a pixelated copy, for sensitive entries.
- `_aPreviewContent.audio._sUrl` is the sample of a sound. `_aPreviewContent.identity` has the banner and icon of games, studios and clubs.
- `_sInitialVisibility` is `show`, `warn` or `hide`. GameBanana covers `warn` and `hide`. The spotlight leaves it out for jams, studios and clubs, and GameBanana shows those.

## Posts

A post is anything with its own page: a mod, a sound, a question, a jam and so on. `{Model}` is GameBanana's name for the kind, such as `Mod`, `Wip`, `Tutorial` or `Thread`.

| Request | Gives |
| --- | --- |
| `{Model}/{id}/ProfilePage` | The whole page except the lists below. Which fields it has depends on the kind and on the post |
| `{Model}/{id}/Config` | `_aAccess`: what this visitor may do with the post |
| `{Model}/{id}/DownloadPage` | How to install it, and the mod managers of the game |
| `File/{id}` | `_aArchiveFileTree`: what is inside a file |
| `{Model}/{id}/Posts?_sSort=popular\|newest&_nPage=` | Comments. `Post/{id}/Posts` gives the replies to one |
| `Post/{id}/Stamps` | The stamps of a comment with who placed them |
| `Util/Config/Stamps`, `Post/{id}/AccessorStamps` | Every stamp there is, and the ones this visitor can place |
| `{Model}/{id}/Updates`, `/Todos`, `/Issues` | Updates, todos and issues. The post itself does not say how many issues there are. `Todos` takes `_bIsComplete=false`. An author can turn issues off, which only `/Issues` says, with the error `ISSUES_DISABLED` |
| `{Model}/{id}/Files` | The files, also archived ones. Only for `Mod`, `Tool`, `Wip`, `Sound`, `Spray` and `Model`, other kinds give a page with an error in HTML |
| `Project/{id}/Wips`, `Project/{id}/FinishedWorks`, `Jam/{id}/Entries` | The works that belong to a project or a jam |
| `{Model}/{id}/AccessorCollections` | The visitor's own collections, for "Collect" |
| `DirectMessage/RecipientSearch?_sUsername=&_bMinimalResponse=true` | Members by name, for mentions |

- `_iPinLevel` of a comment is 4 for staff, 3 when the author pinned it, 2 for the best answer and 1 for a good example.
- A removed comment stays in the list without its text only when it has replies.
- GameBanana translates only comments (`POST Post/{id}/Translation`), not the text of a post.
- An answer to a change has only the fields that changed.

What members do on these pages. Everything here can be seen by others or changes the account, so never send one while testing without the developer's yes:

| Action | Request |
| --- | --- |
| Like | `POST` or `DELETE {Model}/{id}/Like` |
| Subscribe | `POST {Model}/{id}/Subscription/Add`, `DELETE Subscription/{row}` |
| Thank | `POST {Model}/{id}/Thank/Add` with `_nPointsToDonate` |
| Buddy | `POST` or `DELETE Member/Buddy/{id}/Request`, `DELETE Member/Buddy/{id}` |
| Vote | `POST`, `PATCH` or `DELETE {Model}/{id}/Rating` with `_iRating`, for a poll `Poll/{id}/Vote` with `_iChoice`. `_bIsAnonymous` hides who it was |
| Tips for the owner | `GET {Model}/{id}/Tips`, `PATCH Tip/{id}/Toggle`, `DELETE Tip/{id}` |
| Collect | `POST {Model}/{id}/AddToCollection`, `DELETE {Model}/{id}/RemoveFromCollection`, `POST Collection/Add` |
| Comment, reply | `POST {Model}/{id}/Post/Add`, `POST Post/{id}` |
| Change, remove, restore a comment | `PATCH Post/{id}`, `DELETE Post/{id}`, `PATCH Post/{id}/Untrash`. All three want the comment back as GameBanana gave it |
| Stamp | `PATCH Post/{id}/Stamp` with every stamp of this visitor in `_aStampIds` |
| Picture in a comment | `POST Post/ImageUpload` as a form |
| Issue | `POST {Model}/{id}/Issue/Add`, `PATCH Issue/{id}` |
| Post or change an update | `POST {Model}/{id}/Update`, `PATCH Update/{row}` with `_sName`, `_sVersion`, `_sText`, `_aChangeLog`, `_aFileRowIds` and `_bIsSignificant` |
| Delete an update | There is no request, only GameBanana's page `/updates/admin/trash/{row}` |
| Add or change a todo | `POST {Model}/{id}/Todo/Add`, `PATCH Todo/{row}` with `_sText`, `_nPriority` 1 to 3, `_nCompletion`, and with Todos+ `_dsDeadline`, `_sColor` and `_bIsSticky` |
| Tick or delete a todo | `PATCH Todo/{row}/Toggle`, `DELETE Todo/{row}` |

## Updates and todos

Checked on 2027-01-01 with GameBanana's public answers and its own scripts.

- An update has `_aChangeLog` as a list of `{text, cat}`, and `_aAccess.Update_Edit` and `Update_Trash`.
- A todo has `_nPriority` as text, such as `"2"`, its name in `_sPriority`, and `_aAccess.Todo_Edit` and `Todo_Trash`.
- A change sends the whole record back as GameBanana gave it, with only the changed parts replaced, as GameBanana's own page does.
- GameBanana's page puts `_sText` of a todo in its field as it is, and lays the answer of `Toggle` over the record.

## Owners and withheld posts

- `{Model}/{id}/Config` has `_aAccess` with what the visitor may do, such as `Update_Add`, `Todo_Add`, `Bounty_Award`, `Bounty_Boost`, `WithholdReview_Add` and `WithholdPost_ListRecords`. `_bAccessorIsSubmitter` marks the owner.
- `_aWithholdNotice` has `_sType` (`softhold` is harder to find, `hardhold` is hidden from others), `_aWithholder`, `_sNotes`, `_bIsInReview`, `_bHasFailedReview` and `_aRulesViolated`, where `_bIsAddressed` marks what is fixed.
- The withhold page reads `{Model}/{id}/WithholdInfo` and `{Model}/{id}/WithholdPosts`, the conversation with the moderators. It asks for its permission with `PATCH {Model}/{id}/Withhold?info`, so it stays empty in the `browser` tools, whose guard blocks that.
- `_bIsOwnedByAccessor` marks the visitor's own posts in lists.
- Analytics exist only for posts where they were turned on, and count from that moment. Turning them on is a setting of each post, "Analytics" in the part "Settings" of the edit form, and off by default. It needs the unlock `analytics`, which costs 2,000 points or comes with Ripe; `_aEnabledUnlocks` of `Member/UiConfig` has it then. Nearly all kinds of posts have the setting, site bugs do not.
- `{Model}/{id}/AnalyticsPage?_akPeriod=last_7_days` answers `ANALYTICS_DISABLED` when they are off, with or without the unlock, and `ANALYTICS_NOT_RECORDED` when there are no numbers yet.
- Links cannot open the part "Settings" of the edit form, its parts are hidden until someone clicks them.

## Member profiles

Checked on 2026-12-31. `{id}` is the member.

| Request | Gives |
| --- | --- |
| `Member/{id}/ProfilePage` | The whole overview except the lists below. `_aProfileModules` has the parts the member chose, in order, and `_sProfileTemplate` their own layout |
| `Member/{id}/Config` | `_aAccess.Post_Add`, whether this visitor may comment |
| `Member/{id}/SubFeed?_nPage=&_nPerpage=` | The latest posts |
| `Member/{id}/Submissions/Sublog?_nPage=&_sSort=&_sDirection=ASC\|DESC&_sName=&_sNameOperator=contains` | All posts, also trashed and withheld ones (`_bIsTrashed`, `_bIsWithheld`), which `SubFeed` leaves out. `_sSort` is `udate`, `date`, `name`, `views`, `downloads` or `likes` |
| `{Model}/Index?_aFilters[Generic_Submitter]={id}` | The posts of one section |
| `Member/{id}/Posts` | Comments on the profile, as on posts |
| `Util/List/Featured?_idMemberRow=`, `Util/Generic/Discussions?_idMemberRow=` | Featured posts with what they were featured as in `_aFeaturings`, and the latest comments on what this member posted |
| `Member/{id}/Buddies`, `/Subscribers`, `/Studios`, `/Clubs`, `/Subscriptions?_sModelName=Content\|Member\|Studio\|Game` | The lists of Network |
| `Member/{id}/BuddiesSummary`, `/IncomingBuddyRequests`, `/OutgoingBuddyRequests` | Buddy requests, for the owner |
| `Member/{id}/Medals`, `/MedalProgress` | Medals |
| `Member/{id}/LikedSubmissions`, `/ThankedSubmissions`, `/VotedPolls`, `/RatedIdeas`, `/ContributedBounties`, `/AwardedBounties`, `/ParticipatedContests`, `/SolvedQuestions` | The lists under Lists |
| `Member/UiConfig?_sUrl=/members/{id}` | `_sUberstyleUrl`, the member's own CSS |

- `_aCoreStats` is only there when the member shows that part. `Member/{id}/StatsOverview` has the same numbers for everyone: `Submissions` "Current Submissions", `Featurings` "Featured", `Thanks` "Received", `Subscribers` "Current".
- `_bBuddyRequestExistsWithAccessor` does not say who asked whom.
- The number of posts per section is only in the HTML of `/members/{id}`, in `<itemCount>` in the links of the menu.
- `_sProfileTemplate` is HTML with rows and columns, in which `<?= $d["_aModules"]["_sX"] ?>` stands for a part and `_aThirdPartyModules` for an app by others.
- GameBanana refuses to be shown in a frame (`x-frame-options: DENY`).
- An Uberstyle is at `files.gamebanana.com`, which passes it on to a numbered server without allowing pages to read it. A `<link>` works, `fetch` does not. It can import CSS and use pictures and fonts of other sites. These servers can take more than 6 seconds. GameBanana does not check what is uploaded: the one of `/clubs/2881` is a picture.
- `Member/{id}/BuddiesSummary` answers everyone, also about the requests of others. Only show it to the owner.

What can be done here, besides what is under "Posts". The same warning goes for these:

| Action | Request |
| --- | --- |
| Accept or decline a buddy | `PATCH Member/Buddy/{id}/Accept` or `/Decline` |
| Remove a subscriber | `DELETE Subscription/{row}/Revoke` |
| Leave a studio or club | `PATCH Member/{own id}/LeaveGuild` with `_sGuildType` (`Studio` or `Club`) and `_idGuildRow` |
| Donate points | `POST Member/{id}/DonatePoints` with `_nAmount` and `_sMessage` |

## Studios and clubs

Checked on 2027-01-01. `{Guild}` is `Studio` or `Club`, and `{id}` its number.

| Request | Gives |
| --- | --- |
| `{Guild}/{id}/ProfilePage` | The head and the overview. `_aProfileModules` has the parts the leaders chose, `_aEzUber` the simple colours, `_aOpenPositions`, `_aFeaturedSubs` what the leaders picked, and `_sJoinMode` how joining works (`auto_accept` is right away) |
| `{Guild}/{id}/Members?_nPage=` | 15 a page, with `_bIsOwner`, `_sRank` (`leader`), `_sRole` and `_tsJoinDate` |
| `{Guild}/{id}/Rules` | The rules of its own |
| `{Guild}/{id}/Posts`, `/Config` | Comments and whether this visitor may comment, as on a profile |
| `Studio/{id}/SubFeed?_nPage=` | Everything its members posted for it, always 25 a page |
| `Studio/{id}/Rank`, `/Awards` | Its place in every section, and the prizes of each month |
| `Util/List/Featured?_idStudioRow=` | Featured posts |
| `Studio/AllRanks?_nPage=&_sSort=&_aFilters[Section]=` | All studios in order, 20 a page |
| `Studio/AllAwards`, `Studio/AllOpenPositions` | The same for awards and open positions |
| `{Guild}/{id}/SettingsPortal` | The settings, for its leaders. With `?info` it tells whether this visitor gets them. A refusal has status 400 and `_sErrorMessage` |

- `_nPostCount` of `ProfilePage` also counts replies, so the number of comments comes from the list of comments.
- The number of posts per section is only in the HTML of `/studios/{id}`, as on a profile.
- A studio or club has an Uberstyle, simple colours, both or neither. The colours become CSS variables in the HTML of its page.
- No account that leads a studio or club was available, so the tab Manage is made from GameBanana's script and was never seen with a real answer. The same goes for everything a real request to join answers.

| Action | Request |
| --- | --- |
| Join or ask to join | `POST {Guild}/{id}/Join` with `_sJoinPitch`, the reason in HTML, and `_bAcceptedTheRules` when it has rules |
| Cancel the request | `DELETE {Guild}/{id}/JoinRequest` |
