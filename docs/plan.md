# Implementation Plan

Workflow per phase: one GitHub issue per task (plus a parent "Phase N" issue with a
checklist), one branch per phase (`phase-N-<slug>`), one commit per completed task
(message references the issue, e.g. `feat(dsa): problem quick-add form (#12)`), and at
phase end: `npm run lint && npm run typecheck && npm test` green → PR into `main` →
summary to you → stop for review.

Conventions used throughout
- `src/core/**` — pure logic (no DB, no React, no `Date.now()`); `today` is always a
  `YYYY-MM-DD` string passed in. Vitest unit tests next to it.
- `src/db/**` — Drizzle schema, migrations, query/repository functions (always scoped by `userId`).
- `src/app/**` — routes, server actions (thin: auth → validate with zod → repo → core).
- `src/lib/auth.ts` — `requireUserId()` is the **only** way server code learns who the user is.
- Dates-only fields stored as `TEXT 'YYYY-MM-DD'` in the user's time zone; instants as integer epoch ms.

---

## Phase 1 — Foundation, settings, patterns, DSA problems
Tasks
1. Scaffold Next.js (App Router, TS strict), Tailwind, shadcn/ui, ESLint, Prettier, Vitest; `npm run lint|typecheck|test|db:*` scripts.
2. SQLite + Drizzle setup, migration tooling, `DATABASE_URL` in `.env.example`.
3. Auth: Auth.js with Google + GitHub OAuth providers, Drizzle adapter, database sessions, `requireUserId()`; every page except sign-in requires login.
4. App shell: sidebar nav, dark mode toggle, command palette (⌘K) skeleton, placeholder pages.
5. Onboarding wizard (first login): time zone, target date, minutes per day of week, daily new-problem goal. Settings page to edit the same + revision ladder + task-duration estimates.
6. Pattern management: create/rename/delete/reorder (drag + keyboard), study status per pattern.
7. Problem CRUD: quick-add form (title, URL, patterns, difficulty), table with filters (pattern, difficulty, status), detail/edit page, key-idea notes. New problems start in `backlog`.
8. Core: `validateLadder`, settings defaults, `todayFor(timeZone, now)` helper (tested).
9. README: setup, env vars, scripts, how to run tests.

Exit criteria
- Fresh clone → `npm i && npm run db:migrate && npm run dev` works; sign-in with Google or GitHub works once credentials are in `.env.local`.
- Two different users see only their own data (integration test on repo layer).
- Can onboard, manage patterns, add/edit/filter/delete problems. Lint, typecheck, tests green.

## Phase 2 — Attempts, timer, spaced repetition, revision queue
Tasks
1. Core `scheduleAfterAttempt(state, attempt, ladder, today)` + `recomputeSchedule(attempts, ladder)` + `isDue`, `sortDueQueue` — exhaustive tests (fail/hints/clean, ladder end, same-day attempts, un-master, ladder changed, mastered maintenance).
   Agreed rules:
   - Mastered = N consecutive clean solves (default 2) where the gap tested by the latest attempt (days since the previous attempt) ≥ min interval (default 14).
   - Mastered problems resurface for a maintenance review after `mastered_maintenance_days` (user setting, default 30). Clean → stays mastered, next check in another N days; hints/failed → un-mastered and scheduled per normal rules.
   - Same day: only the first attempt of a day can advance the ladder. A later fail that day still resets; a later clean solve that day is logged but not counted as spaced practice.
   - Revision queue order: regular reviews first, then maintenance checks of mastered problems; each group oldest review date first.
   - Editing, deleting or back-dating an attempt replays that problem's history with the current settings.
   - Ladder changed in settings: the current step is capped to the new ladder's last index; existing next-review dates are left untouched and the new ladder applies from the next attempt (no mass reshuffle of the queue).
2. Attempt logging form (result, minutes, notes) on problem detail; attempt history list; editing/deleting an attempt recomputes the schedule.
3. Attempt timer: start/pause/stop, survives page refresh (localStorage), pre-fills minutes.
4. Status transitions (backlog → in progress → revising → mastered) driven by core logic; manual un-master.
5. Revision queue page: due/overdue, oldest first, one-click log result (with optional minutes); "due" filter on DSA table.

Exit criteria: all scheduling rules in the spec covered by tests; logging an attempt updates next review date and status visibly; queue shows correct items for "today" in the user's time zone.

## Phase 3 — System design
Tasks
1. SD concepts CRUD (name, user-defined category, confidence 1–5, notes, resource links); "mark reviewed" logs a review and updates last-reviewed.
2. SD practice log CRUD (problem name, date, self-rating, what I missed, notes).
3. Core `sdStats` (last activity date, low-confidence concepts, stale concepts) + tests.

Exit criteria: can manage concepts/practice; sorting by confidence/staleness works; tests green.

