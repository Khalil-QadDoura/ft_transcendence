# QA-04 team walkthrough and live-change record

Facilitator: Zayid Elkahir. [Card](https://trello.com/c/klr8xTp6).
Updated December 5, 2026. Khalil reports the revised team schedule: testing
December 5, fixes/study December 6–11, mock evaluation December 12, and first
peer evaluation December 13. He proposes using the December 12 mock for QA-04.
Exact time/timezone, college allowance and attendance remain to be recorded.
This is the facilitation pack; use the reviewed QA-03 script and record actual
walkthrough/live-change results during the session.

## Session agenda

1. Record attendees, final commit, stack state and actual start time. Confirm the
   evaluation time allowance. Capture failures without exposing credentials.
2. Each owner gets 5–10 minutes to trace one module: user action → frontend
   component/client → API/auth check → storage/event → visible result. Explain
   one difficult choice, failure recovery, relevant tests and a real limitation.
3. Another teammate asks a question outside the presenter's prepared explanation.
   Record the question and evidence of understanding, not a blanket “passed”.
4. Each person receives an unseen small change outside their main ownership.
   Make it in a disposable practice branch, explain the change, run the relevant
   check and show the behavior. Do not push practice answers to main.
5. Run the QA-03 script with a timer. Record actual durations and failed steps.
   Assign gaps to a named pair with a deadline before defense, then repeat only
   the failed parts. End with explicit unresolved risks and the final revision.

## Facilitator exercise patterns

The exact exercise is chosen live by another teammate so it is genuinely unseen.
These are patterns, not pre-completed answers. Keep them small enough for a short
practice session; do not change authentication policy or real user data.

- Frontend owner → backend: add a bounded validation case to an existing schema
  and demonstrate the matching unit test on an isolated test database.
- Backend owner → frontend: add a localized empty-state message or accessible
  field hint, preserve the other languages, and run the relevant component check.
- Infrastructure owner → application: adjust a form's display-only helper text
  through the catalog and demonstrate English/Arabic switching.
- Any owner → documentation/test: change a game-rule example using the existing
  scoring helper and prove the expected result instead of hard-coding a score.

Success means the person can locate the responsible code, explain the trust
boundary, implement the small change, test it and interpret a failure. A generated
patch, saved study note or teammate doing the change does not establish that.

## Actual attendance and understanding (fill during the meeting)

| Person | Module / code trace | Question and answer evidence | Unseen change / practice commit | Check and observed result | Gap / partner / due |
| --- | --- | --- | --- | --- | --- |
| Zayid | Not held | Pending | Pending | Pending | To be recorded |
| Khalil | Not held | Pending | Pending | Pending | To be recorded |
| Nader | Not held | Pending | Pending | Pending | To be recorded |
| Ahmad | Not held | Pending | Pending | Pending | To be recorded |
| Burhan | Not held | Pending | Pending | Pending | To be recorded |

## Timed demo evidence

Date/time/timezone: pending. Attendees: pending. Commit: pending.
College allowance: pending. Actual start/end and elapsed: pending.
Browser names/versions and seed state: pending.

| Script segment | Actual duration | Result / evidence | Fix owner and PR | Recheck |
| --- | --- | --- | --- | --- |
| Setup/security | Not run | Pending | Pending | Pending |
| Users/profile | Not run | Pending | Pending | Pending |
| Jobs/applications/media | Not run | Pending | Pending | Pending |
| Chat/game | Not run | Pending | Pending | Pending |
| Languages/browsers | Not run | Pending | Pending | Pending |
| Monitoring/recovery | Not run | Pending | Pending | Pending |

Close QA-04 only after every person has completed the walkthrough and live
change, and each unresolved gap has a named follow-up accepted by the team.
Study material supports preparation but does not replace attendance or practice.

## November 30 follow-up

Nader reviewed this agenda and exercise patterns in PR #111 and reported that he prepared his module notes. No actual meeting time, attendance, live-change result or timed run was supplied. Preparation is recorded; QA-04 is not complete. The November 28 sprint deadline and November 29 defense target have passed; a revised team slot and evaluation allowance are required.

## December 3 preparation checkpoint

Khalil identifies **Saturday December 5, 2026** as the team test in the [#113 re-review](https://github.com/Khalil-QadDoura/ft_transcendence/pull/113). The time/timezone, attendance and college time allowance remain unconfirmed. This is a planned checkpoint, not a completed rehearsal.

Main now contains Dynamic mode, presence, employer applications and the patched development dependencies. Before recording the run, fetch the final main and record its exact revision; #115 company-based job ownership and the empty guest Candidates follow-up still need review. The QA-03 draft has been updated to include the merged flows and to state that the additional applications/game segments exceed its original 25-minute core unless time is reallocated. Leave actual elapsed time and personal live-change outcomes blank until observed.

December 5: #115 company-based job ownership and #117 guest Candidates recovery are merged. The initial joke removal #118 is merged too. Record the final main revision at the actual rehearsal.

## December 6 availability and feature evidence

[Nader confirmed availability for December 13](https://github.com/Khalil-QadDoura/ft_transcendence/pull/111#issuecomment-7454224686),
with exact time/timezone still to be agreed. This differs from Khalil's proposed
December 12 mock. Do not record either as an agreed team meeting or completed
attendance until the team confirms the slot and the session occurs.

Nader also supplied [live multi-user evidence](https://github.com/Khalil-QadDoura/ft_transcendence/pull/110#issuecomment-7454128487)
for December 1 auth/chat/applications/game at `fbaf7de`, December 3
presence/applicant synchronization at `2d467a0`, and December 5 Dynamic mode at
`42ece52`. The QA-03 script records the scope and expected conflict response.
These feature checks improve demo readiness but do not establish any member's
unseen live change, cross-module explanation or the full timed rehearsal.
