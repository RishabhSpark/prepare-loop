# Offer Loop CLI and agent skill: design and plan

Status: **draft for approval**. Nothing here is built yet.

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
| Skill           | `skills/offer-loop/reference.md`, generated (commands, flags, examples)          |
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
| `applications add <company> <role> [--source --applied --url --notes]` | Add an application; creates the company if it's new (asks first) |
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
| `backup import <file> --replace-all` | Destructive: always confirms |
| `skill install [--project]` | Install the skill (section 5) |
| `completion bash\|zsh\|fish` | Shell completion |

### 4.3 Packaging and install

- **Where it lives:** `cli/` in this repo, a separate package (`offer-loop-cli`, binary
  `offerloop`), written in TypeScript.
- **Build:** tsup bundles it into a single file, including the shared contract.
- **Libraries:** commander (parsing) and zod (validation, shared with the app).
- **Requires:** Node 22.
- **Install:** `npm run cli:install` builds it and runs `npm install -g ./cli`. Afterwards
  `offerloop` is on your PATH.
- **Updating:** `git pull && npm run cli:install`. The version check (4.1) tells you when to.
- **Distribution:** publishing to npm is possible later, but not planned.

## 5. The skill

- **What:** `skills/offer-loop/` in the repo:
  - `SKILL.md`: when to use it, rules, core workflows.
  - `reference.md`: generated command reference.
  - `workflows.md`: longer recipes.
- **Installing:** `offerloop skill install` copies it to `~/.claude/skills/offer-loop`, so it
  works from any directory. `--project` installs into the current project's
  `.claude/skills` instead.
- **Staying current:** the CLI reinstalls the skill when its version changes, so the two
  never drift apart.

**Triggers** (`description` in the frontmatter): interview prep, DSA practice, revision,
system design, job applications, recruiters, interviews, STAR stories, offers, "what should I
do today", pace, streak.

**Rules the skill teaches:**

- **Output and orientation:** always pass `--json`. Start with `offerloop today --json` to
  learn the date, time zone and state.
- **Resolve before writing:** look names up first (`search`, `list --json`), and ask the user
  to disambiguate instead of guessing.
- **Act on clear requests:** add, log, update and move directly when the request is clear,
  then report exactly what changed (ids, new stage, next review date).
- **Always confirm first** for deletes, `backup import`, bulk imports and anything that
  touches more than 3 records. Show what will happen, then pass `--yes`.
- **Never** print or ask for tokens, edit `~/.config/offer-loop`, or hit the API with curl.
  Only the CLI.
- **Auth errors (exit 4):** run `offerloop login`, show the user the URL and code, and wait.
- **Unreachable app (exit 5):** tell the user to start the app (`npm run dev` or
  `docker compose up`). Don't retry in a loop.
- **Missing features:** if the CLI can't do something, say so. Don't work around it by editing
  files or the database.

**Workflows it documents** (examples of what it can answer):

| You say | The agent does |
| --- | --- |
| "What should I do today?" | `today` → summarises the plan, due revisions, follow-ups and interviews; flags the pace warning |
| "Log two sum, solved it clean in 25" | `search` → `attempt <id> clean --minutes 25` → reports the next review date and whether the plan task was ticked |
| "Add Stripe backend role, referral from Priya, applied today" | `companies list`/`search` (creates Stripe after asking if new) → `applications add` → offers to add Priya as a contact |
| "Stripe onsite Friday, prep me" | `interviews add` (if missing) → `interviews show` → patterns to revise, due problems in those patterns, stories linked or suggested by tag, checklist items |
| "Turn this into a STAR story: …" | Drafts the four fields, shows them, then `stories add` with tags |
| "Which companies went quiet?" | `applications list --json` → stale applications and due follow-ups |
| "How am I doing?" | `stats` + `weekly` → pace vs target date, streak, weakest patterns, funnel |
| "Any new job emails?" | `inbox sync` → `inbox list` → walks through suggestions and approves or rejects one by one |

## 6. Keeping the CLI current (enforced)

"Constantly maintained as each thing is built" becomes CI failures, not a convention:

