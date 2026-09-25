# Offer Loop CLI and agent skill: design and plan

Status: **approved** (see section 10 for the decisions).

## 1. Goal

Chat with Claude Code (or any agent harness that can run shell commands) about your prep and
job search, and have it read and change your real Offer Loop data:

> "What's on my plate today?" · "Log Two Sum, solved clean in 25 minutes" · "Add an
> application: Stripe, Backend Engineer, referral from Priya, applied today" · "I have a
> Stripe onsite Friday. What should I prep and which stories fit?" · "How's my pace?"

Three pieces make that work:

1. **An HTTP API** (`/api/v1`) in the app, authenticated with personal tokens.
2. **A CLI** (`offerloop`) that calls the API: pleasant for you, predictable (`--json`) for
   agents.
3. **A skill** (`skills/offer-loop/SKILL.md`) that teaches the agent the CLI, the workflows
   and the safety rules.

The main requirement: **the CLI stays in sync with the app as features are added.** Section 6
covers how that is enforced rather than hoped for.

## 2. Architecture

```
 you ──chat──▶ Claude Code ──runs──▶ offerloop CLI ──HTTPS + token──▶ Offer Loop app ──▶ DB
                  ▲                        │                               │
                  └── skill (how/when) ────┘            same operation handlers as the web UI
```

**The CLI talks to the app over HTTP, never to the database directly.**

- It works the same against a local app (`npm run dev` or `docker compose up`) and a
  deployed one.
- Every request goes through the same user scoping, validation and business rules as the
  web UI.
- It keeps the database driver, migrations and secrets (encryption key, OAuth secrets) out
  of the CLI.

The cost: the app has to be running. `offerloop doctor` says so plainly when it isn't.

### 2.1 One operation registry, used by the API, the CLI and the skill

All CLI-reachable behaviour is defined once, as **operations**:

```ts
// src/api/contract/applications.ts: shared, no server imports (the CLI bundles this)
export const createApplication = defineOperation({
  name: "applications.create",
  summary: "Add a job application",
  access: "write",                         // read | write | destructive
  input: applicationInputSchema.extend({ company: z.string().optional() }),  // reuses repo zod
  output: applicationSchema,
  cli: {
    command: ["applications", "add"],
    positional: ["company", "role"],
    examples: ['offerloop applications add Stripe "Backend Engineer" --source referral'],
  },
});

// src/api/handlers/applications.ts: server only
export const handlers = {
  "applications.create": async ({ db, userId, today }, input) => { ... },
} satisfies HandlerMap<"applications">;
```

From the registry:

| Consumer        | What it gets                                                                    |
| --------------- | ------------------------------------------------------------------------------- |
| API             | `POST /api/v1/ops/<name>`: validated input, handler call, typed JSON response    |
| Web UI          | Server actions call the **same handlers** (see 2.2)                             |
| CLI             | Commands, flags, help text and examples, generated from `cli` + the zod schemas  |
| Skill           | `skills/offer-loop/references/commands-*.md`, generated      |
| Humans          | `docs/cli-reference.md` (generated) and `GET /api/v1/manifest` (JSON Schema)     |

The API is RPC style (`/ops/applications.create`) rather than REST resources: one route
handler, one-to-one with operations, trivial to generate. The CLI stays noun/verb
(`offerloop applications add`).

### 2.2 Web UI and CLI share one code path

Some behaviour lives in server actions today, not repos. For example, logging an attempt
also ticks off the matching plan task, and approving an email suggestion creates the
application. If the CLI called repos directly, it would silently skip those side effects.

So server actions become thin wrappers: parse the form, call the operation handler, then
revalidate and redirect. There is one implementation, and a test enforces it (section 6).

## 3. Authentication

The web app signs in with Google or GitHub OAuth; a CLI can't use a browser cookie. The CLI
uses **personal API tokens**, which it gets through a **browser approval ("device") flow**.

### 3.1 Logging in (normal path)

```
$ offerloop login                                   # --url defaults to http://localhost:3000
Open http://localhost:3000/cli/authorize and confirm the code  WDJB-MJHT
(opening your browser…)  waiting for approval ✓
Signed in as rishabh@… on http://localhost:3000 (token "laptop-cli", read + write)
```

