# Prepare Loop — Vision

## One-liner
A personal command center for the interview season: it turns *your own* list of problems,
concepts, companies and deadlines into a realistic daily plan, schedules revisions so you
don't forget what you've solved, and keeps your job search pipeline honest.

## Who it's for
Any software engineer preparing for DSA + system design interviews while actively applying.
Multi-user from day one: each person signs in with Google or GitHub OAuth, and every row in the
database belongs to exactly one user. The app makes **no assumptions** about the user —
no preloaded problems, patterns, companies, hours, or target dates. Everything is entered by
the user; the app supplies structure and logic.

## Principles
1. **User supplies the content, the app supplies the logic.** No seeded data. Defaults exist
   only for *tunable numbers* (ladder, task durations), and all of them are editable.
2. **Ask, then plan.** A first-run onboarding asks: target date, time zone, minutes available
   per day of week, daily new-problem goal. The planner only works from these answers.
3. **Honest about pace.** The app tracks whether the backlog is realistically finishable by
   the target date, carries over unfinished/skipped work, and re-prioritises instead of
   silently piling up.
4. **Pure core, thin shell.** Scheduling, planning, stats and pace are pure TypeScript
   functions that take `today` (and all data) as arguments. UI and DB call into them.
   These are the most heavily tested parts of the codebase.
5. **Suggest, never act, on external data.** Nothing the app learns from outside changes
   your records without you approving it.
6. **Boring tech.** Next.js App Router, SQLite + Drizzle, server actions, shadcn/ui.
   No extra services unless a feature needs them.
7. **Keyboard-first, fast, dark-mode.** Command palette, shortcuts for common actions.

## What success looks like
- Opening the app each morning answers "what should I do today?" in one screen.
- No solved problem is forgotten; weak patterns are visible and get more attention.
- Every application has a next action and date; nothing falls through the cracks.
- A full JSON export exists so the user always owns their data.

## Non-goals (for now)
- Company-specific problem lists (built-in lists and user-published lists exist; see `docs/lists.md`).
- Code execution / an in-app judge.
- Sending, labelling or modifying emails. Ever.
- Social features beyond publishing and following problem lists; teams.
