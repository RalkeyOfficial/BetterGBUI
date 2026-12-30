# GameBanana's settings and account pages

Everything in GameBanana's Settings panel, which is the same list as its Control Center page. Read from `/apiv13/Member/{id}/SettingsPortal` with a normal member account on 2026-12-30; staff accounts may have more.

Kinds of page:

- classic form: a server-rendered form that posts back to its own page. Some use scrambled field names, for example Identity and Change Password.
- script form: a form without a classic post, drawn and saved by the page's script. How each one saves has not been checked.
- no form: lists, buttons or information, or a page whose controls did not show up in the check.
- not inspected: only the link is known.

## Personal

| Page | What it is | Path | Kind |
| --- | --- | --- | --- |
| Identity | Name, avatar, email & more | `/members/settings/identity/{id}` | classic form |
| Ripe | Personal & gift subscriptions | `/members/settings/ripe/{id}` | no form |
| Content Filtering | Sensitive content behaviors | `/members/settings/contentfiltering/{id}` | script form |
| Translation | Language submissions are translated into | `/members/cc/translation/{id}` | classic form |
| Reminders | Things requiring attention | `/members/reminders/{id}` | not inspected |
| Subscriptions | Subscriptions held | `/members/network/subscriptions/{id}` | not inspected |
| Exchange | Purchased, for sale & sold game keys | `/members/cc/exchange/{id}` | no form |
| Apps | Installed apps | `/members/apps/{id}` | not inspected |

## Security & Privacy

| Page | What it is | Path | Kind |
| --- | --- | --- | --- |
| Login | Login security measures | `/members/settings/loginsec/{id}` | script form |
| Change Password | Do it regularly! | `/members/settings/password/{id}` | classic form |
| Trusted Devices | Devices signed in to your account | `/members/cc/devices/{id}` | no form |
| Email Log | System emails log | `/members/cc/emaillog/{id}` | no form |
| 2FA | Toggle Two-Factor Authentication | `/members/settings/twofa/{id}` | no form |
| Blocker | Block member communications | `/members/settings/memberblocks/{id}` | no form |
| Scrubber | Delete membership & erase personal data | `/members/settings/scrubber/{id}` | no form |
| Logout | Say good-bye, for now | `/members/account/logout` | not inspected |
| Visibility | Configure location redaction and online status | `/members/cc/visibility/{id}` | script form |

## Customization

| Page | What it is | Path | Kind |
| --- | --- | --- | --- |
| NavOptions | Interface options | `/members/settings/navoptions/{id}` | script form |
| Subscribed Games Order | Drag-n-drop game ordering | `/members/settings/subbedgameorder/{id}` | script form |
| Profile WYSIWYG Editor | Drag-n-drop profile modules | `/members/settings/profilewysiwygeditor/{id}` | classic form |
| Profile Template | Customize profile HTML | `/members/settings/profiletemplate/{id}` | script form |

## Network

| Page | What it is | Path | Kind |
| --- | --- | --- | --- |
| Buddies | Current & pending buddies | `/members/network/buddies/{id}` | not inspected |
| Studios | Studio memberships | `/members/network/studios/{id}` | not inspected |
| Clubs | Clubs memberships | `/members/network/clubs/{id}` | not inspected |
| Subscribers | Subscribers (aka followers) | `/members/network/subscribers/{id}` | not inspected |

## Profile Modules

| Page | What it is | Path | Kind |
| --- | --- | --- | --- |
| Bio | Key characteristics | `/members/settings/bio/{id}` | classic form |
| Software Kit | Programs used | `/members/settings/softwarekit/{id}` | classic form |
| PC Specs | PC components & other devices | `/members/settings/pcspecs/{id}` | classic form |
| Contacts | Available contact methods | `/members/settings/contactinfo/{id}` | classic form |
| Communities | Off-site community memberships | `/members/settings/communities/{id}` | classic form |
| Gaming Devices | Devices used for gaming | `/members/settings/gamingdevices/{id}` | classic form |
| Staff Profile | Staff profile blurb | `/members/settings/staffprofile/{id}` | script form |