## Phase 4 — Job search pipeline
Tasks
1. Companies CRUD (tier 1/2/3, website, notes).
2. Applications CRUD + stage history (every stage change writes an event with timestamp).
3. Kanban board by stage (dnd-kit, keyboard-accessible moves) + table view.
4. Contacts CRUD (linked to company), last-contacted.
5. Follow-ups: next follow-up date on application; core `dueFollowUps(today)`; reminders list.
6. Interviews: CRUD linked to application, round type, datetime, prep checklist, outcome, feedback; upcoming list + month calendar.

Exit criteria: drag moves record history; follow-ups due today/overdue listed; interviews visible in list + calendar; tests for stage-history and follow-up logic.

## Phase 5 — Daily planner, Today page, dashboard
Tasks
1. Core `generatePlan(input, today)` implementing the priority rules, budget, overflow flags, weakest-pattern selection, pattern-study tasks (default 60 min, before the first new problem of an unstudied pattern), carry-over of skipped/unfinished tasks with a priority boost — exhaustive tests.
   Interview prep: focus patterns + stories linked to the interview, falling back to weakest pattern / stories whose tags match the round type; the user can edit the prep list.
2. Core `pace(backlog, settings, today)` — required new problems/day to finish backlog by target date, ahead/behind indicator (warns only; never changes the user's goal) — tests.
3. Plan persistence (one plan per user per date), mark done/skip, record actual minutes spent on done tasks, "Regenerate" (keeps done/skipped items), budget override on page.
4. Today page: plan, due-revision count, streak, countdown, pace banner; task links to actions (log attempt, open application, etc.).
5. Core `stats` (problems/week vs goal, clean-rate per pattern, SD practice count, funnel, streak, planned vs actual minutes) + tests. Streak = consecutive days with ≥ 1 completed plan task.
6. Dashboard with charts, including planned vs actual time.
7. Weekly review page: the week's numbers (tasks done/skipped, planned vs actual minutes, problems solved, clean rate by pattern, SD work, pipeline movement) plus reflection notes (went well / to improve / next week's focus).

Exit criteria: plan stable across refreshes, correct per spec on tested fixtures; dashboard renders from real data.

## Phase 6 — Stories, mocks, offers, backup
Tasks
1. Story bank (STAR + user-defined tags) with tag filter; link stories to interviews for prep.
2. Mock interviews log.
3. Offers CRUD + side-by-side comparison (computed first-year / annualised total).
4. JSON export of all of a user's data; import with validation (zod), version field, ID remapping, "replace" vs "merge" mode; round-trip test.

Exit criteria: export → wipe → import reproduces identical data (test).

## Phase 7 — Gmail sync (read-only)
Tasks
1. Separate "Connect Gmail" OAuth flow requesting only `gmail.readonly` (incremental consent); tokens encrypted at rest with `ENCRYPTION_KEY`; refresh handling; disconnect.
2. Fetcher: search query for job-related mail in last N days (setting), paginate, skip processed message IDs, backoff on 429/5xx.
3. Extractor: send sender/subject/date/snippet only to the configured LLM (OpenAI-compatible chat-completions endpoint: `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`); JSON output validated by zod; failures recorded, not fatal.
4. Core `fuzzyMatchCompany` + `suggestionFromExtraction` (create application / move stage / add contact / ignore) — tests.
5. Review inbox: approve / edit-then-approve / reject; approval applies via the same server actions as manual edits.
6. README: Google Cloud project, consent screen, credentials, scopes, privacy notes.

Exit criteria: nothing changes without approval (test); no full bodies stored; parsing/rate-limit/expiry paths tested with mocks.

## Phase 8 — Polish
Tasks: empty states with clear next action, loading skeletons, error boundaries, responsive layout (mobile nav), keyboard shortcut help sheet, accessibility pass, README final pass.

Exit criteria: every page usable at 375px width; no page crashes on empty data; README walk-through verified from a fresh clone.

## Phase 9 — Lists foundation
See `docs/lists.md`. Tasks: lists schema (lists, items, follows); core question matching and
list progress; repo for built-in lists, visibility, follow/unfollow, add a single question,
progress; `/lists` and `/lists/[id]` pages; the DSA import card is replaced by followed-list progress.

Exit criteria: following Blind 75 then NeetCode 150 shows separate progress over one bank;
unfollowing keeps problems; private lists are invisible to others (tests on both dialects).

## Phase 10 — Create and publish lists
Tasks: create/rename/delete my lists; add questions from my bank or new; reorder/remove
items; publish/unpublish with author, followers and search in Browse; copy any visible list.
My own lists are included in backups.

Exit criteria: user A publishes, user B follows and tracks it; A unpublishes and it disappears
for B while B's problems stay; only owners can edit (repo tests).

## Phase 11 — Progress everywhere
Tasks: `/dsa` list filter over real lists; followed-list progress on Today and Dashboard;
planner picks new problems from followed lists in order; topic progress on DSA topic chips.
