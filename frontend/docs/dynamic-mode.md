# Dynamic mode

WOZU Web has two ways to use the same app:

|             | Classic mode                                                                 | Dynamic mode                                          |
| ----------- | ---------------------------------------------------------------------------- | ----------------------------------------------------- |
| Where       | `/` and its pages                                                            | `/m/…` (`src/features/mobile`)                        |
| Interaction | pages, header, lists and forms                                               | video first, role first (job seeker / employer), tabs |
| Navigation  | header and footer                                                            | bottom tab bar below 768 px, tab rail from 768 px     |
| Look        | design system: Manrope, the tokens in `src/app/styles.css`, `src/components` | the same, with no palette of its own                  |
| API         | `src/api/client.ts`                                                          | the same                                              |

`localStorage["wozu.ui"]` is `"classic"` or `"dynamic"` (no value means Classic). With `"dynamic"`, `/`
and the pages that links from outside the app open (email verification, password reset, the 42
sign-in callback) send the visitor to their `/m` twin, with the token in the query or hash kept.
`localStorage["wozu.mobile.role"]` is the role the tabs show; it is UI state, not a permission.

## Staying in Dynamic mode

Dynamic mode reuses the Classic screens (job detail and apply, My videos, profile, chats,
friends, the Turing Duel game, settings, sign-in…) inside its own frame. Those screens link to
Classic paths such as `/profile` or `/chat/7`. `MobileShell` blocks every such navigation and
sends it to the twin from `bridge.ts`, so a tester never falls back into the Classic layout.
The only way out is **Settings › Classic mode**, which stores `"classic"` and opens `/` with
navigation state the bridge lets through.

The screens under `/m` mount only once the bridge is registered (two commits after the shell
mounts), because a screen that redirects as it mounts — a signed-in user on `/m/login`, the 42
callback — would otherwise leave Dynamic mode first.

## Jobs map

`/m/seeker/jobs` (guests too) has Classic's filters (`JobFilters`, in the query string with
the same names as `/jobs`), Load more, and a Map | List switch. Below 1024 px List comes
first and `?view=map` keeps the map selected; from 1024 px the list and the map sit side by
side. The map is `JobsMap.tsx`: Leaflet with the OpenStreetMap tiles
(`https://tile.openstreetmap.org/{z}/{x}/{y}.png`) and the visible "© OpenStreetMap
contributors" attribution, a marker per job from `GET /api/jobs/open`, and the user's
position with the search radius once they share it. A marker opens a small card that links to
`/m/jobs/:id`.

- Leaflet and its CSS are a lazy chunk; the list view never contacts the tile servers (the
  privacy policy says so). The marker icons are bundled (inlined), so there are no CDN
  requests.
- The zoom buttons sit at the inline-start top and the attribution at the inline-end bottom,
  so they swap sides in Arabic.
- `src/features/mobile/jobsMap.test.tsx` covers these.

## Route coverage

Every scenario of Classic mode, its Dynamic screen, and what it reuses. "Session" means a
guest is sent to the start screen of their role first.

| Scenario                                           | Classic                                   | Dynamic                                                                 | Screen                                                           |
| -------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Home                                               | `/`                                       | `/m`                                                                    | sample videos (guests only see `public/samples/`)                |
| Log in / register                                  | `/login`, `/register`                     | `/m/login`, `/m/register`                                               | `AuthForm`, with the 42 button                                   |
| Verify email (email link)                          | `/verify-email`                           | `/m/verify-email`                                                       | `VerifyEmail`                                                    |
| 42 sign-in callback                                | `/oauth/callback`                         | `/m/oauth/callback`                                                     | `OAuthCallback`                                                  |
| Forgot / reset password                            | `/forgot-password`, `/reset-password`     | `/m/forgot-password`, `/m/reset-password`                               | `ForgotPassword`, `ResetPassword`                                |
| Jobs: map and list                                 | `/jobs`                                   | `/m/seeker/jobs`                                                        | `JobFilters`, `JobsMap` (Leaflet)                                |
| Job detail and apply                               | `/jobs/:id`                               | `/m/jobs/:id`                                                           | `JobDetailPage` (#47)                                            |
| My applications                                    | `/applications`                           | `/m/seeker/applications` (session)                                      | `MyApplicationsPage`                                             |
| Intro video / My videos                            | `/videos`                                 | `/m/video`, `/m/videos`, `/m/video/upload` (session)                    | `VideoResumePage` (#73)                                          |
| CV: profile and photo                              | `/profile`                                | `/m/profile`, `/m/seeker/profile`                                       | `ProfilePage`                                                    |
| Public profile                                     | `/users/:id`                              | `/m/users/:id` (session)                                                | `PublicProfile`                                                  |
| Company and logo                                   | `/company`                                | `/m/company`, `/m/employer/profile` (session)                           | `CompanyPage`                                                    |
| My jobs, create / edit / publish / delete          | `/employer/jobs…`                         | `/m/employer/jobs`, `/m/employer/jobs/new`, `/m/employer/jobs/:id/edit` | `EmployerJobs`                                                   |
| Applicants of one job                              | `/employer/jobs/:id/applications`         | `/m/employer/jobs/:id/applications` (session)                           | `EmployerApplicationsPage` (#99)                                 |
| HR candidates feed, resume, message                | —                                         | `/m/employer/hr`                                                        | video feed + `PublicProfile`                                     |
| Chats: list, thread, edit / delete, unread         | `/chat`, `/chat/:id`                      | `/m/{role}/chats`, `/m/{role}/chats/:id`                                | `ConversationList`, `ChatThread`                                 |
| Friends: requests, online status                   | `/friends`                                | `/m/friends` (session)                                                  | `FriendsPage`                                                    |
| Turing Duel lobby, room, rules                     | `/game`, `/game/rooms/:id`, `/game/rules` | `/m/game`, `/m/game/rooms/:id` (session), `/m/game/rules`               | `GameLobbyPage`, `GameRoomPage` (#86, #88, #98), `GameRulesPage` |
| System status                                      | `/status`                                 | `/m/status`                                                             | `StatusPage`                                                     |
| Settings: language, account, Classic mode, log out | `/settings`                               | `/m/settings`, `/m/settings/account`                                    | `LanguageSwitcher`, `AccountSettings`                            |
| Terms and Privacy                                  | `/terms`, `/privacy`                      | `/m/terms`, `/m/privacy`                                                | `LegalPage`                                                      |
| Alerts                                             | —                                         | `/m/{role}/alerts`                                                      | "No alerts yet" (not in this release)                            |
| Not found                                          | `*`                                       | `/m/*`                                                                  | a 404 inside Dynamic mode                                        |

`src/features/mobile/coverage.test.tsx` checks this table: every Classic path maps to its
twin, and every `/m` route renders inside the Dynamic shell for a guest and a signed-in user.