1. The CLI calls `POST /api/v1/auth/device` and gets a `deviceCode` (secret, kept by the
   CLI), a `userCode` (`WDJB-MJHT`) and an expiry (10 minutes).
2. You open `/cli/authorize`, which uses the normal OAuth sign-in if you aren't signed in.
   You check that the code matches, pick access (read only / read + write) and approve.
3. The CLI polls `POST /api/v1/auth/device/token` every few seconds and receives the token
   once approved.

You approve in a browser where you're already signed in, so there are no passwords and no
copy-pasting of secrets. It also works over SSH: the URL and code are printed.

### 3.2 Tokens

- **Format:** `olp_` followed by 32 random bytes (base64url). **Only a SHA-256 hash is
  stored.** The token is shown once and can't be recovered.
- **Table:** `api_tokens`, added to both schemas and both migration sets. Columns: `id`,
  `user_id`, `name`, `prefix` (first 8 characters, for display), `hash`, `access`
  (`read` | `write`), `created_at`, `last_used_at`, `expires_at`, `revoked_at`.
- **Device codes:** `device_codes` table (hashed device code, user code, status, user id
  when approved, expiry). Rows are deleted once used or expired.
- **Settings → CLI access:** list tokens (name, access, created, last used, expires),
  revoke, and create one manually (for machines without a browser; the value is shown once).
- **Expiry:** 90 days by default, renewed by `offerloop login`. Configurable; see open
  decisions.
- **Access levels:**
  - `read` tokens can only call read operations.
  - `write` tokens can do everything except the account-level operations listed under
    "Out of scope" (e.g. deleting the account).
  - Destructive operations (deletes, backup restore) also require an explicit `confirm: true`
    in the request. The CLI sends it only with `--yes` or after an interactive yes.
- **Transport:** `Authorization: Bearer olp_…` only. Cookies are ignored on `/api/v1`, so
  there is no CSRF surface.
- **Rate limit:** 120 requests per minute per token (in memory), returning `429` with
  `Retry-After`.
- **Where the CLI keeps it:**
  - `~/.config/offer-loop/credentials.json` with mode `0600`, one entry per profile
    (`--profile work`).
  - `OFFERLOOP_URL` and `OFFERLOOP_TOKEN` env vars override the file (CI, containers).
  - `offerloop login --token -` reads a manually created token from stdin, so it never lands
    in shell history.
  - The CLI never prints a token again after login.
- **Logout:** `offerloop logout` revokes the token on the server and deletes it locally.

### 3.3 Things that stay browser-only

- **Connecting Gmail** needs Google's consent screen. `offerloop inbox connect` prints and
  opens the URL; everything after that (sync, review, approve) works from the CLI.
- **Initial sign-up / onboarding.** The CLI tells you to finish onboarding in the browser if
  it hasn't happened yet.

### 3.4 Your data only: how writes stay scoped to the signed-in user

A token acts for exactly one user, and nothing a client sends can change which user that is.

1. **Identity comes only from the token.**
   - The dispatcher resolves `Authorization: Bearer …` to a user id on the server: hash
     lookup, then the checks for not revoked, not expired and user still exists.
   - It passes that id to the handler as `ctx.userId`.
2. **No operation accepts a user id.**
   - Every input schema is `.strict()`, so a `userId` (or any unknown field) in a request is
     rejected with `400`, not ignored.
   - Handlers never read a user id from input.
3. **Every query is scoped.**
   - Handlers only call repository functions, and those already take `userId` and filter on
     it in every `select`, `update` and `delete`.
   - Handlers get no raw database access beyond what the repositories expose.
4. **References are checked for ownership.**
   - Any id in the input (application, company, problem, pattern, story, interview…) is
     loaded with the caller's user id before it's used.
   - Another user's id behaves exactly like a missing one: `404 not_found`, with no hint that
     it exists.
   - This covers links too: you can't attach your story to someone else's interview.
5. **Device approval binds to the browser session.** The token is issued to whoever is signed
   in on `/cli/authorize` when they press Approve. The CLI never names a user.
