# QA-03 module demonstration script

Owner/facilitator: Zayid Elkahir. [Card](https://trello.com/c/7WYLKAxw).
Updated December 6, 2026. Current integration baseline: main `2fc9d3e`.
Khalil proposes the December 12 mock for the timed rehearsal and December 13
for the first peer evaluation. Nader has confirmed availability for December 13,
not December 12; exact time/timezone and college allowance remain unconfirmed.
This is a run sheet, not evidence of a completed timed rehearsal. Owners must
check their rows against the final merged revision. College time allowance is
not yet confirmed; the proposed core below is 25 minutes plus questions.

## Before the audience arrives

1. Record `git rev-parse HEAD`, browser versions and the date in the rehearsal
   record. Use the reviewed defense checkout, not an unmerged personal branch.
2. On the disposable defense stack follow README prerequisites, run `make`, then
   `make seed`. Do not run `make reset-demo`, `make re`, or `make fclean` on a
   populated shared stack. Record failures instead of silently skipping them.
3. Open the site at the HTTPS address printed by `make`. Use separate browser
   profiles for candidate1, candidate2 and employer1. Seeded accounts are
   `candidate1@wozu.demo`, `candidate2@wozu.demo`, `employer1@wozu.demo`; the public,
   demo-only password is `WozuDemo2026!`. Never use these for production accounts.
4. Open `/mail/`, `/status`, and `/grafana/` in advance. Grafana's actual generated
   credentials stay private; do not put them in screenshots or this document.
5. Confirm OAuth keys, callback URL and moderation key only with the responsible
   owner. Missing external credentials are a limitation, not a reason to fake
   success. Seeded approved clips demonstrate playback, not a new moderation run.
6. Choose one seeded job from the visible search results; use its actual link,
   not a hard-coded numeric ID. Open candidate2's public profile from Friends.

## Core run: proposed 25-minute budget

| Minutes | Presenter / modules | Actions and expected result | Failure/fallback |
| --- | --- | --- | --- |
| 0–2 | Burhan + Khalil, M1/M5 | Show healthy `docker compose ps`, README architecture and database diagram. Trace browser → HTTPS proxy → API → ORM/database. Explain React/Vite and FastAPI ownership. | Use the same revision's diagram to explain a fault, but record startup failure; a diagram does not replace a working stack. |
| 2–6 | Zayid + Khalil, M4/M15 | Register a new disposable account, follow its Mailpit verification link, log in, edit `/profile`, upload an allowed avatar, and reload. Show the default avatar on the newly registered account before uploading; every seeded account has a picture. On `/friends`, sign candidate2 in and out while candidate1 watches the live presence change (#75 is merged); offline is debounced about 1.5 seconds. Reconnect candidate1 and verify the refreshed friend snapshot. Demonstrate 42 login only after Khalil confirms real provider registration and keys; the registered callback must equal the printed site origin plus `/api/auth/oauth/42/callback`, including a non-default port. | Wrong password must show a recoverable error; unverified login must remain blocked. If OAuth lacks keys, do not press its button (it returns 503); state M15 was not demonstrated. One laptop shares the registration/login IP limits (5/10 per minute); wait a minute after rate-limit feedback. |
| 6–9 | Ahmad + Nader + Zayid, M6 | At `/jobs`, change keyword, salary and location filters, change sort and load another page when available. Switch to employer1 at `/employer/jobs`, create a clearly named disposable draft, edit it and publish it; refresh search to show it. | Show an empty search as a legitimate state. If create fails, preserve values and show the error. Never edit/delete a teammate's real job. |
| 9–12 | Ahmad + Khalil + Nader, M9 | Use candidate2 after plain `make seed` (not `moderate=1`) at `/videos` for the approved clip; candidate1’s newest seeded clip is rejected. Then record/upload a new short clip and observe pending → approved/rejected/moderation_error with the worker running; #73 automatic updates are merged. Reload afterward to verify persistence. Explain presigned storage, validation and why unapproved clips cannot be posted. | If provider unavailable, show the genuine failure state. On current main recovery is delete and record again, not a Retry button; each user can keep three videos. Without the provider key and with fail-open disabled, new clips end as moderation_error. A seeded clip does not prove the moderation provider ran. |
| 12–15 | Ahmad + Nader + Khalil, M2/M3 | Start a direct chat as candidate1 via Friends → candidate2 profile → Message; candidate2 opens `/chat`. The seed does not create a chat between them. Send a uniquely named message and observe live delivery, then edit/delete your own message. Reload and show persisted history. Disconnect/reconnect one browser and reload to see messages sent while offline. Retry a failed send with the same idempotency key and verify it is not duplicated. | If the socket fails, inspect DevTools Network → WS (no global connection banner on main) and diagnose; polling/history alone is not evidence of live WebSockets. |
| 15–18 | Zayid, M10/M11 (#93 merged) | Switch English → Arabic → Russian at `/profile`, `/jobs`, `/employer/jobs`, `/privacy` and `/terms`. Show mirrored navigation, correct mixed-text ordering, translated validation with preserved input, legal original toggle and reload preference. | Legal translations retain their pending-review notice until actually reviewed. Verify the final merged build; #93 is now on main. Browser preference is the accepted defense scope; no account persistence claim. |
| 18–23 | Burhan + Nader, M12/M14 | Open `/status` and Grafana's API/infrastructure dashboards. Show metrics, five alert rules and the protected dashboard. On the disposable demo stack only, run `make alert-demo`; show firing then resolved alert. Show `make backup-list` and the recovery runbook. | If alert latency exceeds the slot, show the actual current state and continue timing. Restore requires a separate disposable rehearsal and evidence; never restore the audience's/shared data just to save time. |
| 23–25 | Zayid, M16 only after FE-16 evidence | Repeat a compact login/profile/language/chat smoke on Firefox and Edge. Point to the full flow-by-browser results, versions and limitations. | A Chrome-only test or screenshots are not two additional browsers. Until the matrix is actually completed, keep M16 unclaimed. |

## Merged modules to include in the timed run

These features are now merged; their live demonstrations still need rehearsal.
The 25-minute core above does not include their time. Reserve roughly three minutes
for applications and four for the game (at least 32 minutes total before the WAF
segment and questions), then reallocate with the PO after the college confirms
the actual allowance. Do not present an unmeasured 25-minute promise.

| Owner | Merged feature | Live steps | Expected result / failure rule |
| --- | --- | --- | --- |
| Ahmad + Nader | Apply UI #47 and employer review #99 | Candidate opens an actual job detail link, selects an approved clip, submits once; employer reviews it and changes status; candidate sees it in `/applications`. | Duplicate submission is handled, only the job owner sees applicants, status persists. Existing seeded applications alone do not prove apply works. |
| Ahmad + Khalil + Nader | Game room #86, restore #88, connection #98, plus verified castVote JSON Content-Type; M7/M8/M18 | Three human sessions join from `/game` within about ten seconds (bots may join after 10–30 seconds, and five participants auto-start the room); open assigned rooms, discuss, vote and inspect results. Reload one session; it returns to the same seat and state. Seats remain until match end, not a timed grace period. Start now is available with two to four participants. | Server owns phase/score, no hidden bot identity before results, clients agree, reconnect restores the same seat. Lobby-only navigation does not prove a playable game. |
| Burhan | WAF #94 + Vault secret consumption #103 merged; M13 | Follow the reviewed WAF smoke test to show a benign request succeeds and an attack fixture is blocked. Demonstrate a service reading only its allowed Vault path, with secrets redacted. | DetectionOnly is not blocking; a running Vault with services still using `.env` is not completed secret integration. |

Optional Tier C modules are not included or counted. Check README points against
the final merged revision; do not count pending PRs or promise evaluation points.

## Owner sign-off and timed run

| Owner | Rows checked at commit | Corrections / PR link | Confirmed |
| --- | --- | --- | --- |
| Zayid | Pending final integration | Frontend, languages, browsers, facilitation | Pending |
| Khalil | 18ae950, code read | Corrections supplied and incorporated November 30: base/schema, auth/OAuth, WS/presence, uploads, game, security | Rows checked; live run pending |
| Nader | 9b07e71 (rows); fbaf7de, 2d467a0, 42ece52 (live checkpoints) | Rows confirmed; December 6 live-test report below | Feature rows live-verified at stated revisions; timed run pending |
| Ahmad | Pending | Shared clients and feature screens | Pending |
| Burhan | Pending | Infrastructure, legal/module claims, timing | Pending |

Record the actual elapsed time, failures and resolution links in the QA-04
rehearsal record. QA-03 closes only after owner review and a timed run that fits
the confirmed allowance, not when this proposed schedule is written.

November 30: incorporated the 13 points in [Khalil’s response](https://github.com/Khalil-QadDoura/ft_transcendence/pull/110#issuecomment-7211775218) and Nader’s review. Actual OAuth provider setup and the timed run still require fresh evidence. Recheck pending feature PR behavior after merge.

## December 3 integration notes

- #47/#73/#75/#86/#88/#98/#99/#113/#116 are merged. #115 is still under review: use the employer job-list Applications link for the current main demo; the job-detail owner action is being corrected to compare company IDs.
- Dynamic mode can be shown as a second layout. Its guest samples folder intentionally contains no committed clips. Use only presenter-owned/authorized local clips as described in `frontend/docs/sample-videos.md`; do not claim an empty sample view is a real candidate feed. The empty guest Candidates follow-up is being reviewed separately.
- Legal content is now dated December 1 in the Dynamic-mode privacy update. Keep any pending translation review notices until their actual owner confirms the new strings.
- The December 5 team test is preparation, not evidence that QA-03/QA-04 already happened. Record elapsed time, real attendees, failures and live changes after the session.

## December 5 closeout update

#115 company-based ownership and #117 guest Candidates empty-state recovery are now merged, as is #118 joke removal. The current main baseline is `2fc9d3e`; use its job-detail Applications action for the owning company. Fetch the latest revision again for the actual demonstration.

Khalil's QA-04 review reports testing December 5, fixes/study December 6–11, mock evaluation December 12 and first peer evaluation December 13. Use the proposed December 12 mock for the timed run, subject to the team's exact time and college allowance. This supersedes earlier tentative November dates; completed attendance and timings must be recorded after the run.

## December 6 live evidence received

[Nader's checkpoint](https://github.com/Khalil-QadDoura/ft_transcendence/pull/110#issuecomment-7454128487)
reports actual HTTPS runs with separate Chromium sessions:

| Revision / run date | Verified scope | Reported result |
| --- | --- | --- |
| `fbaf7de`, December 1 | Concurrent auth, friend acceptance, persisted chat send/edit/delete, parallel applications/withdrawal, complete three-player game with reloads during discussion and voting | No page/console errors or HTTP 4xx/5xx; no duplicate rooms |
| `2d467a0`, December 3 | Live friend presence, employer applicant arrivals and withdrawal synchronization, shortlist/withdraw race, candidate feed and contact-to-chat | No page/console errors or HTTP 5xx; one expected 409 in the deliberately conflicting race |
| `42ece52`, December 5 | Dynamic guest/authenticated routes at 390x844 and 1280x800; live cross-mode chat | No horizontal overflow, page/console errors or HTTP 4xx/5xx |

These are Nader's dated feature checks, not a new run by the facilitator and not
Firefox/Edge evidence. They precede #115/#117; verify those changes against the
final checkout. More than 20 hard reloads per minute from one host can hit the
shared refresh limit; normal navigation and targeted reconnect checks were below
it in his run. Keep the rate limit enabled.

The full timed demonstration, remaining owner sign-offs and confirmed time
allowance are still required. Availability is not attendance: see the
[December 13 availability message](https://github.com/Khalil-QadDoura/ft_transcendence/pull/111#issuecomment-7454224686).
