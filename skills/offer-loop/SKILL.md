---
name: offer-loop
description: Read and update the user's Offer Loop data (interview prep and job search) with the `offerloop` CLI. Use when the user asks what to do today, wants to log a DSA problem or attempt, check revision or pace, work on system design concepts or practice, add or move job applications, track companies, contacts, recruiters or follow-ups, schedule or prepare for interviews, write or pick STAR stories, log mock interviews, compare offers, review job emails, or look at their streak, stats or weekly review.
compatibility: Requires the offerloop CLI (npm install -g offerloop, Node.js 22+) and a running Offer Loop app the user has signed in to with `offerloop login`.
metadata:
  author: offer-loop
  version: "1"
  cli-version-min: "0.1.0"
allowed-tools: Bash(offerloop:*)
---

# Offer Loop

Offer Loop tracks the user's interview prep (DSA problems on a spaced-repetition schedule,
system design concepts and practice, STAR stories, mocks) and job search (companies,
applications, contacts, interviews, offers), and plans each day from it. You work with it
only through the `offerloop` CLI. Everything is scoped to the signed-in user.

## Before anything else

Run `offerloop today --json`. It tells you the user's date and time zone (use them; never
the machine's clock) and gives the day's plan, due revisions, follow-ups and upcoming
interviews — usually enough to answer "what should I do today?" on its own.

If it fails:

| Exit code | Meaning | What to do |
| --- | --- | --- |
| 4 | Not signed in, token expired or read-only, or onboarding unfinished | Run `offerloop login`, show the user the link and code it prints, and wait until it returns. If it says onboarding, ask the user to finish it in the browser. |
| 5 | App unreachable | Tell the user to start the app (`npm run dev` or `docker compose up`), or check `offerloop status`. Don't retry in a loop. |
| other | See [troubleshooting](references/troubleshooting.md) | |

## Rules

1. **Always pass `--json`** and read `data` (success) or `error.code` / `error.message`.
2. **Act without asking.** When the request is clear, add, log, update, move, delete or
   import straight away (pass `--yes` to destructive commands), then tell the user exactly
   what changed, using the command's `message` and the key facts (next review date, new
   stage, follow-up date).
3. **Ask only when you can't decide:** an `ambiguous` error (show the candidates and ask
   which), missing required information (e.g. a difficulty or rating the user never gave),
   or instructions that contradict each other. Don't guess between records.
4. **Refer to things by name** (`problems show "two sum"`, `applications move stripe onsite`);
   use ids from earlier output when a name was ambiguous. Use `offerloop search <text>`
   when you don't know what kind of record something is.
5. **Dates:** pass what the user said: `today`, `tomorrow`, `fri`, `+3d`, `-1w` or
   `YYYY-MM-DD`. The app resolves them in the user's time zone.
6. **Long text** (story fields, notes, feedback): pass it inline, or write it to a temp
   file and pass `@path`.
7. **Only the CLI.** Never call the API with curl, read or edit `~/.config/offer-loop`,
   print or ask for tokens, or touch the database. If the CLI can't do something, say so.

## Common tasks

| The user says | Run |
| --- | --- |
| "What should I do today?" | `today` |
| "Log two sum, solved clean in 25 min" | `attempt "two sum" clean --minutes 25` |
| "What's due for revision?" | `revision` |
| "Add Stripe backend role, referral, applied today" | `applications add Stripe "Backend Engineer" --source referral` |
| "Move Stripe to onsite" | `applications move stripe onsite` |
| "I have a Stripe system design round Friday 2pm" | `interviews add stripe --round system_design --date fri --time 14:00` |
| "Prep me for Stripe" | `interviews show stripe`, then see [workflows](references/workflows.md#interview-prep) |
| "How am I doing?" | `stats` and `weekly` |

Longer recipes (daily briefing, interview prep, turning notes into a STAR story, inbox
triage, weekly review) are in [references/workflows.md](references/workflows.md). What the
fields and states mean (problem status, stages, rounds, confidence) is in
[references/data-model.md](references/data-model.md).

## Command reference

Open only the file for the area you need:

- [Account and setup](references/commands-account.md): login, status, doctor, profiles, tokens, skill, upgrade
- [Today, plan and insight](references/commands-today.md): today, plan, weekly, stats, search
- [DSA](references/commands-dsa.md): problems, attempts, revision, patterns, lists
- [System design](references/commands-system-design.md): concepts, practice, question bank
- [Job search](references/commands-job-search.md): applications, companies, contacts, interviews, stories, mocks, offers, inbox
- [Settings and backup](references/commands-settings.md)

`offerloop <command> --help` shows the same information for one command.
