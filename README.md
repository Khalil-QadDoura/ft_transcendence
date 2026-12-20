*This project has been created as part of the 42 curriculum by bhajili, kqaddour, nakhalil, zsid-ele, aradwan.*

# WOZU Web

## Description

**WOZU Web** is a job platform for the web. A candidate applies to a job with a short video instead of a CV, talks to employers in real-time chat, and can play a social-deduction mini-game called the Turing Duel. The project is a new backend and a new web frontend, built on top of the WOZU backend as a reference.

**Goal:** a complete web application (frontend, backend, database) that meets the ft_transcendence subject and runs with a single command: `make` starts 18 services in Docker behind one HTTPS origin.

This README describes `main` at release v1.0.0.

**Key features** (the [Features List](#features-list) has every feature with its authors):

- Video-based job applications instead of CVs: a candidate records an intro video in the browser, an AI worker moderates it, and employers review applications with the video.
- Job search with keyword, distance, salary, schedule and urgency filters, on a list or a map.
- Real-time chat, friends and live online status between candidates and employers.
- Turing Duel: a multiplayer game for up to 5 players in which humans and hidden bots chat, and each human guesses who is a bot. The full rules are in [docs/game/turing-duel-rules.md](docs/game/turing-duel-rules.md).
- Two ways to use the same app: **Classic mode** (pages, header and footer) and **Dynamic mode** under `/m` (video first, role first, a tab bar).
- Five languages (Arabic right-to-left, English, Azerbaijani, Turkish, Russian).
- Security and operations: a WAF (ModSecurity), secrets in HashiCorp Vault, monitoring with Prometheus and Grafana, a status page and daily backups.

Planning documents (roles, module plan, API contract, infrastructure) are in [docs/](docs/README.md).

## Instructions

Everything runs in containers; the host needs no Node.js, Python or PostgreSQL. One command, `make`, takes a fresh clone to a running site.

### Prerequisites

- **Docker Engine 25 or newer** (the health checks use `start_interval`, which Engine 24 refuses) with **Docker Compose v2** (`docker compose`). Docker Desktop for Mac or Windows includes both.
- **make**, **bash**, **openssl** (`make` uses openssl to generate the secrets in Vault and the certificate) and **python3 3.9 or newer** (`make` reads Vault's answers with it while it initializes and unseals Vault).
- Free host ports **443** (HTTPS) and **80** (redirect to HTTPS). Only the proxy publishes ports. If one is taken, start with `HTTPS_PORT=8443 make` (or set `HTTPS_PORT` / `HTTP_PORT` in `.env` and run `make`): `make` writes the port into the public URLs in `.env` (`FRONTEND_BASE_URL`, `MINIO_EXTERNAL_ENDPOINT`), and every URL below then needs `:8443`, the redirect URI registered for login with 42 too (`https://localhost:8443/api/auth/oauth/42/callback`).
- Resources: about 2.5 GB of memory for the running stack (18 containers after `make`: the 19 services of `docker-compose.yml` without the one-shot `minio-init`; measured with `docker stats --no-stream` at about 1.4 GB idle on 2026-12-20, about 2.2 GB on 2026-11-24 with more activity; the largest are `grafana` and `worker`); give Docker at least 4 GB, because building the images needs more than running them. Allow several GB of disk for images and volumes. The first `make` downloads the images and builds the frontend and backend, so it needs internet access and takes a few minutes.

### Run it

1. Clone the repository and go into it:

   ```sh
   git clone https://github.com/Khalil-QadDoura/ft_transcendence.git
   cd ft_transcendence
   ```

2. Run `make`. It is the same as `make env ports up` and does this, in order:
   - `make env` creates `.env` from `.env.example`: settings only, no secret (`make vault-init` below generates the secrets in Vault). `.env` is readable by its owner only and is never committed. If `.env` already exists, no line of it changes; only keys that `.env.example` gained since are appended.
   - `make ports` writes the HTTPS port into the public URLs in `.env` (`FRONTEND_BASE_URL`, `MINIO_EXTERNAL_ENDPOINT`) when `HTTPS_PORT` is not 443, and removes it again when it is 443 (`scripts/ports.sh`).
   - `make certs` creates a self-signed certificate for `localhost` in `infra/proxy/certs/` (kept if it already exists).
   - `make vault-init` starts Vault alone and runs `scripts/vault-init.sh`. The first time, it initializes Vault (3 key shares, 2 of them unseal it) and writes the key shares and the root token to `scripts/vault-keys.local`, readable by its owner only and never committed. Every time, it unseals Vault, which starts sealed after each container start, and applies its configuration (secrets store, AppRole roles and policies, audit log). It also generates every missing secret in Vault with `openssl rand` (JWT key, internal API key, database password, MinIO user and password, Grafana admin password); a secret still found in an older `.env` (`OPENAI_API_KEY` and `FT_CLIENT_SECRET` included) is moved into Vault and its line removed. Three Vault Agent sidecars render each service's own secrets into an in-memory volume (see [docs/infra/vault.md](docs/infra/vault.md)). Keep that file: without it a sealed Vault cannot be unsealed.
   - `docker compose up -d --build --wait` builds the images, starts the 18 services and returns once every one is running and healthy (the one-shot `minio-init` creates the file bucket and exits). It fails if a service exits. The `backup` service takes a first backup at start when it finds none from the last 24 hours.
   - At the end it prints the address of the site and of the mail inbox.

   ```sh
   make
   ```

3. Open <https://localhost/>. The browser warns about the certificate because it is self-signed; accept it once. (With another `HTTPS_PORT`, use `https://localhost:<port>/`.)
4. Sign up at `/register`. The verification email does not go to a real mailbox: it lands in Mailpit at <https://localhost/mail/>. Open the message, follow its link, then log in at `/login`.

`OPENAI_API_KEY` is the only value added by hand, and only for video moderation. The site starts without it. Put it in its empty line in `.env` and run `make`: it moves the key into Vault and empties the line again.

After a restart of Docker or of the machine, Vault is sealed and the agents and the services that wait for their secrets are unhealthy; run `make` once: it unseals Vault and restarts the agents (and then the services) that are not healthy yet.

### Addresses

| What | Address | Notes |
| --- | --- | --- |
| The app (Classic mode) | <https://localhost/> | Frontend, with the API under `/api` and WebSockets under `/ws` on the same origin |
| The app (Dynamic mode) | <https://localhost/m> | The same app, video first; **Settings › Classic mode** goes back ([frontend/docs/dynamic-mode.md](frontend/docs/dynamic-mode.md)) |
| API documentation | <https://localhost/api/docs> | Swagger UI (public because the stack runs with `ENV=dev`) |
| Status page | <https://localhost/status> | Public, shows each component as up or down |
| Game rules | <https://localhost/game/rules> | Rules of the Turing Duel |
| Privacy Policy | <https://localhost/privacy> | |
| Terms of Service | <https://localhost/terms> | |
| Mail inbox (Mailpit) | <https://localhost/mail/> | Every email the app sends, including the verification link |
| Grafana | <https://localhost/grafana/> | User `admin`; the password is generated in Vault by `make`: `docker compose exec grafana cat /run/vault/admin-password` |

### Demo accounts

Once `make` finishes, run `make seed` to load demo data (2 employers with companies and logos, 4 candidates with avatars, 20 open jobs (10 in Abu Dhabi, 10 in Baku) and 2 draft jobs, applications in every status except `withdrawn` (submitted, viewed, shortlisted, contacted, hired, rejected; a withdrawal is left for a live demo), friendships, direct conversations, and approved intro videos). It never runs automatically on startup and is safe to re-run (idempotent). Add `moderate=1` (`make seed moderate=1`) if `OPENAI_API_KEY` is set and you also want one pending sample video queued to the worker.

All demo accounts share the same demo-only password: `WozuDemo2026!`

| Role | Email | Notes |
| --- | --- | --- |
| Employer (Abu Dhabi) | `employer1@wozu.demo` | Owns **Falcon Robotics AE** (10 open jobs + 1 draft, applicant chats) |
| Employer (Baku) | `employer2@wozu.demo` | Owns **Caspian Cloud Systems** (10 open jobs + 1 draft, hired candidate) |
| Candidate | `candidate1@wozu.demo` | Full-Stack Engineer; Grade A posted pitch + rejected sample video, unread chats |
| Candidate | `candidate2@wozu.demo` | DevOps & SRE Specialist; Grade A posted pitch, hired & incoming friend request |
| Candidate | `candidate3@wozu.demo` | Product Designer; Grade B posted pitch, shortlisted application |
| Candidate | `candidate4@wozu.demo` | Junior Backend Developer; Grade B posted pitch, submitted & rejected applications |

To wipe all app rows/media and re-seed from scratch at any time, run `make reset-demo`.

### Tests and checks

- `make test`: runs the backend `ruff check`, `ruff format --check` and `pytest` in a throwaway container, against a separate test database and its own Redis, then the frontend lint, format check, type check and unit tests. It fails if any backend test is skipped. It needs `.env` (it creates it) and the Docker images, but not the whole site: since INF-13 the tests read their database URL and MinIO keys from Vault, so it first starts and unseals Vault (as `make` does), then starts `vault-agent-api`, `db`, `minio` (with `vault-agent-infra`) and `redis-test`.
- `make waf-check`: the WAF in both directions: seven attack probes must get the WAF's 403, and a corpus of normal traffic (sign-up, profile, jobs, chat, uploads, a game round, Grafana) must never get it ([docs/infra/waf.md](docs/infra/waf.md)). Needs the running stack and python3 3.9 or newer; runs in CI.
- `make https-check`: the routes of the one HTTPS origin: frontend, `/api`, the `/ws` handshake, the redirects, and the internal routes returning 404. Needs the running stack.
- `make files-check`: file upload and download through `/files` with presigned URLs. Needs the running stack and `curl`.
- `make mail-check`: register, find the email in Mailpit, follow its link, verify, log in; deletes the message afterwards. Needs the running stack.
- `make images-check`: fails if an image in compose, a Dockerfile or a CI workflow is not pinned by tag and digest. Needs no running stack.
- `make secrets-check`: no secret in any commit of any branch, with gitleaks on a fresh mirror clone, so it never reads `.env`; prints `REDACTED` instead of a value. Needs no running stack, only Docker and git.
- `make metrics-check`: every Prometheus target is up and returns data; the five alert rules pass `promtool check rules` and `promtool test rules` and are loaded. Needs the running stack, `curl` and python3 3.9 or newer.
- `make grafana-check`: Grafana login, security settings, data source, both dashboards and the Firing alerts panel. Needs the running stack, `curl` and python3 3.9 or newer.
- `make vault-check`: Vault is initialized, unsealed and configured; each AppRole role (`api`, `worker`, `infra`) reads only its own path; the three agents are healthy and each service has only its own secret files, on tmpfs; no secret is left in `.env`; the audit log holds no credential in clear; no host port. Needs the running stack.
- `make backup-check`: runs `make backup`, then checks the newest database dump (every app table) and files copy (object count, one checksum), the catch-up at start, retention (none older than 7 days, at most 7) and that the backups are neither published nor reachable through the proxy. Needs the running stack.
- `make alert-demo`: not a check, a manual demo (not in CI). It stops Redis, prints the seconds until the RedisDown alert fires, keeps Redis down 25 s more so the Grafana "Firing alerts" panel shows it (`ALERT_HOLD_SEC=0 make alert-demo` skips that), starts Redis again and prints when the alert is resolved. Redis is started again however it ends. Needs the running stack.
- `make anonymise-deleted`: not a check. It runs the second stage of account deletion now instead of at the worker's nightly run: accounts deleted more than 30 days ago are anonymised; `days=0` takes every deleted account (for a demo). Needs the running stack.
- `make schema-diagram`: not a check. It regenerates `docs/db/schema.svg` (the picture in [Database Schema](#database-schema)) from the migrations; run it after a migration changes the schema.

### Stop, logs and reset

| Command | What it does | What it deletes |
| --- | --- | --- |
| `make down` | Stops the stack. | Containers and the network. **Keeps** the data volumes, `.env` and the certificate. The Mailpit inbox is lost (it lives in its container). |
| `make logs` | Follows the last 100 log lines of every service; `make logs s=api` follows one. Ctrl-C stops following, the stack keeps running. | Nothing. |
| `make logs-reset` | Empties the logs by removing stopped containers and recreating the running ones. The new Vault container starts sealed, so it unseals Vault again with `scripts/vault-init.sh`. | Logs and the Mailpit inbox. **Keeps** the data volumes. Meant to be run at least weekly, so logs stay at most 30 days. |
| `make seed` | Loads demo users, companies, 20 open and 2 draft jobs, applications, friendships, chats and approved pitch videos (idempotent). | Nothing (keeps existing data). |
| `make reset-demo` | Truncates app tables, deletes uploaded/seeded objects and re-runs `make seed`. | All database rows and bucket files in MinIO. **Keeps** `.env`, secrets and metrics. |
| `make fclean` | Full clean-up. | **All data**: containers, the volumes (database, Redis, files and videos in MinIO, Prometheus metrics, Grafana, Vault, and every backup), the images built here (and the frontend test image) and the certificate in `infra/proxy/certs/`. It moves `scripts/vault-keys.local` aside to `scripts/vault-keys.local.stale-<UTC time>`, because its Vault is gone. **Keeps** `.env` (settings only) and downloaded base images. The secrets go with the Vault volume; type `OPENAI_API_KEY` into `.env` again before the next `make`. |
| `make re` | `make fclean`, then `make`. | The same as `make fclean`, then a fresh start from scratch. |

`make fclean` and `make re` cannot be undone: every account, video and message is lost, and so is every backup. The next `make` generates new secrets in the new Vault.

After `make fclean` (or `make re`), type `OPENAI_API_KEY` and the 42 client secret `FT_CLIENT_SECRET` into `.env` again before `make`: `make` moved them into Vault and emptied their lines, and `make fclean` deletes the Vault volume. `FT_CLIENT_ID` is not a secret and stays in `.env`.

### Backups and restore

The `backup` service copies the app database (`pg_dump`) and the file bucket into the `backups` volume every day at 03:00 Asia/Dubai, and once at start when the newest copy is 24 hours old or more. Each copy is verified before it is kept; copies older than 7 days are deleted, and at most 7 are kept. `make backup` takes one now, `make backup-list` lists them, and `make restore BACKUP=latest` (or a timestamp from the list) puts one back after asking. The copies are on the same machine as the data, so they do not survive losing the machine. What is copied, the restore steps and the tested runbook: [docs/disaster-recovery.md](docs/disaster-recovery.md).

## Resources

### Documentation used

- **Frontend:** [React](https://react.dev/), [Vite](https://vite.dev/guide/), [Tailwind CSS](https://tailwindcss.com/docs), [i18next](https://www.i18next.com/) and [react-i18next](https://react.i18next.com/), [Leaflet](https://leafletjs.com/reference.html) with [OpenStreetMap](https://www.openstreetmap.org/copyright) and its [tile usage policy](https://operations.osmfoundation.org/policies/tiles/).
- **Backend:** [FastAPI](https://fastapi.tiangolo.com/), [SQLAlchemy 2.0](https://docs.sqlalchemy.org/en/20/) (asyncio extension) and [Alembic](https://alembic.sqlalchemy.org/), [PostgreSQL 15](https://www.postgresql.org/docs/15/) and [PostGIS](https://postgis.net/documentation/), [Redis](https://redis.io/docs/), the [42 API documentation](https://api.intra.42.fr/apidoc) for the OAuth 2.0 login.
- **Infrastructure:** [Docker](https://docs.docker.com/) and [Docker Compose](https://docs.docker.com/compose/), [ModSecurity v3](https://github.com/owasp-modsecurity/ModSecurity/wiki) and the [OWASP Core Rule Set](https://coreruleset.org/docs/), [HashiCorp Vault](https://developer.hashicorp.com/vault/docs) (AppRole, Vault Agent), [Prometheus](https://prometheus.io/docs/) (alerting rules, `promtool`), [Grafana](https://grafana.com/docs/grafana/latest/) (provisioning), [Playwright](https://playwright.dev/docs/intro) for the cross-browser sweep.
- **Project:** [the ft_transcendence subject](docs/ft_transcendence.subject.txt) and the WOZU reference backend described in [docs/reference/wozu-backend.md](docs/reference/wozu-backend.md).

### AI usage

Each member's use of AI is listed below, as the member reported it or as their pull requests state it. Every owner reviewed, tested and can explain their AI-assisted work, and no pull request was merged without a teammate's review and a green CI.

- **Claude (claude.ai and Claude Code), used by Burhan (byul-byul):**
  - planning: the plan documents in `docs/` (roles, module plan, API contract, infrastructure plan) and the decisions log, reviewed by the team;
  - the Trello card plan and every card text (scope, dependencies, "Done when"), approved by Burhan as Product Owner;
  - infrastructure code: INF-01 to INF-16 (proxy and WAF, compose and Makefile, CI, monitoring and alerts, Vault, backups, status page) with their check scripts;
  - Dynamic mode (#113) and the defense fixes (#121);
  - documents: the Privacy Policy and Terms of Service drafts (DOC-01, DOC-02), the Turing Duel rules (DOC-08) and the game rules page (FE-34), the README sections (DOC-03, DOC-05, DOC-06, this version);
  - reviews of teammates' pull requests, the test cases of the test-case workbook, and the automated cross-browser sweep (the Playwright run and its results in [docs/browsers.md](docs/browsers.md)).
- **Claude Code, used by Khalil:** Khalil's backend cards (BE-01 to BE-14 and BE-34) were written and tested with Claude Code, an AI assistant, which also checked his teammates' pull requests and drafted his reviews; each of his PRs and reviews says so. It also wrote a plain-words explanation of each card for him.
- **Claude, Gemini and Codex, used by Nader:** boilerplate routes, schemas and tests (BE-20 to BE-33, BE-35, FE-14, FE-31), the seed dataset helpers (BE-32), the QA-02 concurrency suite, audits of the API and WebSocket contracts during reviews, and study notes. He reports manual inspection, `ruff`, and runs against real PostgreSQL, Redis and MinIO before each merge.
- **Codex, used by Zayid:** the React scaffold (FE-01, #1), the shared form validation (FE-03, [frontend/docs/form-validation.md](frontend/docs/form-validation.md)), the PM-01 process documents, and the November 8 review of the README skeleton (checking the required sections).
- **Ahmad:** his pull requests do not name an AI tool, and no usage record was supplied for this README.

Separately from the tools above, the app itself calls the OpenAI API to moderate intro videos (module M9).

## Team Information

| Member | 42 login | GitHub | Role(s) | Responsibilities |
| --- | --- | --- | --- | --- |
| Burhan | bhajili | byul-byul | Product Owner + Developer (DevOps) | Product vision, backlog priorities, acceptance of finished cards, README, legal pages and game rules content; Docker, nginx + ModSecurity / TLS, CI, monitoring, Vault, backups; Dynamic mode; the release check, the cross-browser sweep and the defense fixes. Modules: M12, M13, M14 |
| Khalil | kqaddour | Khalil-QadDoura | Technical Lead + Developer (Backend A) | Backend architecture and API contract, stack decisions, review of critical PRs, code quality rules, branch protection on `main` (repository admin). Modules: M1, M2, M4, M5, M9 (upload side), M15; M7, M8, M18 (game server: room socket, votes, scoring, results) |
| Nader | nakhalil | NaderZico | Developer (Backend B) | Backend test infrastructure, companies, friends, chat, jobs, applications, the game queue and bots, the moderation worker, metrics, health check and demo data. Modules: M2, M3, M4, M5, M6, M9, M12, M14; M7, M8, M18 (matchmaking, bots, disconnects, lobby) |
| Zayid | zsid-ele | zayidelkhair | Project Manager / Scrum Master + Developer (Frontend A) | Runs the Trello board, tracks deadlines, blockers and review handoffs; frontend scaffold, forms, account, profile, friends, employer job management and languages. Modules: M1, M3, M4, M10, M11; M16 browser documentation (not counted yet, see [Modules](#modules)) |
| Ahmad | aradwan | a7mdwr | Developer (Frontend B) | API client, UI components, WebSocket client, job search, chat, videos, applications and the game room screens. Modules: M1, M2, M3, M6, M9; M7, M8, M18 (game room, reload recovery, connection state: #86, #88, #98) |

Module numbers are those of the [Modules](#modules) table. Each member's own account of their work is under [Individual Contributions](#individual-contributions).

## Project Management

**Roles and task distribution.** The team divided the work by ownership: Burhan is Product Owner and owns the infrastructure; Khalil is Technical Lead and Backend A; Nader is Backend B; Zayid is Project Manager / Scrum Master and Frontend A; Ahmad is Frontend B. The [backlog](docs/plan/backlog.md) gives each card one owner and its dependencies, and the [decisions log](docs/plan/overview.md) records every product and technical decision with its date and who took it. Work ran in four sprints from November 4 to November 28, followed by fixes and preparation for the defense in December.

**Trello.** The [Trello board](https://trello.com/b/E3788fBx/fttranscendence) is the work tracker, with the lists **Backlog → To Do → In Progress → Review → Done** ([board guide](docs/plan/board.md)). Every card title starts with its card ID (`INF` infrastructure, `BE` backend, `FE` frontend, `DOC` documents, `PM` project management, `QA` tests and rehearsal), and the card has an owner, a sprint, a priority, its dependencies and a "Done when" checklist. The card ID is the prefix of the branch (`feat/FE-06-i18n-setup`, `fix/…`, `docs/…`) and the suffix of each commit message (`<type>(<scope>): <summary> (<CARD-ID>)`), so the board and the Git history tell the same story. A card moves to Done when its PR is merged and its checklist is complete.

**GitHub.** Each card gets one branch and one pull request that links the card and describes the change and how it was checked. Every PR is reviewed by at least one teammate, usually from the other pair (frontend reviews backend and the reverse), and every one of the merged PRs has a teammate's approval. Branch protection on `main` requires one approving review and a green `ci-ok` check. CI ([ci.yml](.github/workflows/ci.yml)) runs on every pull request and picks the jobs the changed files need: backend lint and tests, frontend lint, type check and tests, an auth integration job, and a `stack` job that runs `make` on a clean runner, then `make test` and the HTTPS, mail, files, images, metrics, Grafana, Vault, backup and WAF checks.

**Communication.** The team's WhatsApp group was the channel for daily coordination, Trello card comments for questions on a card, and GitHub reviews for code feedback.

**Testing before the defense.** Besides the automated tests, the team kept a test-case workbook (manual test cases per feature), and before the defense an automated cross-browser sweep drove the real stack in Chromium, Firefox and WebKit: 276 page loads per browser checked for console errors, plus layout, legal pages, input validation, real-time and game flows. Its findings were fixed in the release branch (#121); the results are in [docs/browsers.md](docs/browsers.md).

**What was planned and not kept.** A 30-minute weekly sync and a daily written update were planned in the [sprint routine](docs/plan/sprint-routine.md); in practice the team coordinated in the WhatsApp group and in pull request reviews instead of holding a fixed weekly meeting.

## Technical Stack

Versions are the ones pinned in `docker-compose.yml`, the Dockerfiles and the lock files. Every image is pinned by tag and digest (`make images-check`).

| Component | Technology | Why |
| --- | --- | --- |
| Frontend | React 19, TypeScript 5.9, Vite 8 (built with Node 24, served as static files by nginx) | A typed component UI with a fast build; the team knows React. |
| Styling | Tailwind CSS 4 | Utility classes keep styles next to the components and need no separate design-system code. |
| Routing and data | React Router 7, TanStack Query 5 | Client-side routes with a fallback to `index.html`; Query caches and refreshes server data instead of hand-written state. |
| Languages | i18next 26 with react-i18next 17 | Five languages (AR, EN, AZ, TR, RU) with a mirrored right-to-left layout for Arabic, as the language modules require. |
| Map | Leaflet 1.9.4 with OpenStreetMap tiles | The jobs map in Dynamic mode; loaded as a lazy chunk, so the list view never contacts the tile servers. No API key and no paid map service. |
| Backend | FastAPI 0.162 on Python 3.11, Pydantic 2, uvicorn | Async, typed request and response models, and an OpenAPI contract the frontend types are generated from. |
| ORM and migrations | SQLAlchemy 2.0 (async, asyncpg), Alembic | The schema is code: each change is a migration that runs at start (`alembic upgrade head`). |
| Database | PostgreSQL 15 with PostGIS 3.4 | The data is relational (users, companies, jobs, applications, chats) and needs constraints and foreign keys; PostGIS gives the radius search for jobs, and built-in full-text search (`tsvector`) gives the keyword search, with no extra search service. |
| Cache and pub/sub | Redis 7.4 | Fans WebSocket events out between API workers (pub/sub), keeps presence, one-time WebSocket tickets and locks, and is the Celery broker. |
| Real time | Native WebSocket (`/ws`, `/ws/game`), one-time ticket authentication | No library needed in the browser; the ticket (`POST /api/ws/ticket`) keeps the access token out of URLs and logs. |
| Object storage | MinIO (S3 API; `pgsty/minio` rebuild of the upstream release) | Videos and pictures go to the browser by presigned URLs, so uploads skip the API, and the S3 API means the code does not depend on MinIO. Reached through the proxy at `/files`. |
| Mail in development | Mailpit 1.33 | Catches every outgoing email, so a verification link can be followed without a paid mail service or sending user data to a third party. At `/mail/`. |
| Worker | Celery 5.7 with beat, on Redis, same image as the API (with `ffmpeg`) | Video moderation (OpenAI) must not block a request. The `worker` service runs by default (BE-29): it moderates uploaded videos, picks up stuck ones, anonymises deleted accounts every night (BE-34) and writes a heartbeat to Redis that its health check and `/api/health` read. |
| Front proxy and WAF | nginx with ModSecurity v3 and OWASP CRS 4 (image `owasp/modsecurity-crs` 4.30) | One HTTPS origin for everything: no CORS and no mixed content, and one place for TLS, the WAF and blocking internal routes. The WAF blocks: `SecRuleEngine On` at paranoia level 2 with narrow per-path exclusions, and a matching request gets a 403 (`make waf-check`; [docs/infra/waf.md](docs/infra/waf.md)). |
| Monitoring | Prometheus 3.16, postgres-exporter, redis_exporter, cAdvisor, Grafana 13.3 | Prometheus pulls metrics every 15 s from the API and the exporters and keeps them 30 days (at most 1 GB); Grafana shows two provisioned dashboards, "WOZU API" and "WOZU Infrastructure". Five alert rules (Redis down, a target down, API 5xx share, API p95 latency, monitoring disk), unit-tested with `promtool test rules`, show in a "Firing alerts" panel; `make alert-demo` stops Redis to show one fire and resolve. No host port; Grafana is reached through the proxy. |
| Secrets | HashiCorp Vault 2.2.2 (server mode, file storage) and three Vault Agents | Keeps secrets out of `.env` and Git. `make` initializes and unseals Vault and generates the secrets in it; it has a KV v2 store, AppRole roles for `api`, `worker` and `infra`, each with its own policy, and an audit log (`make vault-check`). Each Vault Agent renders only its services' secrets into in-memory volumes; `.env` keeps settings only. |
| Backups | `backup` service: `pg_dump` / `pg_restore` 15 and MinIO's `mc`, built from the `db` and `minio` images | Recovery from a broken volume, a bad migration or a mistaken delete: a verified daily copy of the database and the files, 7 days kept, and `make restore` (`make backup-check`). Same machine only; see [Backups and restore](#backups-and-restore). |
| CI | GitHub Actions, one workflow (`ci.yml`) with a `ci-ok` gate | One required check on `main`; jobs run only for the parts a pull request changed, and the `stack` job runs `make` on a clean runner. |

### Architecture

```mermaid
flowchart LR
    browser([Browser])

    subgraph host["Docker network (only the proxy publishes ports 80 and 443)"]
        proxy["proxy<br/>nginx + ModSecurity<br/>one HTTPS origin"]

        frontend["frontend<br/>static files"]
        api["api<br/>FastAPI"]
        minio[("minio<br/>S3 files")]
        grafana["grafana"]
        mailpit["mailpit"]

        db[("postgres<br/>PostGIS")]
        redis[("redis")]
        worker["worker<br/>Celery + beat"]
        vault["vault<br/>secrets store"]
        agents["vault-agent-api, -worker, -infra<br/>secrets into in-memory files"]
        backup["backup<br/>daily pg_dump + mc"]

        prometheus["prometheus"]
        exporters["postgres-exporter<br/>redis-exporter<br/>cadvisor"]
    end

    browser -->|HTTPS| proxy
    proxy -->|"/"| frontend
    proxy -->|"/api and /ws*"| api
    proxy -->|"/files"| minio
    proxy -->|"/grafana/"| grafana
    proxy -->|"/mail/"| mailpit

    api --> db
    api --> redis
    api --> minio
    api -->|SMTP| mailpit

    worker --> redis
    worker --> db
    worker --> minio

    backup --> db
    backup --> minio

    agents --> vault
    agents -.-> api & worker & db & minio & grafana & backup

    prometheus -->|"scrape /metrics"| api
    prometheus --> exporters
    grafana --> prometheus
```

The browser talks to one origin, `https://localhost`, and only the proxy publishes host ports. The proxy terminates TLS, runs ModSecurity on every request and sends each path prefix to one service: `/` to the frontend, `/api` and `/ws*` (WebSockets) to the API, `/files` to MinIO, `/grafana/` to Grafana and `/mail/` to Mailpit. Because the frontend, the API and the file URLs share one origin, there is no CORS. Presigned upload and download URLs point at `/files` on the same origin, so file bytes go from the browser through the proxy to MinIO without passing through the API. The proxy answers 404 for `/_internal*` and `/metrics*` (also under `/api`), so those routes stay inside the Docker network; Prometheus reads the API's metrics there. The API uses PostgreSQL for data, Redis for pub/sub, presence and tickets, MinIO for files and Mailpit for email; the worker uses Redis as its broker and the same database and storage. The backup service reads the database and the bucket and writes its copies into its own volume, `backups`. Vault runs in the network with no port and no proxy route; `make` unseals it. Three Vault Agent sidecars log in to it with their own AppRole and render each service's secrets into an in-memory volume mounted into that service only (`vault-agent-api` for the API, `vault-agent-worker` for the worker, `vault-agent-infra` for the database, MinIO, Grafana, postgres-exporter and the backup service); `.env` keeps settings only (INF-13).

## Database Schema

The data lives in PostgreSQL 15 with PostGIS: 17 tables, created by the Alembic migrations in `backend/alembic/versions/` (the SQLAlchemy models are in `backend/app/<domain>/models.py`).

![Database schema of WOZU Web: every table with its columns and types, and the foreign keys between them](docs/db/schema.svg)

**How to read the diagram.** Each box is a table: its columns in order, the type in brackets, `NOT NULL` when a value is required, the primary key underlined. Each dashed line is a foreign key, from the `id` it points at to the column that holds it; the label at each end says how many rows can be there: `1`, `{0,1}` (the column may be empty) or `0..N`. To see it larger, open [docs/db/schema.svg](docs/db/schema.svg).

**Generated, never drawn by hand.** `make schema-diagram` (the script `scripts/gen-schema-diagram.sh`, Docker only, no `.env`) starts a throwaway PostgreSQL + PostGIS from the stack's image, runs `alembic upgrade head`, and draws every table of the resulting database with [eralchemy](https://github.com/eralchemy/eralchemy) and Graphviz into `docs/db/schema.svg`, then removes what it started. After a migration that changes the schema, run it again and commit the new picture.

**In every table:** `id` BIGINT primary key, numbered by the database; `created_at` and `updated_at` TIMESTAMPTZ, filled in by the database. A status or a type with a fixed list of values is a PostgreSQL enum (for example `user_status`: `active`, `deleted`). The app does not delete users, companies, jobs or videos; it marks them `deleted` (soft delete). "On delete" says what happens to a row when the row it points at is deleted: CASCADE deletes it too, SET NULL keeps it and empties the link.

**Accounts and friends**

| Table | Purpose | Key fields and types | Relations (on delete) |
| --- | --- | --- | --- |
| `users` | One account, candidate or employer | `email` VARCHAR(255), unique; `password_hash` VARCHAR(255); `is_email_verified` BOOLEAN; profile: `first_name`, `last_name` VARCHAR(50), `position` VARCHAR(100), `birth_date` DATE, `bio` VARCHAR(500), `avatar_object_key` VARCHAR(500); `token_version` INTEGER; `status` user_status (`active`, `deleted`) | Almost every other table points here |
| `refresh_tokens` | One refresh token given out at login or refresh; the token itself is not stored | `jti` VARCHAR(64), unique (the token's id); `token_version` INTEGER; `expires_at` TIMESTAMPTZ; `revoked` BOOLEAN | `user_id` → `users` (CASCADE) |
| `password_reset_tokens` | One "forgot password" link, usable once | `token` VARCHAR(64), unique; `expires_at` TIMESTAMPTZ; `used_at` TIMESTAMPTZ | `user_id` → `users` (CASCADE) |
| `friendships` | A friend request, then the friendship | `requester_id`, `addressee_id` BIGINT; `status` friendship_status (`pending`, `accepted`, `declined`); never with oneself; one pending or accepted row per pair | `requester_id`, `addressee_id` → `users` (CASCADE) |

**Companies, jobs and applications**

| Table | Purpose | Key fields and types | Relations (on delete) |
| --- | --- | --- | --- |
| `companies` | The employer side of a user | `name` VARCHAR(150); `description` TEXT; `logo_object_key` VARCHAR(500); `country`, `city`, `district` VARCHAR(100); `country_code` VARCHAR(2); `status` company_status (`active`, `deleted`); one active company per owner | `owner_user_id` → `users` (CASCADE); `created_by_id`, `updated_by_id` → `users` (SET NULL) |
| `jobs` | A vacancy of a company | `title` VARCHAR(200); `description` TEXT; `status` job_status (`draft`, `open`, `deleted`); `latitude`, `longitude` DOUBLE PRECISION (range checked); `location` VARCHAR(150); `salary_amount` NUMERIC(12, 2), not negative; `salary_type`, `schedule`, `urgency` enums; `salary_currency` VARCHAR(3) (ISO 4217); `location_point` geography(POINT,4326), computed from the coordinates, for distance search; `search_vector` TSVECTOR, filled by a trigger, for keyword search | `owner_id` → `companies` (CASCADE); `created_by_id`, `updated_by_id` → `users` (SET NULL) |
| `job_views` | One counted view of a job page | `viewed_at` TIMESTAMPTZ | `job_id` → `jobs` (CASCADE); `viewer_id` → `users` (SET NULL; empty for a visitor who is not logged in) |
| `applications` | A candidate applying to a job, once per job | `status` application_status (`submitted`, `viewed`, `shortlisted`, `rejected`, `contacted`, `hired`, `withdrawn`); `cover_note` VARCHAR(1000); `applied_at`, `viewed_at` TIMESTAMPTZ; unique (`job_id`, `applicant_id`) | `job_id` → `jobs`, `applicant_id` → `users`, `company_id` → `companies` (CASCADE); `intro_video_id` → `intro_videos`, `conversation_id` → `conversations` (SET NULL) |
| `application_events` | The history of an application's status | `from_status`, `to_status` application_status; `note` VARCHAR(500) | `application_id` → `applications` (CASCADE); `actor_id` → `users` (SET NULL) |
| `intro_videos` | A candidate's video CV (the file is in MinIO) | `object_key` VARCHAR(500), unique; `duration_sec` INTEGER; `size_bytes` BIGINT; `content_type` VARCHAR(100); `moderation_status` (`pending`, `approved`, `rejected`, `moderation_error`); `rejected_reason` TEXT; `lifecycle_status` (`loaded`, `posted`, `unposted`, `deleted`); `video_rating` (`A`, `B`, `C`); one posted video per user | `user_id` → `users` (CASCADE) |

**Chat**

| Table | Purpose | Key fields and types | Relations (on delete) |
| --- | --- | --- | --- |
| `conversations` | A chat, possibly about a job or started from an application | `type` conversation_type (`direct`, `group`, `ai`); `title` VARCHAR(150); `last_message_id` BIGINT, a copy of the newest message's id (not a foreign key, on purpose) | `job_id` → `jobs`, `application_id` → `applications` (SET NULL) |
| `conversation_participants` | Who is in a chat | `role` participant_role (`member`, `admin`, `bot`); `last_read_message_id` BIGINT (for unread counts); `is_muted` BOOLEAN; `left_at` TIMESTAMPTZ; unique (`conversation_id`, `user_id`) | `conversation_id` → `conversations`, `user_id` → `users` (CASCADE) |
| `messages` | A chat message | `content` TEXT; `status` message_status (`sent`, `delivered`, `read`); `message_type` (`text`, `system`, `ai`); `idempotency_key` VARCHAR(64), unique per conversation (a retried send is stored once); `edited_at`, `deleted_at` TIMESTAMPTZ (soft delete) | `conversation_id` → `conversations` (CASCADE); `author_id` → `users`, `reply_to_id` → `messages` (SET NULL) |

`applications.conversation_id` and `conversations.application_id` point at each other, so an application and the chat started from it can be found from either side.

**Turing Duel (the game)**

| Table | Purpose | Key fields and types | Relations (on delete) |
| --- | --- | --- | --- |
| `game_rooms` | One match | `target_size` INTEGER (players for the room); `state` game_room_state (`waiting`, `discussion`, `voting`, `finished`, `closed`); `discussion_started_at`, `voting_started_at`, `finished_at`, `room_expires_at` TIMESTAMPTZ; `bot_plan` JSONB (the bots' hidden schedule, server only) | None |
| `game_participants` | A player in a room: a person, or a bot when `user_id` is empty | `display_label` VARCHAR(20) (for example "Player 3"); `score` INTEGER; unique (`room_id`, `user_id`) | `room_id` → `game_rooms` (CASCADE); `user_id` → `users` (SET NULL) |
| `game_messages` | A chat line in a room, kept for players who reconnect | `text` TEXT; `sent_at` TIMESTAMPTZ | `room_id` → `game_rooms`, `participant_id` → `game_participants` (CASCADE) |
| `game_votes` | One player's guess about another | `guess` game_vote_guess (`bot`, `human`); one guess per voter and target, never about oneself | `room_id` → `game_rooms`, `voter_participant_id`, `target_participant_id` → `game_participants` (CASCADE) |

## Features List

Every feature below is on `main` at release v1.0.0, or in the release branch of #121 where the row says so. Names are those of the [Team Information](#team-information) table; card IDs (BE backend, FE frontend, INF infrastructure, DOC documents, QA tests) are the Trello cards, and `#` numbers are the GitHub pull requests. The Git history of each folder shows who wrote what.

| Feature | What it does | Built by | Code and docs |
| --- | --- | --- | --- |
| Accounts and login | Sign up with email and password (Argon2id), email verification through Mailpit, login, token refresh and logout, change and reset password, account settings. | Khalil (BE-03, BE-04), Zayid (FE-03, FE-04, FE-05) | [backend/app/auth](backend/app/auth/), [frontend/src/features/auth](frontend/src/features/auth/), [frontend/src/features/account](frontend/src/features/account/) |
| Login with 42 | OAuth 2.0 login with 42 intra (`/api/auth/oauth/42/start`, callback page `/oauth/callback`). Off until `FT_CLIENT_ID` is set in `.env` and `FT_CLIENT_SECRET` has been moved into Vault by `make`; without them the start route answers 503. | Khalil (BE-11) | [backend/app/auth/oauth42.py](backend/app/auth/oauth42.py), [infrastructure.md](docs/infra/infrastructure.md) |
| Profiles and avatars | Read, edit and delete the own profile; avatar upload with checks and a default avatar; public profile of another user. | Khalil (BE-05, BE-08), Nader (BE-22), Zayid (FE-09, FE-10) | [backend/app/users](backend/app/users/), [frontend/src/features/profile](frontend/src/features/profile/), [frontend/src/features/people](frontend/src/features/people/) |
| Friends | Send, accept, decline and remove friend requests; friends list. | Nader (BE-22), Zayid (FE-10, FE-11) | [backend/app/friends](backend/app/friends/), [frontend/src/features/people](frontend/src/features/people/) |
| Live online status | Presence kept in Redis by the WebSocket layer; the friends list, public profiles and chats show online or offline and update live from presence events, with a debounced offline transition so a quick reconnect does not flicker (#75). | Khalil (BE-06), Ahmad (FE-12) | [backend/app/realtime](backend/app/realtime/), [frontend/src/features/presence](frontend/src/features/presence/) |
| Chat | Direct conversations, unread counters, message edit and delete, read receipts, idempotent send, live delivery over the WebSocket; conversation list and thread screens; a chat can be started from a public profile. | Nader (BE-23, BE-24), Ahmad (FE-22, FE-29, FE-30), Khalil (BE-06) | [backend/app/conversations](backend/app/conversations/), [frontend/src/features/conversations](frontend/src/features/conversations/), [frontend/src/api/ws.ts](frontend/src/api/ws.ts) |
| Companies | An employer creates one company profile with a logo. | Nader (BE-21, FE-14) | [backend/app/companies](backend/app/companies/), [frontend/src/features/companies](frontend/src/features/companies/) |
| Jobs and search | Employers create, edit, publish and delete job listings; open-job search with keyword (PostgreSQL full-text), distance (PostGIS radius), salary, schedule and urgency filters, sort by newest or nearest, and cursor paging. | Nader (BE-25, BE-26), Ahmad (FE-23), Zayid (FE-27) | [backend/app/jobs](backend/app/jobs/), [frontend/src/features/jobs](frontend/src/features/jobs/), [frontend/src/features/employer](frontend/src/features/employer/) |
| Job detail and apply | The job page with "Apply with video": a cover note, sent with the candidate's posted intro video; a guest is sent to log in first, and a candidate without a complete profile or a posted video is sent to fix it (#47). | Ahmad (FE-24), Nader (BE-28) | [frontend/src/features/jobs/JobDetailPage.tsx](frontend/src/features/jobs/JobDetailPage.tsx) |
| Owner actions on job details | On the page of one of their own jobs, the employer sees "View applications" with the count instead of the Apply button; ownership is compared with the viewer's company, not with the user id (#115). | Zayid (FE-24 follow-up) | [frontend/src/features/jobs/JobDetailPage.tsx](frontend/src/features/jobs/JobDetailPage.tsx) |
| Applications (candidate) | Apply once per job; status machine with an event log, job view counters and live events; "My Applications" page with status tabs and withdraw. | Nader (BE-28), Ahmad (FE-15) | [backend/app/applications](backend/app/applications/), [frontend/src/features/applications](frontend/src/features/applications/) |
| Employer applications page | For each of the employer's jobs: the applicants with their intro video, status changes (viewed, shortlisted, contacted, hired, rejected) and a feed of candidates (#99). | Ahmad (FE-28), Nader (BE-28) | [EmployerApplicationsPage.tsx](frontend/src/features/applications/EmployerApplicationsPage.tsx) |
| Intro videos and AI moderation | A candidate records a video in the browser and uploads it by presigned URL with a progress bar; a Celery worker checks it (ffmpeg, Whisper transcript, OpenAI moderation) and sets approved, rejected or `moderation_error`; My Videos page with quota, post, unpost and delete, and the rejection reason. Needs `OPENAI_API_KEY`, typed into `.env` once and moved into Vault by `make`. | Khalil (BE-07), Nader (BE-29), Ahmad (FE-25, FE-26) | [backend/app/media](backend/app/media/), [backend/app/worker](backend/app/worker/), [frontend/src/features/media](frontend/src/features/media/) |
| Turing Duel: lobby and game server | Matchmaking, rooms of up to 5 with hidden bots, start on the fifth player, "Start now" or the timer; the room socket `/ws/game` with chat, history and a snapshot on every connect; votes, scoring and results; a seat kept on disconnect; bot privacy before results; a route back into a running match; the lobby page with participant count and countdown. | Nader (BE-27, BE-33, BE-35, FE-31), Khalil (BE-09, BE-10) | [backend/app/game](backend/app/game/), [frontend/src/features/game](frontend/src/features/game/), [rules](docs/game/turing-duel-rules.md) |
| Turing Duel: game room | The room screen with discussion chat, voting marks and the results (#86); after a reload or reconnect the phase, countdown, chat and saved marks come back (#88); the player's own connection state and reconnect progress (#98). | Ahmad (FE-32, FE-33, FE-36) | [frontend/src/features/game](frontend/src/features/game/) |
| Game rules page | The Turing Duel rules at `/game/rules`, with examples checked against the scoring code. | Burhan (DOC-08, FE-34) | [docs/game/turing-duel-rules.md](docs/game/turing-duel-rules.md), [frontend/src/features/game/rules](frontend/src/features/game/rules/) |
| Dynamic mode | A second way to use the same app at `/m`: video first and role first (job seeker or employer), a bottom tab bar on phones and a tab rail from 768 px, a jobs map (Leaflet and OpenStreetMap), and an employer's candidate video feed. Every Classic scenario has a Dynamic screen; it reuses the Classic screens and API, and stays in Dynamic until **Settings › Classic mode** (#113). | Burhan (#113) | [frontend/src/features/mobile](frontend/src/features/mobile/), [frontend/docs/dynamic-mode.md](frontend/docs/dynamic-mode.md) |
| Guest guidance without sample videos | A guest on Dynamic mode's employer Candidates tab sees a sign-in prompt when no sample video is installed, instead of an empty feed (#117). | Zayid (FE-02 follow-up) | [frontend/src/features/mobile/EmployerScreens.tsx](frontend/src/features/mobile/EmployerScreens.tsx), [frontend/docs/sample-videos.md](frontend/docs/sample-videos.md) |
| Employer company gate | Employer screens check the user's company first: a user without one gets the "create your company" prompt, and the applicants page of a job the user does not own says so, in Classic and Dynamic mode, without sending requests that would fail (#121, release branch). | Burhan (#121) | [frontend/src/features/employer/CompanyGate.tsx](frontend/src/features/employer/CompanyGate.tsx), [frontend/src/features/companies/useCompany.ts](frontend/src/features/companies/useCompany.ts) |
| Translated WAF message | When the WAF blocks a save or a search, the app shows a translated "blocked by the security filter" sentence on every form that sends user text (profile, company, job, apply, password, sign-up, sign-in, chat); a blocked chat message has no Retry, and a blocked job search offers "Reset all filters" (#121, release branch). | Burhan (#121) | [frontend/src/lib/waf.ts](frontend/src/lib/waf.ts) |
| Legal pages | Privacy Policy and Terms of Service at `/privacy` and `/terms`, linked from the footer, in five languages; in Dynamic mode at `/m/privacy` and `/m/terms`, linked from Dynamic settings (#121, release branch). | Burhan (DOC-01, DOC-02, #121), Zayid (FE-13) | [docs/legal](docs/legal/), [frontend/src/features/legal](frontend/src/features/legal/) |
| Status page and health check | `/status` shows each component as up or down, from `GET /api/health`, which probes the database, Redis, storage and the worker. | Burhan (INF-16), Nader (BE-31) | [frontend/src/features/status](frontend/src/features/status/), [backend/app/health](backend/app/health/) |
| Languages | Five languages (English, Arabic, Azerbaijani, Turkish, Russian): language switcher in the header, saved choice, every shipped screen translated, and `html.lang` / `html.dir` updated on a switch. Arabic is right-to-left with a mirrored layout (logical spacing, mirrored arrows, bidirectional isolation of user text). `npm run i18n:check` runs in CI. | Zayid (FE-06, FE-07, FE-08), Burhan (AZ, TR and RU review) | [frontend/src/i18n](frontend/src/i18n/), [frontend/docs/i18n.md](frontend/docs/i18n.md), [frontend/docs/localization-review.md](frontend/docs/localization-review.md) |
| Accessibility | Better focus contrast, ARIA live regions, an improved message editing toolbar and mobile grid containment (#114). | Ahmad (FE-35) | [frontend/src/features/conversations](frontend/src/features/conversations/), [frontend/src/app/styles.css](frontend/src/app/styles.css) |
| Demo data | `make seed` loads demo employers, companies, candidates, jobs, applications, friendships, chats and approved videos; `make reset-demo` starts again from scratch (#102). | Nader (BE-32) | [backend/app/seed](backend/app/seed/) |
| Monitoring and alerts | Prometheus scrapes the API, PostgreSQL, Redis and the containers every 15 s; two Grafana dashboards; five alert rules (Redis down, target down, API error rate, API p95 latency, monitoring disk) with a firing-alerts panel. | Burhan (INF-08, INF-09, INF-10), Nader (BE-30) | [infra/prometheus](infra/prometheus/), [infra/grafana](infra/grafana/), [docs/infra/infrastructure.md](docs/infra/infrastructure.md) |
| WAF | nginx with ModSecurity and the OWASP Core Rule Set in front of every route, in blocking mode (`SecRuleEngine On`) at paranoia level 2. Exclusions are narrow: one path, one method and, where possible, one field. `make waf-check` proves both directions: seven attack probes must get the WAF's 403, and a corpus of normal traffic must never get it. Some short everyday texts are blocked and accepted, listed under Known false positives in the WAF document. | Burhan (INF-01, INF-11) | [infra/proxy](infra/proxy/README.md), [docs/infra/waf.md](docs/infra/waf.md) |
| Vault | HashiCorp Vault in server mode, initialized and unsealed by `make`. Every service secret is in Vault; three Vault Agents (`api`, `worker`, `infra`, one AppRole and one policy each) render each consumer's secrets into its own in-memory volume mounted at `/run/vault`. `make` moves `OPENAI_API_KEY` and `FT_CLIENT_SECRET` from `.env` into Vault and empties those lines, and generates the other secrets. Audit log on; `make vault-check` proves the isolation. | Burhan (INF-12, INF-13) | [docs/infra/vault.md](docs/infra/vault.md), [infra/vault](infra/vault/) |
| Backups and restore | Daily PostgreSQL dump and bucket copy, 7-day retention, `make backup`, `make restore` and a tested runbook. | Burhan (INF-14, INF-15) | [docs/disaster-recovery.md](docs/disaster-recovery.md), [infra/backup](infra/backup/) |
| Rate limits | Every write route is limited per user or per IP. | Khalil (BE-12) | [backend/app/core/limits.py](backend/app/core/limits.py) |
| Account deletion | Deleting an account soft-deletes the user and the user's company; after 30 days the account is anonymised and shown as "Deleted user". | Khalil (BE-05, BE-34) | [backend/app/users/anonymise.py](backend/app/users/anonymise.py), [Privacy Policy](docs/legal/privacy-policy.md) |
| Backend security review | Route inventory, cross-user and hostile-input tests, six fixes. | Khalil (BE-13) | [backend/tests](backend/tests/) (`test_security_*.py`) |
| Concurrency tests | Chat, friends, game, applications and jobs checked across two API workers, with repeated races (#106, #108). | Nader (QA-02) | [backend/tests](backend/tests/) (`test_qa02_concurrency.py`) |
| One-command start, one HTTPS origin | `make` builds and starts the stack behind one HTTPS origin, with file storage at `/files` and a mail inbox at `/mail/`; images pinned by digest; a clean-run release check (QA-01, #105). | Burhan (INF-02 to INF-05, INF-07, QA-01) | [Makefile](Makefile), [docker-compose.yml](docker-compose.yml), [docs/infra/infrastructure.md](docs/infra/infrastructure.md) |
| CI | One GitHub Actions workflow with a `ci-ok` gate; backend, frontend and clean-stack jobs run for the parts a pull request changes. | Burhan (INF-06), Nader (BE-20), Zayid (FE-01) | [.github/workflows/ci.yml](.github/workflows/ci.yml) |

## Modules

Points follow the subject: Major = 2, Minor = 1; 14 points are needed. A module is counted only if its code is on `main` at release v1.0.0 and every bullet of its text in Chapter IV of [the subject](docs/ft_transcendence.subject.txt) is met. The numbers M1 to M18 are the labels of the [module plan](docs/plan/overview.md#module-plan); the plan also listed M17, M19 and M20, which were not built.

| Module (subject wording) | Type | Points | Why the team chose it | How it is implemented | Owners |
| --- | --- | --- | --- | --- | --- |
| M1: "Use a framework for both the frontend and backend" | Major | 2 | The WOZU reference backend was already FastAPI; the web frontend had to be built, in a framework the team knows. | FastAPI backend ([backend/app](backend/app/main.py)); React 19 + TypeScript + Vite frontend ([frontend/src](frontend/src/main.tsx)) with a typed API client and reusable components. See [Technical Stack](#technical-stack). | Khalil, Zayid, Ahmad |
| M2: "Implement real-time features using WebSockets or similar technology" | Major | 2 | Chat, presence and application events need live updates; the reference already had a WebSocket layer on Redis pub/sub. | `/ws` with one-time tickets and Redis pub/sub fan-out between API workers ([backend/app/realtime](backend/app/realtime/)); browser client with reconnect and backoff, a fresh ticket per reconnect and a refetch after reconnect ([frontend/src/api/ws.ts](frontend/src/api/ws.ts)). | Khalil, Ahmad, Nader |
| M3: "Allow users to interact with other users" | Major | 2 | The product is built on candidates talking to employers; chat, profiles and friends already existed in the reference. | Chat: [backend/app/conversations](backend/app/conversations/) and [frontend/src/features/conversations](frontend/src/features/conversations/). Profile: [public profile](frontend/src/features/people/PublicProfile.tsx). Friends: [backend/app/friends](backend/app/friends/) and [friends page](frontend/src/features/people/FriendsPage.tsx). | Nader, Ahmad, Zayid |
| M4: "Standard user management and authentication" | Major | 2 | Needed anyway for the mandatory secure sign-up and login; the reference covered most of it. | Profile edit, avatar upload with a default avatar, friends with online status, profile page: [backend/app/users](backend/app/users/), [backend/app/auth](backend/app/auth/), [frontend/src/features/profile](frontend/src/features/profile/). | Khalil, Nader, Zayid |
| M5: "Use an ORM for the database" | Minor | 1 | The reference already used it. | SQLAlchemy 2.0 (async) models and Alembic migrations: [backend/app/db](backend/app/db/), `backend/app/<domain>/models.py`, [backend/alembic/versions](backend/alembic/versions/); the schema is in [Database Schema](#database-schema). | Khalil, Nader |
| M6: "Implement advanced search functionality with filters, sorting, and pagination" | Minor | 1 | The reference already searched jobs; the search page was the missing part. | Job search with filters, sort and cursor paging: backend [backend/app/jobs](backend/app/jobs/), page [frontend/src/features/jobs](frontend/src/features/jobs/JobsPage.tsx). | Nader, Ahmad |
| M7: "Implement a complete web-based game where users can play against each other" | Major | 2 | The WOZU reference backend already had the Turing Duel game (matchmaking, rooms with bot fillers, timed phases, scoring) but no screens for it, so the game was mostly there to finish ([overview](docs/plan/overview.md)). | Turing Duel: live rooms where players chat, then mark every other participant "human" or "bot"; the server keeps the clock and the phases, scores each mark +1 or −1 and names the winner, a draw or a loss ([rules](docs/game/turing-duel-rules.md), shown in the app at `/game/rules`). Server: [backend/app/game](backend/app/game/service.py) (matchmaking, phase loop, votes, [scoring.py](backend/app/game/scoring.py)); screens: [GameLobbyPage.tsx](frontend/src/features/game/GameLobbyPage.tsx) and [GameRoomPage.tsx](frontend/src/features/game/GameRoomPage.tsx) (#86). | Nader, Khalil, Ahmad, Burhan (rules) |
| M8: "Multiplayer game (more than two players)" | Major | 2 | Rooms of 2 to 5 participants were already part of the reference game. | Rooms of up to 5 participants (humans and hidden bots), random anonymous labels "Player 1" to "Player 5"; every client gets the same room events over the room socket `/ws/game` ([chat.py](backend/app/game/chat.py)) and a full snapshot on every connect; Redis locks keep matchmaking and room transitions consistent across the two API workers ([constants.py](backend/app/game/constants.py)). Tests: [test_game.py](backend/tests/test_game.py), [test_game_votes.py](backend/tests/test_game_votes.py), [test_qa02_concurrency.py](backend/tests/test_qa02_concurrency.py). | Nader, Khalil, Ahmad |
| M9: "Content moderation AI (auto moderation, auto deletion, auto warning, etc.)" | Minor | 1 | The reference already moderated video resumes with Whisper and OpenAI; the module fits video applications. | Worker task [backend/app/worker/tasks/moderation.py](backend/app/worker/tasks/moderation.py) and [backend/app/media/moderation.py](backend/app/media/moderation.py); the result (approved, rejected, `moderation_error`) is shown in [frontend/src/features/media](frontend/src/features/media/VideoResumePage.tsx). A video that is not approved cannot be posted. Needs `OPENAI_API_KEY`. | Khalil, Nader, Ahmad |
| M10: "Support for multiple languages (at least 3 languages)" | Minor | 1 | The reference app already offered several languages, and the team speaks five: Arabic, English, Azerbaijani, Turkish and Russian. | i18next with a language switcher in the header ([frontend/src/i18n](frontend/src/i18n/index.ts), [LanguageSwitcher](frontend/src/i18n/LanguageSwitcher.tsx)); five complete catalogs of 12 namespaces each, checked for missing keys, plural forms and hard-coded text by `npm run i18n:check` in CI; evidence in [localization-review.md](frontend/docs/localization-review.md). Not yet done: a fluent-speaker review of the Arabic text and of the legal translations; backend error messages are not translated. | Zayid, Burhan (AZ, TR and RU review) |
| M11: "Right-to-left (RTL) language support" | Minor | 1 | Arabic was already in the language set, so the layout work was the only missing part. | Arabic sets `html.dir="rtl"` ([index.ts](frontend/src/i18n/index.ts)); logical spacing and positions instead of left/right, mirrored arrows ([rtl.css](frontend/src/i18n/rtl.css)), `dir=auto` on text fields, bidirectional isolation of names and titles, direction-aware tabs ([Tabs.tsx](frontend/src/components/Tabs.tsx)); switching back to a left-to-right language needs no reload. Tests in [i18n.test.tsx](frontend/src/i18n/i18n.test.tsx); screenshots in [localization-review.md](frontend/docs/localization-review.md). | Zayid |
| M12: "Monitoring system with Prometheus and Grafana" | Major | 2 | Pure infrastructure: it needs no change in the application, and the DevOps owner could deliver it. | Prometheus with PostgreSQL, Redis and cAdvisor exporters and the API's `/metrics`; two provisioned dashboards; five alert rules; Grafana behind the proxy with login, no anonymous access and no sign-up: [infra/prometheus](infra/prometheus/), [infra/grafana](infra/grafana/), `make metrics-check`, `make grafana-check`. | Burhan, Nader |
| M13: "Implement WAF/ModSecurity (hardened) + HashiCorp Vault for secrets" | Major | 2 | Pure infrastructure: no application redesign, and the DevOps owner could deliver it. | WAF: nginx with ModSecurity and the OWASP CRS in blocking mode at paranoia level 2, narrow exclusions in [infra/proxy/modsecurity](infra/proxy/modsecurity/before-crs.conf), proven by `make waf-check` ([docs/infra/waf.md](docs/infra/waf.md)). Vault: server mode with file storage, KV v2, AppRole and a policy per consumer, an audit log, three Vault Agents that render secrets into in-memory volumes ([docs/infra/vault.md](docs/infra/vault.md), [infra/vault](infra/vault/)), proven by `make vault-check`. Khalil reviewed #94 and #103 (changes requested, then approved); false positives found in the #94 reviews were fixed or documented. | Burhan |
| M14: "Health check and status page system with automated backups and disaster recovery procedures" | Minor | 1 | The reference had a health endpoint; backups and a status page are infrastructure only. | `GET /api/health` ([backend/app/health](backend/app/health/)), page `/status` ([frontend/src/features/status](frontend/src/features/status/)), daily backups and `make restore` with a runbook ([docs/disaster-recovery.md](docs/disaster-recovery.md)). The backups are on the same Docker host as the data (documented limitation). | Nader, Burhan |
| M15: "Implement remote authentication with OAuth 2.0 (Google, GitHub, 42, etc.)" | Minor | 1 | One login flow on top of the existing token issuing; 42 is the school's own provider. | [backend/app/auth/oauth42.py](backend/app/auth/oauth42.py), "Log in with 42" button and `/oauth/callback` page in [frontend/src/features/auth](frontend/src/features/auth/AuthScreens.tsx). Needs the 42 keys: `FT_CLIENT_ID` in `.env`, `FT_CLIENT_SECRET` typed into `.env` once and moved into Vault by `make`. | Khalil |
| M18: "Remote players" | Major | 2 | Every player is on their own computer, and the reference game had no reconnect support: a dropped connection had to stop costing a player the match. | A disconnected player keeps the seat and the marks, and is told apart from players who left ([rules, "If a player disconnects"](docs/game/turing-duel-rules.md#if-a-player-disconnects)); on reconnect the snapshot restores phase, countdown, chat and saved marks (#88); the player sees their own connection state and reconnect attempts, and the lobby routes back into a running match (#98). Server: BE-33 ([test_game_disconnects.py](backend/tests/test_game_disconnects.py)); client: [GameRoomPage.tsx](frontend/src/features/game/GameRoomPage.tsx) with [GameRoomPage.test.tsx](frontend/src/features/game/GameRoomPage.test.tsx). | Nader, Khalil, Ahmad |

### Points

| Type | Modules | Count | Points |
| --- | --- | --- | --- |
| Major | M1, M2, M3, M4, M7, M8, M12, M13, M18 | 9 | 9 × 2 = 18 |
| Minor | M5, M6, M9, M10, M11, M14, M15 | 7 | 7 × 1 = 7 |
| **Total counted** | | 16 | **18 + 7 = 25** |

The subject needs 14 points; the 11 points above that are extra modules, and Chapter VII credits at most 5 bonus points (two Majors and one Minor, for example). So 19 is the most that can be credited, and up to 6 points of modules can fail at the defense before the credited total drops below 19. The total stays at 14 or more as long as no more than 11 points fail.

### Not counted

| Module | Type | Status |
| --- | --- | --- |
| M16: "Support for additional browsers" | Minor, 1 | Pending until the manual Edge/Safari pass recorded in [docs/browsers.md](docs/browsers.md). The automated sweep of December 20, 2026 loaded every page in Chromium, Firefox and WebKit, and the layout fix of #112 is merged (Zayid, FE-16); the subject asks for full compatibility tested in each browser, so the module is counted only once the manual rows are filled. If it passes, the total becomes 26; the credited maximum stays 19. |

## Individual Contributions

One section per member: role, what they built, and one challenge with how it was solved. Khalil, Nader and Zayid wrote or confirmed their own text in #109; the links to their answers are in [docs/contributions.md](docs/contributions.md), which keeps the record. Facts that changed after that text was written (later merges and review counts, taken from the GitHub history at release v1.0.0) are added as an **Update** line, not mixed into the member's words. The texts of Ahmad and Burhan were written from their pull requests and reviews; the record says so.

Every merged pull request had at least one approving review from a teammate. Reviews given on teammates' merged pull requests, from the GitHub history: Khalil 54, Zayid 38, Nader 29, Ahmad 22, Burhan 16.

### Burhan (bhajili), Product Owner / DevOps

**Role.** Product Owner: scope, backlog priorities on the Trello board, acceptance of finished cards. Developer for DevOps: everything that runs the app, and the release.

**What he built.**

- Infrastructure, INF-01 to INF-16 (#11, #19, #20, #28, #29, #39, #42, #59, #61, #81, #82, #83, #84, #94, #103): the front proxy and one HTTPS origin, the repository layout, Compose and the `make` targets, MinIO at `/files` and Mailpit at `/mail/`, CI with the `ci-ok` gate, images pinned by digest with health checks, Prometheus, Grafana and the alert rules (M12), the WAF in blocking mode and Vault with its three agents (M13), backups, the restore runbook and the status page (M14).
- Legal pages: the Privacy Policy and the Terms of Service (DOC-01 #15, DOC-02 #16), and their Dynamic-mode links (#121).
- Game rules: the Turing Duel rules (DOC-08 #10) and the rules page in the app (FE-34 #85).
- README: the first README and its sections on instructions, stack, schema, features, modules and resources (DOC-03 #13, DOC-05 #92, DOC-06 #104), and this version for the defense.
- Dynamic mode under `/m` (#113): a second, video-first interface over the same API, with a screen for every Classic scenario.
- Release check: a clean-machine run of the whole stack (QA-01 #105).
- Before the defense: the cross-browser sweep recorded in [docs/browsers.md](docs/browsers.md), the manual test cases, and the defense fixes of #121 (employer company gate, translated WAF message on every blocked save and search, legal links in Dynamic settings).

**Challenge** (written from the review history of #94; needs Burhan's confirmation). At paranoia level 2 the WAF blocked ordinary use, not only attacks: in Khalil's three review rounds of #94, a two-word job search was blocked by rule 932206 because the browser sent the full page address as `Referer`, and sentences such as "I'm free at 10 or 11" in a chat or a cover note were blocked as well. Lowering the paranoia level or switching the rules to detection only would have failed the "hardened" wording of M13. Instead each false positive got a narrow exclusion (one path, one method and, where possible, one field) in [before-crs.conf](infra/proxy/modsecurity/before-crs.conf), the proxy sends `Referrer-Policy: strict-origin` so no query string reaches the rules, and `make waf-check` was added to CI with seven attack probes that must be blocked and a corpus of normal traffic that must pass. The short texts that are still blocked are listed in [docs/infra/waf.md](docs/infra/waf.md). The sweep of December 20 then showed that a blocked save ended in a generic error, so #121 shows a translated WAF message on every form.

### Khalil Kaddoura (kqaddour), Technical Lead / Backend A

I am the Technical Lead and Backend A. I built the backend base and the user side of it: the FastAPI app with the /api routes, one error format and the health check (BE-01); the 17-table schema with its SQLAlchemy models and the first Alembic migration (BE-02); sign-up with email verification, login, refresh and logout (BE-03); password change, forgot and reset (BE-04); my profile at /users/me, with account deletion (BE-05); the WebSocket layer at /ws with one-time tickets, Redis pub/sub and online presence (BE-06); intro video upload, checks, post and feed (BE-07); avatar and company logo upload with a default avatar (BE-08); login with 42 through OAuth 2.0 (BE-11); rate limits on every write route (BE-12); the backend security review with its fixes and tests (BE-13); the generated database schema diagram in this README (BE-14); and the nightly job that anonymises deleted accounts after 30 days and shows "Deleted user", as the Privacy Policy promises (BE-34).

For the game I built the server side of a match: the room socket /ws/game with chat, history and a snapshot on every connect (BE-09), votes, scoring and results (BE-10), and the route that brings a player back to a running match (#89). The queue and the bots are Nader's, and the room screens are Ahmad's. My work supports M1, M2, M4, M5 and M15, the upload side of M9, and the backend of M7, M8 and M18.

As Technical Lead I reviewed 45 of my teammates' pull requests (13 of Burhan's, 13 of Zayid's, 10 of Ahmad's and 9 of Nader's), and I turned on the protection rules for main with Burhan's settings: one approval and a green ci-ok before any merge. Some things my reviews found: #93 broke the frontend build once merged with main (stale privacy translations, and the 42 login texts it no longer read), the cover note in the apply form lost focus after one letter (#47), and no game vote could be saved because the request had no Content-Type (#86, #88).

A challenge I met: race conditions. In BE-07 a user can keep at most 3 videos. My first version counted the user's videos, then checked the file in storage, then saved it. In his review Zayid sent two uploads at the same time against a real database: both were saved, and the user had 4 videos. In the next round he found a second race: a "post" could bring back a video that a "delete" had just removed. I fixed both the same way: every change to a user's videos first locks that user's row in PostgreSQL (SELECT ... FOR UPDATE) and then reads the video again, so two requests from the same user wait in line and other users never wait (#26, commits c5431da and 2416787). I added tests that run two requests in separate database sessions and pause one of them in the middle, in both orders. They fail on the old code and pass now (backend/tests/test_media.py, lines 463 and 707). Since then, whenever two requests can change the same thing, my cards lock the row first and test both orders, for example pictures (BE-08) and anonymisation (BE-34).

How it was checked: each of my cards has tests that run against a real PostgreSQL, Redis and MinIO, and CI runs them on every pull request and fails if a test is skipped. Someone from the other pair reviewed and approved each card before it merged: Zayid (BE-01 to BE-08 and BE-11), Ahmad (BE-09, BE-10 and BE-14) and Nader (BE-12, BE-13 and BE-34). My own personal check of my cards is still pending; I will confirm it here once it is done.

**Update** (GitHub history at release v1.0.0): Khalil has reviewed 54 of his teammates' merged pull requests (18 of Zayid's, 14 of Burhan's, 13 of Ahmad's and 9 of Nader's). In the text above, "Ahmed" is written "Ahmad", the spelling of the team table.

### Nader Khalil (nakhalil), Backend B

The text below is Nader's own account from his review of #109, shortened from his list into sentences.

**Role and what he built.** Backend B. His scope: backend test infrastructure (BE-20), companies (BE-21), friends and public profiles (BE-22), conversations and messages (BE-23, BE-24), jobs and job search (BE-25, BE-26), matchmaking, rooms and bots (BE-27), applications (BE-28), the moderation worker (BE-29), `/metrics` and `/api/health` (BE-30, BE-31), the demo data (BE-32, #102), game disconnects (BE-33) and per-room labels (BE-35), the company profile form (FE-14) and the game lobby (FE-31), and the two-worker concurrency suite (QA-02, #106 and #108). After the November 26 draft, #107 (BE-29: moderation guard for active users, Celery JSON logs), #106 and #108 were merged. Modules: M2, M3, M4, M5, M6, M9, M12, M14 (shared and backend parts), and the server side of M7, M8 and M18.

**Challenge.** Multi-worker concurrency and Turing Duel bot privacy across reconnects (BE-27, BE-33, BE-35, QA-02). Showing the raw, ever-increasing `game_participants.id` database keys, or broadcasting disconnect and reconnect frames before the results, would have leaked patterns that tell a human seat from a bot; at the same time, joins, votes and withdrawals arriving on different API workers risked duplicate rooms and overwritten status changes.

**Solution.** Participant database ids are hidden behind per-room numbers 1 to N before the results (BE-35); a disconnect or reconnect before the results stays silent, while the seat and its preset "human" marks are kept through the game snapshot (BE-33); matchmaking and the start of a room are guarded by Redis locks (BE-27); and application status changes are compare-and-swap updates (`WHERE id = :id AND status = :expected_status`) in [applications/repo.py](backend/app/applications/repo.py) (BE-28).

**How it was tested.** [test_game_disconnects.py](backend/tests/test_game_disconnects.py), the moderation and anonymisation tests, and repeated races between two uvicorn workers in [test_qa02_concurrency.py](backend/tests/test_qa02_concurrency.py): chat idempotency and same-message edit and delete, friend pairs, 8 waves of 4-player game joins with same-target votes, 15 rounds of employer status change against candidate withdrawal, and Redis `SET NX` view counting. His full backend run on `9b07e71` (#108): 803 passed, 0 skipped.

**Update** (GitHub history at release v1.0.0): 23 merged pull requests; reviews on 29 of his teammates' merged pull requests, among them #10, #47, #73, #97, #99, #101, #104 and #105.

### Zayid Elkahir (zsid-ele), Project Manager / Frontend A

My scope is the frontend scaffold and application layout, form validation,
authentication and account screens, profile/avatar integration, public profiles
and friends, employer job management, legal-page presentation, and localization.
I integrated these screens with Ahmad's shared API client and Khalil's user/auth
and upload contracts, preserving server validation and authorization. I also
maintain the board guide, sprint routine, review handoffs and study material.
These support M1, M3 and M4; full translations/Arabic layout (M10/M11) merged in #93, and additional-browser verification (M16) remains FE-16.

A concrete integration challenge was that a conflict-free merge could still break
the build: a newer canonical privacy policy invalidated translation hashes.
In #93 I integrated current main, updated the four translated policies and their
manifest, and reran legal/catalog checks, 336 frontend tests and the production
build. The language preference stays in the browser for defense, as agreed with
Khalil; cross-device account persistence is deferred. My implementation and
review work is not evidence that the team rehearsal has already happened.

**Update** (GitHub history at release v1.0.0): after the text above, Zayid merged the rules-table overflow fix for small screens (#112, FE-16), owner actions on job details (#115), the development dependency advisories fix (#116, FE-17), the guest guidance when no sample video is installed (#117) and the removal of the first README joke (#118). M16 itself waits for the manual Edge/Safari pass ([Modules](#modules)). He reviewed 38 of his teammates' merged pull requests, among them Khalil's BE-01 to BE-08 and BE-11.

### Ahmad (aradwan), Frontend B

**Role.** Developer, Frontend B.

**What he built.** The shared API client and reusable UI components (FE-20, FE-21), the WebSocket client with reconnect (FE-22), job search (FE-23, M6), job detail and apply (FE-24 #47), the video recorder and uploader (FE-25 #48) and the My Videos page (FE-26 #73), the conversation list and the chat thread (FE-29 #49, FE-30 #53), My Applications (FE-15 #55), live presence (FE-12 #75), the employer applications page (FE-28 #99), the game room (FE-32 #86), reload recovery (FE-33 #88) and the player's connection state (FE-36 #98) for M7, M8 and M18, and the accessibility fixes (FE-35 #114). 16 merged pull requests; reviews on 22 of his teammates' merged pull requests, among them Khalil's BE-09, BE-10 and BE-14.

**Challenge** (written from the review history of #86 and #88; needs Ahmad's confirmation). Voting marks in the game room had to stay right across reloads and reconnects. In review, Zayid found that a "Bot" mark the player had clicked but the server had not saved came back after a reconnect, because the marks from the server's snapshot were merged into the local ones; Khalil found that a snapshot arriving while a vote was being saved could undo a mark that had just been saved, and that no vote could be saved at all because the request had no JSON body with a Content-Type. Ahmad made the server's snapshot the only source of saved marks, rolled a mark back when its save failed, blocked a second save while one was in flight, applied the mark the server confirmed in its answer, and sent the vote as JSON. Regression tests for each case are in [GameRoomPage.test.tsx](frontend/src/features/game/GameRoomPage.test.tsx).

## Known limitations

These are known and accepted for release v1.0.0.

- **Browsers:** the app was swept in Chromium, Firefox and WebKit; the manual Edge and Safari pass is still to be recorded, which is why M16 is not counted. Results and browser-specific notes are in [docs/browsers.md](docs/browsers.md).
- **Console lines on refused requests:** when the server deliberately refuses a request (a wrong password, a WAF block), the browser prints its own "Failed to load resource … 4xx" line in the developer console. The app itself shows a translated message; the line comes from the browser and cannot be silenced by the page.
- **Sample videos:** the guest video feed uses sample clips that exist only on the machine that shows the demo: `frontend/public/samples/` is git-ignored, because the clips are third-party and have no licence for redistribution ([frontend/docs/sample-videos.md](frontend/docs/sample-videos.md)). Without them, guests see a sign-in prompt instead of the feed (#117). The approved videos of `make seed` are separate and are in the repository.
- **Not in this release:** the AI job draft and Alerts. In Dynamic mode the Alerts tab shows an empty state ("No alerts yet").
- **Languages:** error texts written by the backend are in English only, whatever the chosen language. The Arabic translation of the legal pages still awaits a review by a fluent speaker ([frontend/docs/localization-review.md](frontend/docs/localization-review.md)).
- **Backups:** the backups are stored on the same Docker host as the data, so they do not survive the loss of that machine ([docs/disaster-recovery.md](docs/disaster-recovery.md)).
- **Moderation:** video moderation needs `OPENAI_API_KEY`. It is typed into `.env` once; the next `make` moves it into Vault and empties the line. After `make fclean` the Vault volume is gone and the key must be typed again. Without it, and with `MODERATION_FAIL_OPEN=false`, a video ends as `moderation_error` and cannot be posted.
- **Login with 42:** needs `FT_CLIENT_ID` and `FT_CLIENT_SECRET`. Both are typed into `.env` once; the next `make` moves `FT_CLIENT_SECRET` into Vault and empties its line, while `FT_CLIENT_ID` stays in `.env`. After `make fclean` the secret must be typed again. Without them the button leads to an error (the start route answers 503).
- **WAF false positives:** the WAF blocks in the free-text fields some short everyday texts that level 1 and level 2 rules read as SQL or commands, such as "Full-time; remote", "Year (2024)", "~10 minutes from Yas Mall" or a word in backticks. The user gets a 403 with a message to rephrase. They are accepted for the defense and listed in [docs/infra/waf.md](docs/infra/waf.md#known-false-positives-left-in-place).
- **Vault keys:** the Vault unseal keys and the root token are in `scripts/vault-keys.local` on the machine that runs Vault ([docs/infra/vault.md](docs/infra/vault.md)).
- **API documentation:** the interactive API documentation (Swagger UI at `/api/docs`) is public, because the stack runs with `ENV=dev` for the evaluation; a production deployment would turn it off.

## Credits

- **Map (Dynamic mode, seeker Jobs):** [Leaflet](https://leafletjs.com/) 1.9.4, BSD-2-Clause licence. Map tiles and data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), data under the ODbL; the map shows this attribution, and the tiles come from the OpenStreetMap tile server under its [usage policy](https://operations.osmfoundation.org/policies/tiles/).
