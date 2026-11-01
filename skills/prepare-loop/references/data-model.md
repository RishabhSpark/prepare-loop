# What things mean in Prepare Loop

Values in `code` are what the CLI accepts and returns.

## DSA

- **Problem**: a question in the user's bank. Difficulty `easy` | `medium` | `hard`. Belongs
  to zero or more **patterns** (e.g. "Two Pointers", "Graphs"), which the user defines.
- **Problem status**:
  - `backlog`: not attempted yet.
  - `in_progress`: attempted, not yet solved clean.
  - `revising`: on the spaced-repetition ladder.
  - `mastered`: left the queue; it comes back for a maintenance check after a while (30 days by default).
- **Attempt result**: `clean` (solved alone), `hints` (needed help), `failed`.
  - **Clean** moves the problem one step up the revision ladder (default 3, 7, 14, 30 days).
  - **Hints** repeats the step in 2 days.
  - **Failed** restarts the ladder tomorrow.
  - Mastered means 2 clean solves in a row, the latest at least 14 days after the one before.
  - Only the first attempt of a day moves a problem up the ladder.
- **Revision queue** (`revision`): problems whose next review date is today or earlier.
- **Pattern study status**: `not_started` | `studying` | `comfortable`.
- **Lists**: named sets of questions.
  - Built-in lists include Blind 75 and NeetCode 150.
  - Users can make their own, `private` or `public`.
  - **Following** a list adds its questions to the backlog and tracks progress on it.

## System design

- **Concept** (e.g. "Consistent hashing"): has a category and a **confidence** from 1 to 5.
  The labels are 1 Shaky, 2 Basic, 3 Okay, 4 Good, 5 Solid. A **review** records that the
  user went over it, optionally with a new confidence.
- **Practice**: one session designing a system. It records the question, a self-rating from 1 to 5
  (1 Struggled … 5 Nailed it), what was missed, and notes.
- **Question bank**: the built-in "Design X" questions plus the user's own (`custom: true`).
  Practice is counted by question name.

## Job search

- **Company**: tier `1` (dream), `2` (good), `3` (backup).
- **Application**: one role at one company.
  - Sources: `referral`, `cold_outreach`, `job_board`, `recruiter_inbound`, `other`.
  - Stages, in order: `wishlist`, `applied`, `recruiter_screen`, `technical_screen`, `onsite` (onsite or final), `offer`. Plus two closed stages: `rejected` and `withdrawn`.
  - Moving to `applied` sets the applied date if it's missing.
  - Every stage change is kept in the history.
  - A **follow-up date** puts a task in the daily plan when it comes due.
- **Contact**: a recruiter, referrer, interviewer or other person, optionally at a company.
  "Last contacted" says when you last spoke.
- **Interview**: a round for an application.
  - Round types: `dsa`, `system_design`, `behavioral`, `practical`, `hiring_manager`, `other`.
  - Outcomes: `pending`, `passed`, `failed`, `unknown`.
  - Each interview has **patterns to revise**, a **prep checklist**, and linked **stories**.
- **Story**: a STAR story (situation, task, action, result) with tags such as
  `leadership` or `conflict`. Stories can be linked to interviews.
- **Mock interview**: a practice interview with a round type and a rating from 1 to 5.
- **Offer**: belongs to one application. It records currency, base, bonus, total equity and
  vesting years, sign-on, deadline and notes.
  - **Annual** = base + bonus + equity per year.
  - **First year** = annual + sign-on.
  - The best offer is marked only when every offer uses the same currency.
- **Email suggestion**: a change proposed from a job email ("add Globex SRE as applied",
  "move Acme to onsite"). Nothing changes until it's approved.

## Planning

- **Today's plan** is built from the user's data and time budget, in this order:
  1. interview prep
  2. due revisions
  3. follow-ups
  4. new problems (with a pattern study task first when the pattern is new)
  5. system design practice and concept reviews
- **Task kinds**: `interview_prep`, `revision`, `follow_up`, `pattern_study`,
  `new_problem`, `sd_practice`, `sd_concept_review`.
- **Task status**: `pending`, `done` or `skipped`. Logging an attempt, a concept review or a
  follow-up for today ticks off the matching task automatically.
- **Streak**: consecutive days with at least one completed plan task.
- **Pace**: whether the backlog can be finished by the target date at the daily goal
  (`clear`, `on_track`, `behind`).
