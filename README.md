# Offer Loop

A personal web app for interview season. It tracks your DSA and system design prep,
schedules revisions, plans each day and manages your job applications. Nothing is
preloaded: you add your own problems, patterns and companies, and the app organises them.
It is multi-user: each person signs in with Google or GitHub and sees only their own data.

See [`docs/vision.md`](docs/vision.md), [`docs/plan.md`](docs/plan.md) and
[`docs/schema.md`](docs/schema.md) for the vision, the phased plan and the data model.

## Status

| Phase | Scope                                                                    | State |
| ----- | ------------------------------------------------------------------------ | ----- |
| 1     | Setup, schema, login, onboarding, settings, patterns, DSA problem CRUD   | Done  |
| 2     | Attempts, timer, spaced-repetition scheduling, revision queue            | Done  |
| 3     | System design concepts and practice log                                  | Done  |
| 4     | Companies, applications kanban, contacts, follow-ups, interviews         | Done  |
| 5     | Daily planner, Today page, dashboard, weekly review                      | Done  |
| 6     | Stories, mocks, offers, JSON export/import                               | Done  |
| 7     | Gmail sync (read-only, suggestions only)                                 | Done  |
| 8     | Polish                                                                   | —     |

## How revision scheduling works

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

## How the daily planner works

The Today page builds a plan from your own data and saves it, so it doesn't reshuffle
when you refresh. Tasks are added in this order until your time for the day (set in
Settings, adjustable on the page) is used up:

1. **Interview prep** for interviews in the next 3 days. Each comes with suggestions:
   problems to redo from the interview's focus patterns (or your weakest patterns),
   weak concepts for system design rounds, and stories for behavioral rounds.
2. **Due revisions**, oldest first.
3. **Application follow-ups** due today or overdue.
4. **New problems** from your backlog, starting with your weakest pattern (lowest
   clean-solve rate among patterns you've started; ties and no data fall back to your
   pattern order). A one-hour "study the pattern" task comes before the first problem
   of a pattern you haven't studied yet.
5. **System design**: a practice session or concept review if you haven't done either
   in 3 days, whichever you did less recently.

Priorities 1–3 are always included, even past your budget, and flagged as over budget.
Unfinished or skipped tasks from your last plan get a boost within their group.
**Regenerate** rebuilds the pending tasks and keeps the ones you've done or skipped.
Logging the matching attempt, follow-up, concept review or practice session ticks the
task off automatically. Your **streak** counts days with at least one completed task.
The pace banner compares your backlog with the study days left before your target
date. It warns you but never changes your goal.

The logic lives in `src/core/planner.ts` and `src/core/pace.ts`, both covered by tests.

## Backup and restore

**Settings → Backup** downloads all your data as one JSON file (`/api/export`) and
restores from such a file. Restoring **replaces** everything in your account. Every row
is validated and gets a fresh ID, so a backup can be restored into any account, and a
bad file changes nothing. Sign-in details, Gmail tokens and processed-email records are never included.

## Tech stack

Next.js 16 (App Router) with TypeScript (strict mode), Tailwind CSS 4 and shadcn/ui
components, SQLite via better-sqlite3 and Drizzle ORM, Auth.js (next-auth v5) for
Google/GitHub OAuth, and Vitest for tests.

## Setup

Requirements: Node.js 20.9+ (22 recommended) and npm.

```bash
npm install
cp .env.example .env.local   # then fill in the values, see below
npm run dev                  # http://localhost:3000
```

The SQLite file is created, and any pending migrations applied, automatically the first
time the app opens the database (`npm run db:migrate` does the same by hand).

On first sign-in you are asked for your time zone, target date, hours available on each
day of the week and daily new-problem goal. Everything can be changed later in
**Settings**, which is also where you manage your patterns.

### Environment variables

All secrets live in `.env.local`, which is git-ignored. Never commit it.

| Variable             | Required          | Description                                                                                  |
| -------------------- | ----------------- | -------------------------------------------------------------------------------------------- |
| `DATABASE_URL`       | no                | Path to the SQLite file. Defaults to `offer-loop.db` in the project root.                    |
| `AUTH_SECRET`        | yes               | Random secret for signing sessions: `npx auth secret` or `openssl rand -base64 32`.          |
| `AUTH_GOOGLE_ID`     | one provider min. | Google OAuth client ID.                                                                      |
| `AUTH_GOOGLE_SECRET` | with the ID       | Google OAuth client secret.                                                                  |
| `AUTH_GITHUB_ID`     | one provider min. | GitHub OAuth app client ID.                                                                  |
| `AUTH_GITHUB_SECRET` | with the ID       | GitHub OAuth app client secret.                                                              |
| `ENCRYPTION_KEY`     | for email sync    | 32 random bytes, base64 (`openssl rand -base64 32`). Encrypts Gmail tokens at rest.          |
| `LLM_BASE_URL`       | for email sync    | Base URL of an OpenAI-compatible chat-completions API, e.g. `https://opencode.ai/zen/v1`.     |
| `LLM_API_KEY`        | for email sync    | API key for that endpoint.                                                                   |
| `LLM_MODEL`          | for email sync    | Model name to use for reading emails.                                                        |

The sign-in page only shows providers whose ID and secret are both set.

When deploying somewhere other than `localhost`, also set `AUTH_URL` to your site's URL
(e.g. `https://offers.example.com`) and use that origin in the callback URLs below.

