<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/lockup-dark.png">
    <img src="docs/brand/lockup-light.png" alt="Prepare Loop" width="360">
  </picture>
</h1>

**Every problem you solve comes back before you forget it.**
[prepare-loop.vercel.app](https://prepare-loop.vercel.app) ·
[Install the CLI](https://prepare-loop.vercel.app/install) ·
[CLI docs](https://prepare-loop.vercel.app/docs/cli)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/screenshots/today-dark.png">
  <img src="src/assets/screenshots/today-light.png" alt="The Today page: streak, due revisions, days to the target date, a pace banner and the day's plan">
</picture>

A personal web app for interview season. It tracks your DSA and system design prep,
schedules revisions, plans each day and manages your job applications. Nothing is
preloaded: you add your own problems, patterns and companies, and the app organises them.
It is multi-user: each person signs in with Google or GitHub and sees only their own data.

The vision, phased plan and data model are in [`docs/vision.md`](docs/vision.md),
[`docs/plan.md`](docs/plan.md) and [`docs/schema.md`](docs/schema.md).

## Features

- **Today**: a daily plan built from your own data and fitted to the time you have
  (interview prep, due revisions, follow-ups, new problems from your weakest pattern,
  system design). Also your streak, days to your target date and a pace banner.
- **DSA**: your problems with patterns, difficulty and key-idea notes; an attempt log
  with a timer; spaced-repetition scheduling; a revision queue with one-click results.
- **System design**: concepts with confidence and review history, plus a practice log.
- **Applications**: a kanban board (drag with the mouse or keyboard), a table view,
  stage history, companies by tier, contacts and follow-up reminders.
- **Interviews**: an upcoming list and calendar, prep checklists, focus patterns and
  linked stories.
- **Stories, Mocks, Offers**: a STAR story bank with tags, a mock interview log, and
  side-by-side offer comparison.
- **Dashboard and Weekly review**: problems per week against your goal, clean-solve rate
  by pattern, planned vs actual time, the application funnel, and weekly reflections.
- **Backup**: full JSON export and restore.
- Keyboard-first (`⌘K`, `g` + letter, `?`), dark mode, works on phones.

## Quick start

Requirements: Node.js 20.9+ (22 recommended) and npm.

```bash
git clone https://github.com/RishabhSpark/prepare-loop.git
cd prepare-loop
npm install
cp .env.example .env.local   # set AUTH_SECRET plus Google and/or GitHub credentials (below)
npm run dev                  # http://localhost:3000
```

By default the data lives in a SQLite file (`prepare-loop.db`), created with all migrations
applied the first time the app opens it. To use Postgres instead, see
[Choosing a database](#choosing-a-database).

On first sign-in you're asked for your time zone, target date, hours available on each
day of the week and daily new-problem goal. After that:

1. **Settings → Patterns**: add the patterns you want to organise problems by.
2. **DSA**: add problems to your backlog (press `N` to jump to the quick-add form).
3. **Today**: follow the plan. Log attempts from the problem page or the revision queue.
4. Add companies, applications and interviews as your search moves along.

## Configuration

### Environment variables

All secrets live in `.env.local`, which is git-ignored. Never commit it.

| Variable             | Required          | Description                                                                                  |
| -------------------- | ----------------- | -------------------------------------------------------------------------------------------- |
| `AUTH_SECRET`        | yes               | Random secret for signing sessions: `npx auth secret` or `openssl rand -base64 32`.          |
| `AUTH_GOOGLE_ID`     | one provider min. | Google OAuth client ID.                                                                      |
| `AUTH_GOOGLE_SECRET` | with the ID       | Google OAuth client secret.                                                                  |
| `AUTH_GITHUB_ID`     | one provider min. | GitHub OAuth app client ID.                                                                  |
| `AUTH_GITHUB_SECRET` | with the ID       | GitHub OAuth app client secret.                                                              |
| `AUTH_URL`           | when deployed     | Your site's public URL, e.g. `https://offers.example.com`.                                   |
| `DATABASE_URL`       | no                | A SQLite file path (default `prepare-loop.db`) or a `postgres://` URL. See below.              |
| `DATABASE_POOL_MAX`  | no                | Postgres connection pool size (default 10).                                                  |
| `MIGRATE_ON_BOOT`    | no                | `true`/`false` to force whether the app migrates on start. See below.                        |
| `CONTACT_EMAIL`      | no                | Address shown on the privacy policy and terms.                                               |
| `ADMIN_EMAILS`       | no                | Comma-separated emails that can open `/admin/feedback` to read and answer feedback.          |

The sign-in page only shows providers whose ID and secret are both set.

### Running it in production

The recommended setup is Vercel plus a Neon Postgres database, with production deployed from a
tagged release: see [docs/deploy.md](docs/deploy.md) for the full runbook (accounts, environment
variables, OAuth, secrets, rollback). What every deployment gets:

- **Health check:** `GET /api/health` returns `{"status":"ok","version":…,"commit":…}` when the app
  can reach its database, and `503` otherwise. Point your host's uptime monitor at it; the
  Docker image already uses it as its `HEALTHCHECK`.
- **Security headers:** every response carries HSTS, `X-Frame-Options: DENY`, `nosniff`, a
  referrer and permissions policy, and (in production) a Content-Security-Policy limited to
  the app's own origin (`src/lib/security-headers.ts`).
- **Logs:** unhandled server errors are written as one JSON line each (route, digest,
  message, stack; never headers, cookies or query strings) so they're searchable in your
  host's logs. There is no third-party error tracker or analytics.
- **Docker:** the image runs as the unprivileged `node` user. Pass
  `--build-arg GIT_SHA=$(git rev-parse HEAD)` to have the commit show up in `/api/health`.

### Choosing a database

Prepare Loop runs on **SQLite** or **Postgres**, picked from `DATABASE_URL`:

| `DATABASE_URL`                             | Database                                   |
| ------------------------------------------ | ------------------------------------------ |
| unset, or a file path like `prepare-loop.db` | SQLite file (local default, nothing to set up) |
| `postgres://user:pass@host:5432/dbname`    | Postgres (tested on versions 16 to 18)     |

In development, and with SQLite, pending migrations are applied automatically when the app
first connects, so pointing at an empty database is enough. In **production on Postgres**
the app does not migrate itself, so several instances can't race on a migration. Run
`npm run db:deploy` (migrations plus the built-in problem lists) as a release step before the
new version takes traffic; if you forget, the app refuses to start with a message saying so.
`MIGRATE_ON_BOOT=true` or `false` overrides either default, and `DATABASE_POOL_MAX` (default
10) caps the Postgres connection pool. For a quick local Postgres:

```bash
docker run -d --name prepare-loop-pg -p 5432:5432 \
  -e POSTGRES_USER=prepareloop -e POSTGRES_PASSWORD=prepareloop -e POSTGRES_DB=prepareloop postgres:17
echo 'DATABASE_URL=postgres://prepareloop:prepareloop@localhost:5432/prepareloop' >> .env.local
```

The two databases don't share data. To move from one to the other, export from
**Settings → Backup** on the old one and import on the new one.

### OAuth credentials for sign-in

**Google**

1. Open the [Google Cloud console](https://console.cloud.google.com/) and create (or pick)
   a project.
2. Go to **APIs & Services → OAuth consent screen**. Choose _External_, fill in the app
   name and your email, and add yourself as a test user while the app is in testing mode.
   Sign-in only needs the default `openid`, `email` and `profile` scopes.
3. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**. Pick
   _Web application_ and add this authorised redirect URI:
   `http://localhost:3000/api/auth/callback/google`
4. Copy the client ID and secret into `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

**GitHub**

1. Go to **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Set the homepage URL to `http://localhost:3000` and the authorisation callback URL to
   `http://localhost:3000/api/auth/callback/github`.
3. Generate a client secret, then copy the client ID and secret into `AUTH_GITHUB_ID` and
   `AUTH_GITHUB_SECRET`.

When deployed, use your real origin in these callback URLs and set `AUTH_URL`. If the same
email address is used with both providers, sign in with whichever you used first; accounts
aren't linked automatically.

Both providers always show their account chooser, so you pick which Google or GitHub
account to sign in with.

## How it works

### Revision scheduling

Log each attempt as **failed**, **solved with hints** or **solved clean**:

- **Failed**: review tomorrow, and the problem drops back to the start of the ladder.
- **Solved with hints**: review in 2 days, staying on the same ladder step.
- **Solved clean**: move one step up the ladder (default `3, 7, 14, 30` days).
- **Mastered**: 2 clean solves in a row, where the latest came at least 14 days after the
  attempt before it. Mastered problems leave the queue and come back for a maintenance
  check after 30 days. A clean check keeps them mastered; anything else un-masters them.
  You can also un-master a problem yourself.
- Only the first attempt of a day can move a problem up the ladder.
- Changing the ladder in Settings applies from each problem's next attempt. Editing,
  deleting or back-dating an attempt recalculates that problem from its full history.

Every number above can be changed in Settings. The rules live in
`src/core/scheduling.ts`, and `scheduling.test.ts` covers the edge cases.

### The daily planner

The Today page builds a plan from your own data and saves it, so it doesn't reshuffle when
you refresh. Tasks are added in this order until your time for the day (set in Settings,
adjustable on the page) is used up:

1. **Interview prep** for interviews in the next 3 days. Each comes with suggestions:
   problems to redo from the interview's focus patterns (or your weakest patterns), weak
   concepts for system design rounds, and linked or tagged stories for behavioral rounds.
2. **Due revisions**, oldest first.
3. **Application follow-ups** due today or overdue.
4. **New problems** from your backlog, starting with your weakest pattern (lowest
   clean-solve rate among patterns you've started; ties and no data fall back to your
   pattern order). A one-hour "study the pattern" task comes before the first problem of
   a pattern you haven't studied yet.
5. **System design**: a practice session or concept review if you haven't done either in
   3 days, whichever you did less recently.

Priorities 1–3 are always included, even past your budget, and flagged as over budget.
Unfinished or skipped tasks from your last plan get a boost within their group.
**Regenerate** rebuilds the pending tasks and keeps the ones you've done or skipped.
Logging the matching attempt, follow-up, concept review or practice session ticks the task
off automatically, and you can record how long each task really took. Your **streak** counts
days with at least one completed task. The pace banner compares your backlog with the study
days left before your target date. It warns you but never changes your goal.

The logic lives in `src/core/planner.ts` and `src/core/pace.ts`, both covered by tests.

### Backup and restore

**Settings → Backup** downloads all your data as one JSON file (`/api/export`) and
restores from such a file. Restoring **replaces** everything in your account. Every row is
validated and gets a fresh ID, so a backup can be restored into any account, and a bad
file changes nothing. Sign-in details and CLI tokens are never included.

## Command line (`prepareloop`)

The `prepareloop` CLI reads and changes your data from a terminal. It's also how an agent
such as Claude Code works with Prepare Loop. It talks to a running app over HTTP with a
personal token, and only ever sees your own data. The design is in
[docs/cli.md](docs/cli.md).

Step-by-step install for macOS, Windows and Linux is at
[prepare-loop.vercel.app/install](https://prepare-loop.vercel.app/install) (the app's `/install`
page), and a guide to using it at [`/docs/cli`](https://prepare-loop.vercel.app/docs/cli). It
needs Node.js 22 or newer.

```bash
npm install -g prepareloop       # or `npm run cli:install` to build it from this checkout
prepareloop login                # approve in the browser; signs in to prepare-loop.vercel.app
prepareloop login --url http://localhost:3000   # or to your own copy of the app
prepareloop today                # today's plan, due revisions, follow-ups and interviews
prepareloop today --json         # the same as one JSON document, for scripts and agents
prepareloop status               # which app and account, and whether it works
prepareloop doctor               # what's wrong and how to fix it
```

- **Signing in:**
  - `prepareloop login` shows a code and opens `/cli/authorize`. Check that the code matches,
    choose read only or read + write, and approve.
  - Tokens last 90 days. They're stored in `~/.config/prepare-loop/credentials.json`, a file
    only you can read.
  - To see and revoke tokens, go to **Settings → CLI access**.
- **The app it talks to:** the hosted app by default, so users never type a URL. Developers
  pass `--url http://localhost:3000` (or set `PREPARELOOP_URL`), and a self-hosted deployment
  can change the built-in default with `PREPARELOOP_DEFAULT_URL`. A saved token is only ever
  sent to the app that issued it.
- **Profiles are accounts:** each login is saved under the account's email and becomes the
  current one; `prepareloop profile list` shows them and `prepareloop profile use <email>`
  switches. `PREPARELOOP_TOKEN` overrides the saved token.
- **Output and exit codes:** `--json` prints `{ "ok": true, "data": … }`, or
  `{ "ok": false, "error": { "code", "message" } }` on failure. The exit codes are:

  | Exit code | Meaning |
  | --- | --- |
  | 0 | success |
  | 2 | invalid input |
  | 3 | not found |
  | 4 | not signed in, or not allowed |
  | 5 | the app is unreachable |
  | 1 | anything else |

## Chat with your data (agent skill)

Prepare Loop comes with an agent skill, so you can ask your coding agent things like "what
should I do today?", "log two sum, clean in 25 minutes", "add the Stripe backend role,
referral from Priya" or "prep me for Friday's onsite". The agent answers by running
`prepareloop` on your behalf. It follows the [Agent Skills](https://agentskills.io) format, so
it works with any agent that reads skills.

```bash
npm install -g prepareloop        # or `npm run cli:install` from this checkout
prepareloop login                 # approve in the browser
prepareloop skill install         # finds every coding agent here and installs into each
```

It looks for each agent's own folder, so whichever you use (several, even) gets the skill.
To install for just one, pass its `--agent`:

| Agent | `--agent` | Installs to (every project) | With `--project` |
| --- | --- | --- | --- |
| Claude Code (the default) | `claude` | `~/.claude/skills` | `.claude/skills` |
| Codex | `codex` | `~/.codex/skills` (or `$CODEX_HOME/skills`) | `.agents/skills` |
| Cursor | `cursor` | `~/.cursor/skills` | `.cursor/skills` |
| Antigravity | `antigravity` | `~/.gemini/config/skills` | `.agents/skills` |
| Gemini CLI | `gemini` | `~/.gemini/skills` | `.gemini/skills` |
| GitHub Copilot | `copilot` | `~/.copilot/skills` | `.github/skills` |
| Others that read the shared folder | `agents` | `~/.agents/skills` | `.agents/skills` |

Then open the agent anywhere and ask. Any other agent: `--dir <its skills folder>`.

- **What it can do:** read and change your own data, and only your own, through the same
  checks as the website. It won't read or edit the config files, call the API directly, or
  handle tokens.
- **When it asks you:** only when it can't decide, for example when a name matches several
  records or a required detail is missing.
- **Updates:** the skill ships inside the CLI, so they never disagree. `prepareloop upgrade`
  refreshes it for every agent it's installed for, and `prepareloop doctor` warns when one
  is out of date.

The skill lives in [`skills/prepare-loop`](skills/prepare-loop): a short `SKILL.md` plus
references loaded only when needed. The command reference is generated from the CLI with
`npm run cli:docs`; the full version is [docs/cli-reference.md](docs/cli-reference.md).

## Keyboard shortcuts

Press `?` anywhere for the full list.

| Keys              | Where               | Action                                   |
| ----------------- | ------------------- | ---------------------------------------- |
| `⌘K` / `Ctrl+K`   | anywhere            | Command palette                          |
| `g` then a letter | anywhere            | Go to a page (`g t` Today, `g d` DSA, …) |
| `?`               | anywhere            | Shortcut help                            |
| `N`               | DSA                 | Focus the quick-add title                |
| `/`               | DSA                 | Focus search                             |
| `Alt+↑` / `Alt+↓` | Settings → Patterns | Move the focused pattern                 |
| `Space`, arrows   | Applications board  | Pick up a card, move it, drop it         |
| Arrow keys        | Log attempt form    | Choose the result                        |

## Development

### Tech stack

Next.js 16 (App Router) with TypeScript (strict mode), Tailwind CSS 4 and shadcn/ui
components, Drizzle ORM on SQLite (libSQL) or Postgres (node-postgres), Auth.js (next-auth v5) for
Google/GitHub OAuth, dnd-kit for the board, and Vitest for tests.

### Scripts

| Command               | What it does                                          |
| --------------------- | ----------------------------------------------------- |
| `npm run dev`         | Start the dev server                                  |
| `npm run build`       | Production build                                      |
| `npm start`           | Run the production build                              |
| `npm run lint`        | ESLint                                                |
| `npm run typecheck`   | Generate Next.js route types, then run `tsc --noEmit` |
| `npm test`            | Run the Vitest suite once (database tests on SQLite)  |
| `npm run test:pg`     | The same suite with database tests on Postgres        |
| `npm run test:watch`  | Vitest in watch mode                                  |
| `npm run test:e2e`    | Browser smoke test (needs `npm run build` and `npm run cli:build` first) |
| `npm run cli:build`   | Build the `prepareloop` CLI into `cli/dist`             |
| `npm run cli:install` | Build the CLI and install it globally                 |
| `npm run cli:docs`    | Regenerate the CLI command reference (skill and docs) |
| `npm run format`      | Format with Prettier (`format:check` to verify only)  |
| `npm run db:generate` | Generate SQLite and Postgres migrations after a schema edit |
| `npm run db:deploy`   | Release step: migrate `DATABASE_URL` and sync built-in lists |
| `npm run db:migrate`  | Apply pending SQLite migrations (`:pg` for Postgres)  |
| `npm run db:studio`   | Browse the database with Drizzle Studio (`:pg` too)   |

### Migrations

Change a schema in `src/db/schema/` and run `npm run db:generate`; commit both the SQLite and
the Postgres migration. Because the release step migrates *before* the new code takes traffic,
the old version keeps running against the new schema for a short while. So make each change
backward compatible and split breaking ones across two releases: add the new column or table
first, and drop the old one in a later release once nothing reads it.

### Tests

```bash
npm test
```

- **Business logic** (`src/core`) is made of pure functions: scheduling, the planner, pace,
  stats, pipeline rules, offer totals, email parsing and matching. Anything that depends
  on the date takes `today` as a `YYYY-MM-DD` argument, so tests never depend on the clock.
- **Database code** (`src/db`) is tested against a fresh in-memory database built from the
  real migrations (`openTestDb()`): SQLite with `npm test`, Postgres with `npm run test:pg`
  (PGlite, real Postgres compiled to WebAssembly, so no server is needed). That includes checks that one user can never
  read or change another user's data, and a backup round-trip test.

- **Browser smoke test** (`e2e/`, Playwright) runs the production build against a
  throwaway database with a test user signed in directly (no OAuth needed). It uses a
  fresh SQLite file, or Postgres if `E2E_DATABASE` is set to a `postgres://` URL. It completes
  onboarding, loads every page, runs the add-problem → log-attempt flow, and fails on
  server errors, error boundaries or console errors. Locally: `npx playwright install
  chromium` once, then `npm run build && npm run test:e2e`.

### Continuous integration

GitHub Actions workflows:

- **CI** (`.github/workflows/ci.yml`) runs on every pull request and push to `main`:
  - lint, typecheck and format check
  - the test suite on SQLite and on Postgres, which includes:
    - the user-isolation tests
    - the check that every server action and route runs an operation
    - the contract-lock and generated-reference checks
    - every documented CLI command
  - the migration drift check for both databases
  - workflow linting with actionlint, and skill validation against the Agent Skills spec
  - the production build
  - the CLI build, a check that it contains no server code, and a check of exactly what the npm package would publish
  - the browser smoke test and CLI end-to-end tests, on SQLite and on a real Postgres server
- **Security audit** (`security.yml`) runs `npm audit` on the app's production dependencies
  and on the packages bundled into the CLI. It fails only on **critical** advisories, and
  also runs every Monday.
- **Release** (`release.yml`): release-please release PRs for the web app and the CLI, then the
  versioned Docker image or the npm publish. See [Releases](#releases).
- **Docker image** (`docker-image.yml`) builds the app image. It publishes to
  `ghcr.io/<owner>/prepare-loop` from `main`; pull requests that touch the image only build it.
- **Delete merged branches** (`delete-merged-branch.yml`) deletes a pull request's branch
  once it's merged. Run it by hand from the Actions tab to clear out older merged branches.
  It only deletes a branch whose tip is exactly the commit that was merged.

### Releases

Two things are versioned independently by
[release-please](https://github.com/googleapis/release-please) in
`.github/workflows/release.yml`, from [conventional commits](https://www.conventionalcommits.org):

| Component | Lives in | Tag | What a release does |
| --- | --- | --- | --- |
| **Web app** | the repo root, except `cli/` | `vX.Y.Z` | GitHub Release + `CHANGELOG.md`, and the Docker image `ghcr.io/<owner>/prepare-loop` tagged `X.Y.Z`, `X.Y` and `latest` |
| **`prepareloop` CLI** | `cli/` | `prepareloop-vX.Y.Z` | GitHub Release + `cli/CHANGELOG.md`, and an npm publish |

How it works:

1. Merge pull requests to `main` with conventional titles: `fix:` is a patch, `feat:` a minor
   and `feat!:` (or a `BREAKING CHANGE:` footer) a major. While the version is below 1.0 a
   breaking change bumps the minor instead. A commit counts for the component whose files it
   changes; changes to the API contract or the skill touch `cli/contract.lock.json`, so they
   release the CLI too (regenerate it with `npm run cli:docs`).
2. release-please keeps one open release PR per component with the next version and its
   changelog. **Merge it when you want to ship.** That creates the tag and GitHub Release.
3. For the app, the same run builds and pushes the Docker image for that tag. The version is
   baked into the build (`/api/health` and the app footer show it). How production is deployed
   from a release is in [docs/deploy.md](docs/deploy.md).

**Release notes** (the in-app page and `prepareloop releases list`) come from
`src/presets/release-notes.ts`: add an entry for the version in the pull request that ships a
change worth telling people about, grouped as new, improved, fixed and known issues. The
release step copies the file into the database, so it is reviewed and versioned like code.

To cut a specific version, such as `1.0.0` for the public launch, push an empty commit to
`main` whose message ends with a `Release-As: 1.0.0` footer:

```bash
git commit --allow-empty -m "chore: release 1.0.0" -m "Release-As: 1.0.0"
```

**The app and the CLI talk through a versioned contract** (`CONTRACT_VERSION` in
`src/api/contract/index.ts`, checked by `cli/contract.lock.json`). Bump it whenever an
operation's input changes; an older CLI then tells its user to run `prepareloop upgrade`. Keep
the app able to serve the previous contract version for a release or two after a bump
if you want old CLIs to keep working during the changeover.

One-time setup in the repository settings:

- **Actions → General → Workflow permissions:** allow GitHub Actions to create and approve
  pull requests.
- **Secrets and variables → Actions:** the secret `NPM_TOKEN`, an npm granular token that can
  publish `prepareloop`.
- **Optional:** npm trusted publishing for this repository and `release.yml`, then set the
  variable `NPM_TRUSTED_PUBLISHING=true` and delete the secret.

Without an npm credential the CLI is still tagged on GitHub and the publish is skipped with a
notice. Users update with `prepareloop upgrade`. Interactive commands also mention a new
version once a day (turn this off with `PREPARELOOP_NO_UPDATE_CHECK=1`).

### Project layout

```
src/
  core/        Pure business logic (no database, no React, no clock)
  db/          Drizzle schemas (schema/sqlite.ts and schema/pg.ts, kept identical by a test),
               database client, repositories (all scoped by user id), backup
  app/         Routes. (app)/ holds signed-in pages; server actions live next to them.
               (marketing)/ is the public site: landing, /install and /docs/cli
  components/  UI: shadcn/ui primitives in ui/, app shell in shell/, the Loop mark in
               brand.tsx, feature components
  hooks/       Client hooks (form actions, hotkeys)
  lib/         Session helper, form parsing, small utilities
  assets/      Product screenshots the landing page shows (and this README links)
drizzle/       Generated SQL migrations, one folder per database (committed)
docs/          Vision, plan, schema; brand/ (logo, icons, colours)
public/        Installable-app icons for the web manifest
scripts/       Build, migration and docs scripts; screenshots/ rebuilds the product shots
```

Server code learns who the user is only through `requireUserId()` in `src/lib/session.ts`,
and every repository function takes that user id.

### Deploying

With SQLite the app needs a server with a persistent disk for the database file (a small
VM or a container with a volume). With Postgres (for example Neon, Supabase, RDS or your
own server) the app itself is stateless, so it can also run on platforms without a
persistent filesystem. Set `AUTH_URL`, use your real origin in the OAuth
callback URLs, and back up the database file (or use **Settings → Backup**).

## Brand

The logo, app icons, colours and usage notes are in [docs/brand](docs/brand). The same
artwork is wired into the app: the favicon, Apple touch icon, link-preview image and web
manifest in `src/app/`, and the mark in the sidebar via `src/components/brand.tsx`.

The product screenshots (here and on the landing page) come from a demo account, so they're
easy to refresh when the UI changes:

```bash
npm run screenshots:seed                         # a demo database: prepare-loop-demo.db
DATABASE_URL=prepare-loop-demo.db npm run dev    # in another terminal
npm run screenshots:capture                      # rewrites src/assets/screenshots/
```

## Troubleshooting

- **"No sign-in providers are configured"**: set `AUTH_GOOGLE_ID`/`AUTH_GOOGLE_SECRET`
  or `AUTH_GITHUB_ID`/`AUTH_GITHUB_SECRET` in `.env.local`, then restart `npm run dev`.
- **"That email is already registered with a different sign-in method"**: you signed up
  with the other provider; use that one.
- **OAuth "redirect_uri_mismatch"**: the callback URL registered with Google/GitHub must
  match exactly, including the port.
- **Sign-in fails after choosing an account**: the sign-in page says why. The full error is
  printed in the server's terminal as `[auth][error]`. The usual causes:
  - _"Sign-in started and finished on different addresses"_: open the app at the same
    address every time (`localhost` and `127.0.0.1` count as different sites), and set
    `AUTH_URL` to it.
  - _"rejected this app's client ID or secret"_: copy `AUTH_GOOGLE_ID` and
    `AUTH_GOOGLE_SECRET` (or the GitHub pair) again from the provider, then restart the
    app. Also check the OAuth consent screen lists you as a test user.
  - _"clock is out of sync"_: sync the system clock (common on WSL and VMs after sleep).
- **A "no such table" error after pulling new code while the dev server was running**:
  restart the dev server. Migrations are applied when the database is first opened.
- **Postgres "connection refused" or authentication errors on startup**: check
  `DATABASE_URL` (user, password, host, port, database name) and that the server accepts
  connections from the app. Add `?sslmode=require` for hosted Postgres that needs TLS.
