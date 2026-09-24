# Database Schema (SQLite + Drizzle)

Conventions
- `id TEXT PK` = UUID v4 (makes export/import and multi-user merges safe).
- Every domain table has `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`,
  indexed; every query is scoped by it. (Omitted from the listings below for brevity — marked `[u]`.)
- `created_at`, `updated_at` INTEGER epoch ms on every domain table (omitted below).
- `*_date` = `TEXT 'YYYY-MM-DD'` in the user's time zone; `*_at` = INTEGER epoch ms.
- Enums are TEXT columns typed from TS const arrays and validated with zod before every write.

## Auth (Auth.js Drizzle adapter standard tables)
- **users**: id, name, email, image, email_verified
- **accounts**: user_id, provider, provider_account_id, type, access_token, refresh_token, expires_at, scope, id_token … (PK provider+provider_account_id)
- **sessions**: session_token PK, user_id, expires

## Settings
- **user_settings** (1 row per user, PK user_id)
  - onboarded_at, time_zone (IANA, e.g. from browser at onboarding)
  - target_date (nullable)
  - minutes_by_weekday JSON `[sun,mon,…,sat]` (7 ints)
  - daily_new_problem_goal INT
  - revision_ladder JSON int[] (default `[3,7,14,30]`)
  - hints_interval_days INT (default 2), failed_interval_days INT (default 1)
  - mastery_clean_streak INT (default 2), mastery_min_interval_days INT (default 14)
  - mastered_maintenance_days INT nullable (default 30; null = never resurface)
  - task_durations JSON `{revision:15,newEasy:20,newMedium:35,newHard:45,patternStudy:60,sdPractice:45,sdConceptReview:20,followUp:5,interviewPrep:30}`
  - interview_prep_window_days INT (3), sd_gap_days INT (3)
  - gmail_lookback_days INT (30)

## DSA
- **patterns** [u]: id, name, sort_order INT, study_status (`not_started|studying|comfortable`), notes · unique(user_id, name)
- **problems** [u]: id, title, url, difficulty (`easy|medium|hard`),
  status (`backlog|in_progress|revising|mastered`), key_idea_notes,
  -- schedule --
  next_review_date, interval_step INT (index into ladder, -1 = none yet), consecutive_clean INT,
  last_interval_days INT, mastered_at, backlog_priority INT (manual ordering within backlog)
  · index(user_id, status, next_review_date)
- **problem_patterns**: problem_id, pattern_id (PK both; cascade)
- **attempts** [u]: id, problem_id, date, result (`failed|hints|clean`), minutes INT nullable, notes, sequence INT (ordering within same date)

## System design
- **sd_concepts** [u]: id, name, category (free text, user-defined), confidence 1–5, notes, resource_links JSON string[], last_reviewed_date
- **sd_concept_reviews** [u]: id, concept_id, date, confidence_after — (history → streak/dashboard/planner "last SD activity")
- **sd_practices** [u]: id, problem_name, date, self_rating 1–5, missed, notes

## Job search
- **companies** [u]: id, name, tier (1|2|3), website, notes · unique(user_id, lower(name))
- **applications** [u]: id, company_id, role, source (`referral|cold_outreach|job_board|recruiter_inbound|other`),
  stage (`wishlist|applied|recruiter_screen|technical_screen|onsite|offer|rejected|withdrawn`),
  applied_date, next_follow_up_date, job_url, notes, board_position INT
- **application_stage_events** [u]: id, application_id, from_stage (nullable), to_stage, at, source (`manual|email_suggestion|import`)
- **contacts** [u]: id, company_id (nullable), name, role, relationship, email, linkedin_url, last_contacted_date, notes
- Contacts link to a company; an application shows the contacts at its company.
- **interviews** [u]: id, application_id, round_type (`dsa|system_design|behavioral|practical|hiring_manager|other`),
  scheduled_date + scheduled_time (in the user's time zone), duration_minutes, outcome (`pending|passed|failed|unknown`), feedback_notes
- **interview_checklist_items** [u]: id, interview_id, text, done BOOL, sort_order
- **interview_patterns**: interview_id, pattern_id — optional "focus patterns" for prep
- **interview_stories**: interview_id, story_id — stories to review for this round

## Behavioral, mocks, offers
- **stories** [u]: id, title, situation, task, action, result
- **tags** [u]: id, name · unique(user_id, name)   · **story_tags**: story_id, tag_id
- **mock_interviews** [u]: id, date, type (same enum as round_type), partner_or_platform, rating 1–5, feedback
- **offers** [u]: id, application_id, currency, base INT, bonus INT, equity_total INT, equity_vesting_years INT, sign_on INT, other_notes, deadline_date

## Planner
- **daily_plans** [u]: id, date, budget_minutes INT (after override), generated_at · unique(user_id, date)
- **daily_plan_items** [u]: id, plan_id, kind (`interview_prep|revision|follow_up|pattern_study|new_problem|sd_practice|sd_concept_review`),
  ref_id (problem/application/interview/concept/pattern id), title, est_minutes, priority INT (1–5),
  sort_order, is_overflow BOOL, status (`pending|done|skipped`), completed_at, actual_minutes INT nullable, carried_over BOOL

- **weekly_reviews** [u]: id, week_start_date · unique(user_id, week_start_date), went_well, to_improve, next_week_focus

## Gmail (Phase 7)
- **gmail_connections** (PK user_id): google_email, access_token_enc, refresh_token_enc, expires_at, scope, last_synced_at
- **email_messages** [u]: id, gmail_message_id · unique(user_id, gmail_message_id), received_at, sender, subject, snippet (≤ 500 chars),
  parse_status (`parsed|not_job_related|failed`), parse_error, extracted JSON {company, role, eventType, date, confidence}
- **email_suggestions** [u]: id, email_message_id, kind (`create_application|update_stage|create_company|add_contact`),
  matched_company_id, matched_application_id, proposed JSON, status (`pending|approved|rejected`), decided_at

## Derived (not stored)
Streak (days with ≥ 1 completed plan task), planned vs actual minutes, clean-solve rate per pattern, weakest pattern, due queue, pace/required rate,
funnel, problems per week — all computed by pure functions in `src/core`.

## Relationships at a glance
user 1─* patterns *─* problems 1─* attempts
user 1─* companies 1─* applications 1─* {stage_events, interviews, offers}
interviews *─* stories, *─* patterns; stories *─* tags
daily_plans 1─* daily_plan_items ─(ref_id)→ problem | application | interview | concept | pattern