### Creating OAuth credentials for login

**Google**

1. Open the [Google Cloud console](https://console.cloud.google.com/) and create (or pick)
   a project.
2. Go to **APIs & Services → OAuth consent screen**. Choose _External_, fill in the app
   name and your email, and add yourself as a test user while the app is in testing mode.
   Login only needs the default `openid`, `email` and `profile` scopes.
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

If the same email address is used with both providers, sign in with whichever you used
first. Accounts are not linked automatically.

## Email sync (Gmail, read-only)

The **Email inbox** page can read your job-related email and *suggest* pipeline updates,
such as "Create application: Acme, Backend Engineer, Applied on Sep 20" or "Move Acme to
Technical screen". **Nothing is applied until you approve it**, and you can edit or
reject each suggestion.

What it does and doesn't do:

- It asks Google only for `https://www.googleapis.com/auth/gmail.readonly`. It never
  sends, deletes, labels or modifies email.
- For each message it fetches only the From, Subject and Date headers and Gmail's short
  snippet. Message bodies are never downloaded or stored.
- Only the sender, subject, date and snippet go to the language model.
- The database keeps the message ID, those headers, the snippet (up to 500 characters)
  and the extracted fields. Messages already processed are skipped on later syncs.
- Tokens are encrypted with `ENCRYPTION_KEY` and refreshed automatically. **Disconnect**
  revokes them at Google.
- Rate limits get retries with backoff. A reply the model can't parse is marked
  "couldn't read" and doesn't stop the sync.

### Setting up Gmail access

Email sync uses the same Google OAuth client as sign-in, plus one extra redirect URI.

1. In the [Google Cloud console](https://console.cloud.google.com/), open the project that
   holds your login OAuth client.
2. **APIs & Services → Library**: search for **Gmail API** and click **Enable**.
3. **APIs & Services → OAuth consent screen**:
   - Under scopes, add `.../auth/gmail.readonly`.
   - While the app is in **Testing**, add every Gmail address that will connect as a
     **test user**. `gmail.readonly` is a restricted scope, so a public app used by
     people outside your test users needs Google's verification (a security assessment).
     Personal or small-group use in Testing mode doesn't.
4. **APIs & Services → Credentials**: open your OAuth client and add this authorised
   redirect URI:
   `http://localhost:3000/api/gmail/callback` (use your real origin when deployed, and
   set `AUTH_URL`).
5. Set `ENCRYPTION_KEY` and the three `LLM_*` variables in `.env.local` and restart.
6. In the app, go to **Email inbox → Connect Gmail**, approve read-only access, then
   click **Sync email**. How far back it looks is set in **Settings → Email sync**
   (default 30 days).

In Testing mode Google expires refresh tokens after 7 days. If sync says access expired,
disconnect and connect again.

## Scripts

| Command                | What it does                                              |
| ---------------------- | --------------------------------------------------------- |
| `npm run dev`          | Start the dev server                                      |
| `npm run build`        | Production build                                          |
| `npm start`            | Run the production build                                  |
| `npm run lint`         | ESLint                                                    |
| `npm run typecheck`    | Generate Next.js route types, then run `tsc --noEmit`     |
| `npm test`             | Run the Vitest suite once                                 |
| `npm run test:watch`   | Vitest in watch mode                                      |
| `npm run format`       | Format with Prettier (`format:check` to verify only)      |
| `npm run db:generate`  | Generate a new SQL migration after editing the schema     |
| `npm run db:migrate`   | Apply pending migrations to `DATABASE_URL`                |
| `npm run db:studio`    | Browse the database with Drizzle Studio                   |

## Tests

```bash
npm test
```

- **Business logic** (`src/core`) is made of pure functions. Anything that depends on the
  date takes `today` as a `YYYY-MM-DD` argument, so tests never depend on the clock.
- **Database code** (`src/db/repos`) is tested against a fresh in-memory SQLite database
  built from the real migrations (`openTestDb()`). That includes checks that one user can
  never read or change another user's data.

## Project layout

```
src/
  core/        Pure business logic (dates, settings; later scheduling, planning, stats)
  db/          Drizzle schema, database client, repositories (all scoped by user id)
  app/         Routes. (app)/ holds signed-in pages; server actions live next to them
  components/  UI: shadcn/ui primitives in ui/, app shell in shell/, feature components
  hooks/       Client hooks (form actions, hotkeys)
  lib/         Session helper, form parsing, small utilities
drizzle/       Generated SQL migrations (committed)
docs/          Vision, plan, schema
```

Server code learns who the user is only through `requireUserId()` in
`src/lib/session.ts`, and every repository function takes that user id.

## Keyboard shortcuts

Press `?` anywhere for the full list.

| Keys                   | Where               | Action                                   |
| ---------------------- | ------------------- | ---------------------------------------- |
| `⌘K` / `Ctrl+K`        | anywhere            | Command palette                          |
| `g` then a letter      | anywhere            | Go to a page (`g t` Today, `g d` DSA, …) |
| `?`                    | anywhere            | Shortcut help                            |
| `N`                    | DSA                 | Focus the quick-add title                |
| `/`                    | DSA                 | Focus search                             |
| `Alt+↑` / `Alt+↓`      | Settings → Patterns | Move the focused pattern                 |
| `Space`, arrows        | Applications board  | Pick up a card, move it, drop it         |
| Arrow keys             | Log attempt form    | Choose the result                        |
