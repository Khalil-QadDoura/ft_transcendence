# FE-16 browser verification

Owner: Zayid Elkahir. [Card](https://trello.com/c/gVJxTGO4).
Updated December 20, 2026 (cross-browser sweep below). Status: Chromium, Firefox
and WebKit verified by automation; Microsoft Edge and Safari still to be checked
by hand before M16 is claimed.

## Cross-browser sweep, December 20, 2026

An automated sweep drove the real stack (`make`, default compose project) with
Playwright 1.66.1, headless, on macOS (Darwin 25.6). Accounts were created
through `/register` and the Mailpit link, never with demo accounts.

- **First pass:** `v1.0.0-rc.1` (`2fc9d3e`), production build at
  `https://localhost`, 11:35–13:05 Asia/Dubai.
- **Re-run after the fixes:** branch `release/defense-rc2` (PR #121), the
  worktree's Vite dev server at `http://127.0.0.1:5174`, proxied to the same
  stack (`API_PROXY_TARGET=https://localhost`), 13:21–14:14 Asia/Dubai.

| Browser | Engine version | Flows checked | Result |
| --- | --- | --- | --- |
| Chromium | 161.0.8219.4 | A, B, C, D, F, G, H (first pass); A, D (re-run) | Pass: 0 / 276 pages with console errors or warnings, D 20 / 20 |
| Firefox | 162.0.1 | A, B, C, F (first pass); A, D (re-run) | Pass: 0 / 276 pages with console errors or warnings, D 20 / 20 |
| WebKit (Safari engine) | 27.2 | A, B, C, F (first pass); A, D (re-run) | Pass: 0 / 276 pages with console errors or warnings, D 20 / 20 (DOM clicks, see limitations) |
| Microsoft Edge (manual) | — | — | To be checked by byul-byul (Edge is not installed on the sweep host) |
| Safari (manual) | — | — | To be checked by byul-byul (WebKit is the engine, not the Safari app) |

Flows:

- **A, console:** 46 pages (21 Classic, 25 Dynamic, `/m/seeker/jobs` as list
  and map) as candidate, employer and guest, in English and Arabic: 276 full
  page loads per browser. Counts console errors and warnings, uncaught page
  errors and responses ≥ 400. The re-run also clicks the candidate's footer
  link "The employer studio" and the `/m/settings` legal links.
- **B, layout:** no horizontal overflow at 360, 390, 768 and 1280 px (Arabic at
  360 and 1280, with `dir="rtl"`), first pass only.
- **C, legal pages:** Classic footer and Welcome links, both documents in five
  languages with a "Last updated" line, first pass only.
- **D, validation (scale 3.6):** empty and invalid sign-up, `' OR '1'='1`
  login (UI and API), `'; DROP TABLE jobs; --` search (Classic and Dynamic), a
  `<img src=x onerror=…>` bio on Classic and Dynamic profile, the company form,
  the job form (Classic and Dynamic) and a chat message. Each blocked save must
  answer 403 from the WAF and show the translated "blocked by the security
  filter" sentence.
- **F, real time:** chat both ways, friend request and accept, presence online
  and offline without reload. **G:** a three-player game to the results
  screen. **H:** two users saving at the same moment (Chromium).

Results of the first pass that the branch fixes: 6 of 276 pages with a console
error in Chromium and WebKit (404 `/api/jobs/mine` and 403
`/api/jobs/39/applications` for a candidate on the employer pages), a generic
error instead of the WAF sentence on a blocked save, Retry resending a blocked
search, and no legal links under `/m/settings`.

Re-run numbers:

| Check | Chromium 161 | Firefox 162 | WebKit 27.2 |
| --- | --- | --- | --- |
| A: pages with a console error or warning (first pass → re-run) | 6 → 0 / 276 | 0 → 0 / 276 | 6 → 0 / 276 |
| A: uncaught page errors | 0 | 0 | 0 |
| A: responses ≥ 400 | 6 → 0 | 6 → 0 | 6 → 0 |
| A: pages with only cancelled requests (dev server, see below) | 77 | 39 | 72 |
| A: candidate footer "The employer studio" lands on the company prompt, clean console | Yes | Yes | Yes |
| A: link clicks (`/m/settings` legal links as guest and candidate, Classic footer) | 7 / 7 | 7 / 7 | 7 / 7 |
| D: validation and WAF checks | 20 / 20 | 20 / 20 | 20 / 20 |

Known limitations:

- **WebKit automated clicks.** On the sweep host, Playwright's WebKit mouse
  input stops working during a run (a click on a static test page also times
  out with "`<html>` intercepts pointer events"). WebKit link clicks and form
  buttons therefore use a DOM `click()`, and the WebKit login is submitted with
  Enter. This is a tool or host issue, not an app issue; the manual Safari row
  covers real pointer input.
- **Dev server re-run.** React `StrictMode` mounts each screen twice in
  development, so the re-run sees cancelled (`ERR_ABORTED`) requests that print
  nothing to the console; the production build does not do this. OpenStreetMap
  tiles that Leaflet cancels on leaving the map show up the same way.
- **The browser itself logs blocked requests.** During D, Chromium and WebKit
  print "Failed to load resource … 403" for each request the WAF refuses, and
  Firefox prints nothing. The app shows the WAF sentence; the network line
  comes from the browser and cannot be removed without not sending the text.

## Verified fix: game-rules document overflow

Khalil reported `/game/rules` overflow on mobile in the #93 review. Reproduced
against the production build of #93 at `1fec709` in the in-app Chromium browser,
viewport 360 × 800 (layout viewport 345px after the scrollbar). English document
width was 454px and Arabic 426px, although the table containers themselves had
horizontal scrolling. Absolutely positioned screen-reader descriptions inside
the table lacked a positioned containing block inside that scroll container.

Adding `relative` to both existing `overflow-x-auto` regions confines their
descendants without hiding accessible text or changing game scoring. With this
two-line patch, EN/AR/AZ/TR/RU document width equals the 345px layout viewport;
the large table still scrolls inside its 239px region (576px content). The ten
game-rules component tests and production build pass on the integrated #93
source. No captured warning/error messages were returned for this rules-page
pass. This is not an authenticated backend or whole-site console audit.

The fix is submitted independently against main. Five-language measurements use
the #93 integration build, because full language catalogs have not merged yet.
No browser version was captured in this pass, so it is not counted as the formal
versioned compatibility matrix below. The in-app browser is not Firefox or Edge.

## Required final matrix

Record exact stable versions, OS, commit and date. Use a production build served
with the real backend. Every row must pass in **Firefox and Edge** in addition
to the primary Chromium baseline; a different Chromium tab is not another browser.

| Flow | Firefox version/result | Edge version/result | Dependencies / evidence needed |
| --- | --- | --- | --- |
| Register, verify, login, logout, reset | 162.0.1: login through `/login` and sign-up validation pass (A, D re-run). Register and Mailpit verify ran in Chromium only; logout and reset not run | To be checked by byul-byul (manual) | Disposable account; actual Mailpit flow |
| Profile edit and avatar | 162.0.1: bio save and reload, WAF sentence on a blocked bio in Classic and Dynamic (D re-run). Avatar not run | To be checked by byul-byul (manual) | Save/reload, invalid upload, default avatar |
| Video recording, upload, playback | Not run | To be checked by byul-byul (manual) | Camera permission, supported codec, real upload/moderation |
| Jobs/search/map filters | 162.0.1: list, map with OpenStreetMap tiles, blocked search with "Reset all filters" in Classic and Dynamic (A, D re-run) | To be checked by byul-byul (manual) | Real API results, paging and empty/error states |
| Apply and employer review | 162.0.1: job, applications and employer pages load with a clean console for all roles (A); job form WAF sentence (D re-run). Apply itself not run | To be checked by byul-byul (manual) | Apply with a real video |
| Chat/presence/reconnect | 162.0.1: chat both ways, friend request and accept, presence online and offline without reload, 7 / 7 (F); WAF sentence on a blocked message (D re-run) | To be checked by byul-byul (manual) | Two independent sessions, no duplicates |
| Multiplayer game | Chromium only: three players to the results screen (G). Firefox loads `/game` and `/game/rules` cleanly (A) | To be checked by byul-byul (manual) | Two or more real players |
| Five languages and Arabic mirroring | 162.0.1: Arabic `dir="rtl"` on all 46 pages, no overflow; legal documents in all five languages (B, C) | To be checked by byul-byul (manual) | All main routes |
| Legal/status and responsive layout | 162.0.1: footer and `/m/settings` legal links, `/status`, no overflow at 360–1280 px (A, B, C) | To be checked by byul-byul (manual) | Translation notices, original toggle, actual health endpoint |

Firefox results come from the December 20 sweep above. Edge is not installed on
the sweep host, so its column stays open for a manual pass by byul-byul. Do not
mark FE-16 Done until Edge has actual results and any limitations are documented
in README. Keep newly merged game/apply routes in the
matrix rather than treating Coming Soon pages as passed features.

## FE-17 production console follow-up

At the final revision, visit `/`, `/jobs`, `/login`, `/register`, `/verify-email`,
`/forgot-password`, `/reset-password`, `/oauth/callback`, `/profile`, `/settings`,
`/friends`, `/users/:id`, `/company`, `/videos`, `/applications`, `/employer/jobs`,
the employer create/edit routes, `/chat`, `/chat/:id`, `/game`, `/game/rules`,
`/privacy`, `/terms`, `/status` and the 404 route. Add pending routes after merge.
Use real IDs from links. Record route/action, warning/error text, source and owner.
Check navigation/reconnect, stale session, validation, failed uploads and empty
states. Do not silence console methods or suppress real failed requests to obtain
a clean result. The current preview has no connected backend and displays the
session-recovery failure correctly; it cannot certify FE-17's real-flow criterion.