6. **Search, lists and the manifest only ever return the caller's data.** Backup export is the
   caller's data only, and restore only replaces the caller's data (as today).
7. **Automatic isolation tests:**
   - A test in CI walks the whole operation registry.
   - For every operation, it seeds data for Alice and Bob, then calls the operation as Bob
     with Alice's ids.
   - The call must return `not_found` (or an empty result), and Alice's rows must be
     byte-identical afterwards.
   - Each operation must provide a fixture for this test. A new operation without one fails
     CI, so isolation can't be forgotten.
   - It also runs every operation with an extra `userId` field and expects `400`.
8. **Read tokens can't write.** Access is checked in the dispatcher before the handler runs.
   Destructive operations additionally require `confirm: true`.

## 4. The CLI

### 4.1 Conventions

- **Command shape:** `offerloop <area> <verb> [args] [--flags]`.
- **Help:** `--help` at every level, with examples.
- **Human output:** readable tables and summaries, coloured when the output is a terminal.
- **`--json`:**
  - Success prints exactly one JSON document: `{"ok":true,"data":…}`.
  - Failure prints `{"ok":false,"error":{"code","message","fields"}}`.
  - Nothing else goes to stdout; progress messages go to stderr.
- **Exit codes:**
  - `0` ok
  - `2` invalid input
  - `3` not found
  - `4` not signed in, or forbidden
  - `5` app unreachable, or a server error
  - `1` anything else
- **References:**
  - Things can be referred to by id or by name: `offerloop problems show "two sum"`.
  - An ambiguous name fails with the candidates listed (exit 2); the CLI never guesses.
- **Dates:**
  - `today`, `tomorrow`, `mon`…`sun` (the next one), `+3d`, or `YYYY-MM-DD`.
  - "Today" is always the server's today in your configured time zone, not the laptop's.
- **Long text** (story fields, notes): `--notes @file.md`, or `-` to read from stdin.
- **Global flags:** `--json`, `--profile`, `--url`, `--yes`, `--quiet`, `--no-color`.
- **Version check:**
  - Every response carries the app's contract version.
  - A newer app prints one line: "a newer CLI is available: run `npm run cli:install`".
  - An incompatible app refuses to run with a clear message.

### 4.2 Commands

**Account**

| Command | What it does |
| --- | --- |
| `login`, `logout` | Sign in through the browser approval flow; sign out and revoke the token |
| `whoami` | Show the signed-in user and app |
| `status` | App reachable? Signed in? Versions match? |
| `doctor` | Diagnose problems with fixes |
| `tokens list \| revoke` | Manage API tokens |

**Today**

| Command | What it does |
| --- | --- |
| `today` | Today's plan, due revisions, follow-ups, upcoming interviews and pace warning in one view (the agent's usual first call) |
| `plan show [date]` | Show the plan for a day |
| `plan done <task>` | Mark a plan task done |
| `plan skip <task>` | Skip a plan task |
| `plan regenerate` | Rebuild today's plan |

**DSA**

| Command | What it does |
| --- | --- |
| `problems list [--status --pattern --difficulty --search]` | List problems |
| `problems show <problem>` | A problem with its attempts and schedule |
| `problems add <title> [--url --difficulty --pattern…]` | Add a problem |
| `problems update <problem> …` | Edit a problem |
| `problems delete <problem>` | Delete a problem |
| `attempt <problem> clean\|hints\|failed [--minutes --date --notes]` | Log an attempt; returns the new schedule |
| `attempts list <problem>` | List a problem's attempts |
| `attempts update` / `attempts delete` | Edit or remove an attempt |
| `revision` | The due queue |
| `problems unmaster <problem>` | Put a mastered problem back into revision |
| `patterns list \| add \| rename \| status \| move \| delete` | Manage patterns |
| `presets list \| import <list>` | See and import starter lists |

**System design**

| Command | What it does |
| --- | --- |
| `concepts list [--category --needs-review]` | List concepts |
| `concepts add` / `concepts update` / `concepts delete` | Manage concepts |
| `concepts review <concept> --confidence 1-5` | Record a review |
| `practice list` / `practice log <question> --rating 1-5 [--missed --notes]` | See or log design practice |
| `practice update` / `practice delete` | Edit or remove a practice entry |
| `questions list [--category --unpractised]` | The question bank, with practice counts |
| `concepts import-presets` | Import the starter concepts |