## Submissions

| Page | What it is | Path | Kind |
| --- | --- | --- | --- |
| Sublog | Submissions | `/members/submissions/sublog/{id}` | not inspected |
| Donation Methods | Ways to donate | `/members/settings/donationmethods/{id}` | classic form |
| Default License | Specify a global submission license & checklist | `/members/settings/defaultlicense/{id}` | script form |
| GSA | Global Submission Announcement | `/members/settings/gsa/{id}` | script form |
| Remote Installs | 1-click remote install queue | `/members/cc/remoteinstalls/{id}` | no form |

## Unlocks

| Page | What it is | Path | Kind |
| --- | --- | --- | --- |
| Unlocks | Enable additional features for points | `/members/settings/unlocks/{id}` | no form |
| Online Status | Online/offline label | `/members/settings/onlinestatus/{id}` | classic form |
| Uberstyle | Profile CSS customizer | `/members/settings/uberstyle/{id}` | no form |
| Browsing Uberstyle | Browsing CSS customizer | `/members/settings/browsinguberstyle/{id}` | no form |
| Shortcuts | Personal tab shortcuts customizer | `/members/settings/shortcuts/{id}` | no form |
| CubeAtar | CubeAtar 3D customizer | `/members/settings/cubeatar/{id}` | script form |
| SubjectShaper | Submission link customizer | `/members/settings/subjectshaper/{id}` | script form |
| Cooltip | Avatar popup customizer | `/members/settings/cooltip/{id}` | script form |

## Activity Logs

| Page | What it is | Path | Kind |
| --- | --- | --- | --- |
| Points Log | A log of points gained and lost | `/members/logs/pointslog/{id}` | not inspected |
| Stamps Log | A log of stamps sent and received | `/members/logs/stampslog/{id}` | not inspected |
| Featured Submissions | Submissions featured | `/members/featured/{id}` | not inspected |
| Liked Submissions | Submissions liked | `/members/lists/likes/{id}` | not inspected |
| Thanked Submissions | Submissions thanked | `/members/lists/thankedsubs/{id}` | not inspected |
| Solved Questions | Questions solved | `/members/lists/solvedquestions/{id}` | not inspected |
| Voted Polls | Polls voted on | `/members/lists/votedpolls/{id}` | not inspected |
| Rated Ideas | Ideas rated | `/members/lists/ratedideas/{id}` | not inspected |
| Contributed Bounties | Bounties contributed to | `/members/lists/contributedbounties/{id}` | not inspected |
| Awarded Bounties | Bounties received | `/members/lists/awardedbounties/{id}` | not inspected |
| Participated Contests | Contests entered | `/members/lists/participatedcontests/{id}` | not inspected |

## Stats

| Page | What it is | Path | Kind |
| --- | --- | --- | --- |
| Overview | Comprehensive account stats | `/members/stats/overview/{id}` | not inspected |
| Points | Point stats | `/members/stats/points/{id}` | not inspected |
| Medal Gallery | Medals received | `/members/stats/medals/{id}` | not inspected |
| Medal Progress | Progress toward new medals | `/members/stats/medalprogress/{id}` | not inspected |

## Moderation

| Page | What it is | Path | Kind |
| --- | --- | --- | --- |
| Support Tickets | Submitted support tickets | `/members/submissions/support/{id}` | not inspected |
| Freezes | Freezes received | `/members/cc/freezes/{id}` | no form |
| Gags | Gags received | `/members/cc/gags/{id}` | no form |
| Withholds | Withholds received | `/members/cc/withholds/{id}` | no form |
| Bleeps | Bleeps received | `/members/cc/bleeps/{id}` | no form |
| GM Apps | Game manager applications submitted | `/members/submissions/gmapps/{id}` | not inspected |