1. **Parity test:**
   - A test lists every exported server action (`src/app/**/*actions.ts`) and every API
     route.
   - Each must map to an operation or sit on a short, reasoned allowlist (e.g. the Gmail
     OAuth callback, `saveSettingsAction` if it's split).
   - A new UI mutation without an operation fails CI.
2. **Handler coverage:** every contract has a handler, enforced at compile time
   (`satisfies HandlerMap`). Every operation has at least one CLI command, enforced by a test.
3. **Generated docs drift check:**
   - `npm run cli:docs` regenerates `skills/offer-loop/reference.md` and
     `docs/cli-reference.md`.
   - CI fails if they're out of date, the same way as the migration drift check.
4. **CLI end-to-end in CI:**
   - Runs on both databases, in the existing e2e job.
   - Starts the built app, seeds a user and token, then drives the real `offerloop` binary:
     add → list → move → attempt → delete, `--json` shape, exit codes, the auth failure.
5. **Contract version:**
   - A hash of the registry is part of the manifest.
   - Changing an operation's input or output without bumping the contract version fails a
     test.
   - The CLI uses that version for the compatibility check.
6. **Repo rules:**
   - An `AGENTS.md` section: "Adding a feature? Add or extend an operation, a CLI command
     and a skill workflow if it's chat-worthy."
   - A PR template checkbox for the same.

## 7. Phases

Each phase gets its own issue, branch and PR, and is merged when CI is green, back to back,
without stopping once you approve this plan.

| # | Phase | What ships | Done when |
| --- | --- | --- | --- |
| 1 | **API foundation and tokens** | `api_tokens` and `device_codes` (both databases, migrations), token hashing and checks, `/api/v1` dispatcher, error model, rate limit, manifest, Settings → CLI access (create, list, revoke), first operations `me` and `today` | Tests: token lifecycle, scopes, expiry, revocation, rate limit, cross-user isolation |
| 2 | **CLI core** | `cli/` package, generated command tree, config and profiles, device login, `whoami`, `status`, `doctor`, `today`, output and exit-code conventions, `--json`, `cli:install`, CLI e2e job in CI | `offerloop login && offerloop today` works against a real app on SQLite and Postgres |
| 3 | **Read operations** | Every list and show above, `revision`, `stats`, `weekly`, `questions`, `search`, name resolution | Unit tests per operation, e2e sample |
| 4 | **Write operations and one code path** | Every add, update, move, log and delete, `inbox`, `backup`, `settings set`; server actions refactored to call the same handlers; destructive confirmation | Existing UI tests unchanged and green; parity test passes with an empty allowlist apart from browser-only items |
| 5 | **Skill** | `skills/offer-loop` (SKILL.md, workflows, generated reference), `offerloop skill install`, README "Chat with your data" section | Scripted walkthrough of the workflow table against a seeded app |
| 6 | **Guardrails** | Parity test, docs drift check, contract-version test, AGENTS.md rule, PR template | Deliberately adding an unmapped server action fails CI |

## 8. Out of scope (for now)

- An MCP server. The CLI plus skill covers Claude Code. If you later want Claude Desktop or
  claude.ai to reach the data without a shell, `offerloop mcp` could expose the same registry
  over stdio. The registry design makes this a small add-on.
- Offline or direct-database mode.
- Publishing to npm.
- Multiple accounts per token.
- Webhooks.

## 9. Open decisions

1. **Where does the app run while you chat?**
   - If only on your laptop, the default URL is `http://localhost:3000` and everything above
     works with Claude Code on the same machine.
   - A cloud Claude Code session (like this one) can't reach your laptop's localhost. That
     needs a deployed instance or a tunnel.
2. **Token lifetime:** 90 days, renewed by `login` (recommended), or no expiry.
3. **How much the agent does without asking:** the recommendation is in section 5 (just do
   single creates, logs and moves; always confirm deletes, imports and restores).
   Alternatively: confirm every write.
4. **Question bank:** it's a fixed preset list today, so "add questions" from chat would log
   *practice* against a question, or add DSA problems. Do you also want **your own system
   design questions** (a small table plus UI plus CLI)? If yes, it slots into phase 4.