**Job search**

| Command | What it does |
| --- | --- |
| `applications list [--stage --company]` | List applications |
| `applications show <app>` | An application with its history |
| `applications add <company> <role> [--source --applied --url --notes]` | Add an application; creates the company if it's new |
| `applications update` | Edit an application |
| `applications move <app> <stage>` | Move an application to another stage |
| `applications follow-up <app> --on <date> \| --done` | Set or clear a follow-up |
| `applications delete` | Delete an application |
| `companies list \| show \| add \| update \| delete` | Manage companies |
| `contacts list \| add \| update \| contacted \| delete` | Manage contacts |
| `interviews list [--upcoming]` | List interviews |
| `interviews show <interview>` | An interview with its checklist, linked stories and linked patterns |
| `interviews add <app> --round --on <datetime>` | Add an interview |
| `interviews update` / `interviews delete` | Edit or remove an interview |
| `interviews checklist add \| done \| remove` | Manage an interview's checklist |
| `interviews stories <interview> <story>…` | Link stories to an interview |
| `stories list [--tag]` | List stories |
| `stories show` | Show a story |
| `stories add <title> [--situation --task --action --result --tags]` | Add a story (fields can come from a file or stdin) |
| `stories update` / `stories delete` | Edit or remove a story |
| `mocks list \| add \| update \| delete` | Manage mock interviews |
| `offers list \| compare \| add \| update \| delete` | Manage offers (`compare` shows first-year and annualised totals side by side) |

**Inbox and insight**

| Command | What it does |
| --- | --- |
| `inbox sync` | Pull new job emails from Gmail |
| `inbox list` | Pending suggestions |
| `inbox approve <id>` / `inbox reject <id>` | Accept or dismiss a suggestion |
| `inbox connect` | Open the Gmail consent page |
| `inbox disconnect` | Disconnect Gmail |
| `stats` | Pace, streak, pattern strength, funnel, planned vs actual time |
| `weekly [--week]` | This week's review |
| `weekly reflect` | Save the weekly reflection |
| `search <text>` | Across problems, concepts, applications, companies, contacts and stories. New operation, useful for agents resolving names. |

**Setup and maintenance**

| Command | What it does |
| --- | --- |
| `settings show` / `settings set <key> <value>` | View or change settings |
| `backup export [file]` | Save a backup |
| `backup import <file> --replace-all` | Destructive: needs `--yes` (or an interactive yes) |
| `skill install [--project]` | Install the skill (section 5) |
| `completion bash\|zsh\|fish` | Shell completion |

### 4.3 Packaging, publishing and upgrading

- **Package:** `cli/` in this repo, published to the public npm registry as **`offerloop`**.
  - The name is currently unclaimed and matches the binary.
  - The package ships the bundled CLI (a single file built with tsup: commander + zod + the
    shared contract) and the skill directory.
  - `files` in `package.json` is a whitelist, so no source, tests or env files are published.
  - Requires Node 22 or later.
- **Install:** `npm install -g offerloop` (or `npx offerloop …`). From a checkout without
  npm, `npm run cli:install` builds and installs the local copy.
- **Versions:** semver, separate from the app.
  - The CLI knows which API contract versions it speaks.
  - The app reports its own contract version in every response.
- **Upgrade:**
  - `offerloop upgrade` runs `npm install -g offerloop@latest` and then reinstalls the skill.
  - Once a day the CLI checks the npm registry (cached, never blocking, off with
    `OFFERLOOP_NO_UPDATE_CHECK=1`) and prints a single line when a newer version exists.
  - If the app's contract is newer than the CLI supports, the CLI says to upgrade and stops
    instead of misbehaving.
- **Releasing:** automated with release-please (section 8). You never bump versions by hand:
  1. Commits that touch the CLI or the contract use conventional messages (`feat(cli): …`,
     `fix(cli): …`), which this repo already does.
  2. release-please keeps a **release PR** open with the next version and a generated
     `cli/CHANGELOG.md`.
  3. Merging that PR tags `cli-vX.Y.Z`, creates a GitHub Release and publishes to npm.
