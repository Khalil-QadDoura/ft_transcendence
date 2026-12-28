# QA-04 team walkthrough and live-change record

Facilitator: Zayid Elkahir. [Card](https://trello.com/c/klr8xTp6).
Updated December 28, 2026. Target baseline: `main` `2fc9d3e` (`v1.0.0-rc.1`) + pending `release/defense-rc2` (`PR #121`, `f19ee07`).
Reference workbook: `WOZU_TestCases_v1.0.0-rc.1_r3.xlsx` (`Evaluation scale`, `Modules`, `Defense prep`, `Test Cases`).
This is the facilitation record; keep unheld meetings, teammates' unsubmitted `Defense prep` rows, and unrun live-stack checks marked Pending until actually observed.

## Session agenda

1. Record attendees, final merged commit (`git rev-parse HEAD`), stack state (`make` + `make seed`), and actual start time. Confirm the evaluation time allowance. Capture failures without exposing secrets.
2. Each owner gets 5–10 minutes to trace one module: user action → frontend component/client → API/auth check → storage/event → visible result. Explain one challenge solved, failure recovery, relevant tests, and a real limitation.
3. Another teammate asks an unplanned question outside the presenter's prepared notes. Record the question and actual understanding.
4. Following `Defense prep` rules (subject Chapter VIII), each member executes a small, reversible behaviour change in their **OWN** code (or teammate-selected unseen change during practice), predicts why the check fails, runs the check/page to observe failure, reverts with `git checkout`, and shows it passes again. Do not push practice edits to `main`.
5. Run [docs/demo-script.md](demo-script.md) (`QA-03`) with a timer across Classic and Dynamic (`/m`) modes, record elapsed times and failed steps, assign owners/deadlines for any fixes before final freeze, intra push, team close, and evaluation booking.

## Exercise patterns and verified individual prep

Rules (`WOZU_TestCases_v1.0.0-rc.1_r3.xlsx` `Defense prep`): a small behaviour change that alters application behaviour (not just a test expectation or CSS class name), proven by a test, check, or live UI, then reverted cleanly.

- **Burhan (`byul-byul`, PO + DevOps):** Planned in `Defense prep` row 2 (`I2`): `infra/proxy/modsecurity/before-crs.conf` rule `id:10050` change ticket length `{43}` to `{44}` → recreate proxy → `/ws?ticket=…` curl gets `403` → revert; alternative: `frontend/src/features/status/useHealthStatus.ts` poll interval `15_000` → `5_000` → `npx vitest run src/features/status` fails → revert. *(Self-execution & team mock confirmation pending.)*
- **Zayid (`zsid-ele`, PM + Frontend A):** **Verified solo (`2026-12-28`, `release/defense-rc2` `f19ee07`)**: in `frontend/src/features/auth/schemas.ts:9`, changed `registerSchema.password` from `text(8, 128)` to `text(10, 128)` → `npx vitest run src/lib/validation.test.ts` failed `2/28` tests (`registration password length 8` AssertionError `expected false to be true`, and `normalizes email...` `ZodError: validation.tooShort` on 8-char password) → `git checkout -- frontend/src/features/auth/schemas.ts` reverted cleanly → re-run passed `28/28`. Also verified full local frontend suite (`lint`, `format:check`, `typecheck`, `i18n:check` 3/3, `legal:check` 2/2, `rules:check` 32/32, `vitest run` 41 files / 675 tests, `build` 1.02s). *(Note: solo check by Zayid, not the live 5-member mock session.)*
- **Khalil (`kqaddour`), Nader (`nakhalil`), Ahmad (`aradwan`):** Own `Defense prep` rows (`G/H/I`) and live rehearsal exercises remain pending team completion (`"fill your own row in Defense prep"`).

## Team walkthrough and live-change attendance (fill during the team session)

| Person | Module / code trace | Own/unseen change & result | Check and observed result | Remaining gap / due |
| --- | --- | --- | --- | --- |
| Zayid (`zsid-ele`) | Frontend (`FE-01..11, 13, 27`), PM (`PM-00/01`, `DOC-04/07`), QA (`QA-03/04`); solo trace & test-run file `WOZU_TestRun_v1.0.0-rc.1_zsid-ele_2026-12-28.xlsx` | **Verified solo (2026-12-28):** `frontend/src/features/auth/schemas.ts:9` (`text(8,128)` → `text(10,128)` → fail 2/28 → `git checkout` → pass 28/28) | Frontend CI checks + 675/675 tests + `DEF-02` + `DEF-06` pass (`f19ee07`); live Docker stack & Edge UI-02 blocked on Windows host without Docker/WSL2 | Team mock walkthrough, unseen peer change, and live stack run on Docker host |
| Khalil (`kqaddour`) | Not held | Pending (`Defense prep` row empty) | Pending | Approve `PR #121`; fill `Defense prep` row; confirm defense presence |
| Nader (`nakhalil`) | Not held (prior nov30/dec6 feature notes & 803/803 pytest at `9b07e71` recorded) | Pending (`Defense prep` row empty) | Pending | Fill `Defense prep` row; confirm defense presence; final `rc.2` timed check |
| Ahmad (`aradwan`) | Not held | Pending (`Defense prep` row empty) | Pending | Fill `Defense prep` row; confirm Arabic legal/UI review (`I18N-03`) & defense presence |
| Burhan (`byul-byul`) | Not held (`Defense prep` `I2` planned exercise entered in r3 sheet; Dec 20 sweep ran on `f19ee07`) | Planned in r3 (`I2`); mock rehearsal not held | Automated sweep `0/276` console errors on Chromium 161 / Firefox 162 / WebKit 27.2 (`docs/browsers.md`) | Fill `G2`/`H2`; manual Edge/Safari pass (`M16`) if claimed; final stack re-checks + intra push |

## Timed demo evidence

Date/time/timezone: pending 5-member team session. Attendees: pending (all 5 must attend evaluation). Commit: pending `PR #121` merge to `main`.
College allowance: pending. Actual start/end and elapsed: pending.
Browser names/versions and seed state: pending final Docker stack verification (local Windows host recorded Chrome `159.0.8154.113`, Edge `159.0.4402.78`; Dec 20 macOS sweep recorded Chromium `161.0.8219.4`, Firefox `162.0.1`, WebKit `27.2`).

| Script segment | Actual duration | Result / evidence | Fix owner and PR | Recheck |
| --- | --- | --- | --- | --- |
| Setup / security (`SET-01..07`, `SEC-*`, `DEF-01..06`) | Not held live | Repo checks `DEF-02`, `DEF-06` verified 2026-12-28 (`f19ee07`); `DEF-01`/`DEF-03`/`SET-*`/`SEC-*` require `#121` merge + Docker host | Khalil (#121 review) + Burhan (Docker host) | Pending |
| Users / profile / auth (`AUTH-*`, `PROF-*`, `FRI-*`) | Not held live | Zod boundary live-change & unit tests verified (`28/28` + `675/675`) | Zayid + Khalil | Pending |
| Jobs / applications / media (`JOB-*`, `APP-*`, `VID-*`) | Not held live | Unit/component suites pass (`675/675`) | Ahmad + Nader + Zayid | Pending |
| Chat / game (`CHAT-*`, `GAME-*`) | Not held live | Dec 1–5 HTTPS checks by Nader (`fbaf7de`, `2d467a0`, `42ece52`); `rules:check` 32/32 | Ahmad + Nader + Khalil | Pending |
| Languages / RTL / browsers (`I18N-*`, `UI-*`) | Not held live | `i18n:check` 3/3 + `legal:check` 2/2 pass; Dec 20 sweep 0/276 console errors in Chromium/Firefox/WebKit (`docs/browsers.md`); manual Edge/Safari & Arabic legal review open | Zayid + Ahmad (`I18N-03`) + Burhan (`UI-02` Edge/Safari) | Pending |
| Monitoring / backups / Dynamic (`/m`, `MON-*`, `BAK-*`, `DYN-*`) | Not held live | Dec 20 `#121` sweep covered 25 `/m` pages in EN/AR; live stack re-check pending | Burhan + Nader | Pending |

Close QA-04 only after all five members have completed the walkthrough, filled `Defense prep`, confirmed defense attendance, and verified the final stack pass before pushing to intra.

## Historical log (Nov 30 – Dec 28)

- **November 30:** Nader reviewed agenda/patterns in PR #111; no live meeting held yet.
- **December 3–5:** #113 (Dynamic mode), #115 (owner job actions), #117 (guest Candidates fallback), #118 (joke removal) merged onto `main` (`2fc9d3e`).
- **December 6:** Nader supplied dated HTTPS multi-user feature runs (`fbaf7de` Dec 1, `2d467a0` Dec 3, `42ece52` Dec 5) via [PR #110 comment 7454128487](https://github.com/Khalil-QadDoura/ft_transcendence/pull/110#issuecomment-7454128487).
- **December 20:** `v1.0.0-rc.1_r3.xlsx` workbook created (`Evaluation scale`, `Modules`, `Defense prep`); automated Playwright sweep + defense fixes pushed to `release/defense-rc2` (`PR #121`, `f19ee07`).
- **December 28:** Zayid completed solo frontend suite re-verification (`675/675` tests, build `1.02s`), live-change verification (`schemas.ts:9`), `WOZU_TestRun_v1.0.0-rc.1_zsid-ele_2026-12-28.xlsx`, and updated `QA-03`/`QA-04` PR branches (`#110`/`#111`) ahead of team final check and intra handoff.