- **What you'll need to add:** one GitHub secret, `NPM_TOKEN` (a granular npm token with
  publish rights for `offerloop`). Everything else is in place. After the first publish you
  can switch npm to *trusted publishing* (OIDC from GitHub Actions) and delete the secret; the
  workflow supports both.
- **Note on provenance:** npm provenance attestations need a **public** source repository.
  While this repo is private, the workflow publishes without `--provenance`, and turns it on
  automatically if the repo becomes public. The published CLI's code is public on npm either
  way. It contains no secrets, and a CI check (`npm pack --dry-run` against the whitelist)
  guarantees that.

## 5. The skill

It follows the [Agent Skills specification](https://agentskills.io/specification), and lives
in `skills/offer-loop/`. The package includes it, so `offerloop skill install` works anywhere.

```
skills/offer-loop/
├── SKILL.md                         short: when to use, setup check, rules, common tasks, index
└── references/
    ├── commands-account.md          GENERATED from the CLI: one file per area, so the agent
    ├── commands-today.md            loads only what the task needs
    ├── commands-dsa.md
    ├── commands-system-design.md
    ├── commands-job-search.md
    ├── commands-settings.md
    ├── workflows.md                 recipes: daily briefing, logging, interview prep, stories, inbox
    ├── data-model.md                what problems, patterns, stages, rounds, confidence etc. mean
    └── troubleshooting.md           exit codes, login, unreachable app, version mismatch
```

The skill's files are embedded in the CLI bundle, so `offerloop skill install` always
installs the version that matches the CLI. Tests check that the bundle matches the repo,
that the generated references are current, and that every documented example command
(contract examples and the SKILL.md task table) actually runs.

**Following the spec:**

- **Frontmatter:**
  - `name: offer-loop`, which matches the directory.
  - `description` (under 1024 characters) says what it does and when to use it, with trigger
    words: interview prep, DSA, revision, system design, applications, recruiters,
    interviews, STAR stories, offers, "what should I do today", pace, streak.
  - `compatibility`: "Requires the offerloop CLI (npm install -g offerloop) and a running
    Offer Loop app".
  - `metadata`: `{ version, cli-version-min }`.
  - `allowed-tools: Bash(offerloop:*)`, so the agent can run the CLI without approving every
    call where the harness supports it.
- **Size:**
  - The `SKILL.md` body stays well under the spec's 500 lines, or about 5,000 tokens (target
    under 150 lines).
  - Detail lives in `references/`, one level deep, loaded only when a task needs it.
- **No `scripts/`.**
  - Everything the agent runs is the CLI itself; `offerloop doctor --json` is the "check
    setup" script.
  - A script would duplicate CLI behaviour and drift from it.
  - If a need shows up later (for example, a formatter for weekly summaries), it goes in
    `scripts/` with its dependencies stated.
- **No `assets/`** for now. A STAR story template may be added to `assets/` if it's useful.
- **Validation:** CI runs the reference validator `skills-ref validate skills/offer-loop` and
  checks that the generated `references/commands-*.md` match the CLI (`npm run cli:docs`).

**Installing:** `offerloop skill install` copies the skill to `~/.claude/skills/offer-loop`,
which is available in every project. `--project` installs into `./.claude/skills` instead.
`offerloop upgrade` reinstalls it, and `offerloop doctor` warns if the installed skill is older
than the CLI.

**What SKILL.md says** (the rules; the details are in the references):

- **Output and orientation:** always pass `--json`. Start with `offerloop today --json` to
  learn the date, time zone and state.
- **Resolve before writing:** look names up first (`search`, `list --json`), and ask the user
  to disambiguate instead of guessing.
- **Act without asking:** add, log, update, move, delete and import directly (passing `--yes`
  where the CLI needs it), then report exactly what changed (ids, new stage, next review
  date). Ask only when you genuinely can't decide: an ambiguous name, missing required
  information, or conflicting instructions.
- **Never** print or ask for tokens, edit `~/.config/offer-loop`, or call the API directly.
  Only the CLI.
- **Auth errors (exit 4):** run `offerloop login`, show the user the URL and code, and wait.
- **Unreachable app (exit 5):** tell the user to start the app. Don't retry in a loop.
- **Missing features:** if the CLI can't do something, say so. Don't work around it.

**Workflows in `references/workflows.md`** (examples of what it can answer):

| You say | The agent does |
| --- | --- |
| "What should I do today?" | `today` → summarises the plan, due revisions, follow-ups and interviews; flags the pace warning |
| "Log two sum, solved it clean in 25" | `search` → `attempt <id> clean --minutes 25` → reports the next review date and whether the plan task was ticked |
| "Add Stripe backend role, referral from Priya, applied today" | `search` (creates Stripe if new) → `applications add` → offers to add Priya as a contact |
| "Stripe onsite Friday, prep me" | `interviews add` (if missing) → `interviews show` → patterns to revise, due problems in those patterns, stories linked or suggested by tag, checklist items |
| "Turn this into a STAR story: …" | Drafts the four fields, shows them, then `stories add` with tags |
| "Which companies went quiet?" | `applications list --json` → stale applications and due follow-ups |
| "How am I doing?" | `stats` + `weekly` → pace vs target date, streak, weakest patterns, funnel |
| "Any new job emails?" | `inbox sync` → `inbox list` → walks through suggestions and approves or rejects one by one |

## 6. Keeping the CLI current (enforced)

"Constantly maintained as each thing is built" becomes CI failures, not a convention:

1. **Parity test:**
   - Every exported server action (`src/app/**/*actions.ts`) and API route must map to an
     operation, or sit on a short allowlist with a reason (for example the Gmail OAuth
     callback).
   - A new UI mutation without an operation fails CI.
2. **Handler, CLI and isolation coverage:**
   - Every contract has a handler, enforced at compile time.
   - Every operation has a CLI command and a user-isolation fixture (3.4), enforced by tests.
3. **Generated docs drift check:**
   - `npm run cli:docs` regenerates `skills/offer-loop/references/commands-*.md` and
     `docs/cli-reference.md`.
   - CI fails if they're stale, the same way as the migration drift check.
4. **Skill validation:** `skills-ref validate` against the spec.
5. **CLI end-to-end:**
   - Runs on both databases, in the existing e2e job.
   - Drives the real built `offerloop` binary against the built app: login with a seeded
     token, add, list, move, attempt, delete, the `--json` shape, exit codes, auth failure,
     and a cross-user attempt.
6. **Contract version:** `cli/contract.lock.json` records the contract version and hashes
   of every operation's input and of the skill. Changing an operation without bumping
   `CONTRACT_VERSION` fails a test. Because the lock lives in `cli/`, contract and skill
   changes also trigger a CLI release.
7. **Package contents:** `npm pack --dry-run` must match the whitelist (no source maps with
   sources, no `.env`, no tests).
8. **Repo rules:**
   - An `AGENTS.md` section: "Adding a feature? Add or extend an operation, its isolation
     fixture, a CLI command, and a skill workflow if it's chat-worthy."
   - A PR template checkbox for the same.

## 7. Phases

Each phase gets its own issue, branch and PR, and is merged when CI is green, back to back,
once you approve this plan.

| # | Phase | What ships | Done when |
| --- | --- | --- | --- |
| 1 | **API foundation, tokens, isolation** | `api_tokens` and `device_codes` (both databases, migrations), token hashing and checks, `/api/v1` dispatcher with strict inputs, error model, rate limit, manifest, Settings → CLI access, first operations `me` and `today`, isolation test harness | Tests: token lifecycle, access levels, expiry, revocation, rate limit, isolation suite |
| 2 | **CLI core** | `cli/` package, generated command tree, config and profiles, device login, `whoami`, `status`, `doctor`, `today`, output and exit codes, `--json`, `cli:install`, CLI e2e in CI | `offerloop login && offerloop today` works on SQLite and Postgres |
| 3 | **Read operations** | Every list and show, `revision`, `stats`, `weekly`, `questions`, `search`, name resolution | Unit and isolation tests per operation |
| 4 | **Write operations and one code path** | Every add, update, move, log and delete, `inbox`, `backup`, `settings set`; server actions call the same handlers; destructive confirmation | UI tests unchanged and green; parity test passes |
| 5 | **Skill** | `skills/offer-loop` per the spec, generated `commands-*.md`, `skill install`, README "Chat with your data" | `skills-ref validate` passes; scripted walkthrough of the workflows against a seeded app |
| 6 | **Release and upgrade** | npm package metadata, `upgrade` command and update check, release-please config, publish workflow (dry-run until `NPM_TOKEN` exists), pack check | Release PR appears; publish job runs in dry-run mode and is green |
| 7 | **Guardrails and workflows** | Parity test, docs drift, contract-version test, AGENTS.md rule, PR template, the new workflows in section 8 | Deliberately adding an unmapped server action fails CI |

## 8. GitHub Actions

**New or changed:**

| Workflow | Trigger | What it does | Secrets |
| --- | --- | --- | --- |
| `ci.yml` (extended) | PRs, pushes to main | Adds a CLI build and unit tests, CLI e2e on SQLite and Postgres, isolation suite, docs drift, `skills-ref validate`, pack check | none |
| `release-cli.yml` (new) | Push to main | release-please maintains the CLI release PR. When that PR merges: build, test, `npm publish`, tag and GitHub Release. **Skips the publish with a notice if `NPM_TOKEN` isn't set**, so it's safe to merge before you add the secret. | `NPM_TOKEN` (you add it) |
| `security.yml` (extended) | PRs, pushes, weekly | Also audits the CLI package's dependencies (critical only, same policy as today) | none |
| `delete-merged-branch.yml` (new, optional) | PR closed as merged | Deletes the PR's branch using the built-in `GITHUB_TOKEN`. Fixes the leftover-branches chore, since this session can't delete branches. | none |
| `docker-image.yml` (new, optional) | App release tag or manual | Builds the existing Dockerfile and pushes `ghcr.io/rishabhspark/offer-loop`, so a server can run the app with `docker pull` instead of building. | none (`GITHUB_TOKEN`) |

**Repo settings you'd change** (one-time clicks, not secrets):

- Settings → Actions → General → Workflow permissions: allow GitHub Actions to **create and
  approve pull requests**. release-please needs this to open its release PR.
- Settings → Secrets and variables → Actions: add `NPM_TOKEN` when you're ready.
- Optional: turn on "Automatically delete head branches", which makes
  `delete-merged-branch.yml` unnecessary.

## 9. Out of scope (for now)

- An MCP server. The CLI plus skill covers Claude Code. If you later want Claude Desktop or
  claude.ai to reach the data without a shell, `offerloop mcp` could expose the same registry
  over stdio. The registry design makes this a small add-on.
- Offline or direct-database mode.
- Multiple accounts per token.
- Webhooks.

## 10. Decisions

Approved on 2026-09-24.

1. **Where the app runs:**
   - Your laptop during development (`http://localhost:3000`), a deployed instance in
     production.
   - The CLI has **profiles** for this: `offerloop login --profile dev` (the default URL is
     localhost) and `offerloop login --profile prod --url https://…`.
   - `--profile` or `OFFERLOOP_PROFILE` picks one per command, and
     `offerloop profile use prod` sets the default.
2. **Tokens:** 90 days, renewed by `login`.
3. **Agent autonomy:** the agent does everything without asking, including updates, deletes
   and imports, and passes `--yes` itself. It asks only when it genuinely can't decide:
   - an ambiguous name
   - missing required information
   - conflicting instructions

   The server still requires `confirm: true` for destructive operations, so nothing is
   deleted by accident, only on purpose.
4. **System design questions:** both.
   - The fixed question bank stays.
   - You can also add your own questions (new `sd_questions` table in both databases, with UI
     in the Question bank tab and CLI `questions add | update | delete`).
   - Practice counts work for both.
   - Custom questions are included in backups.
5. **npm package:** `offerloop`.
6. **Workflows:** all of section 8, including `delete-merged-branch.yml` and
   `docker-image.yml`.
