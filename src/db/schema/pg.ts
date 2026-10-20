/**
 * Postgres schema. Keep in step with ./sqlite.ts — same tables, columns and JS value types
 * (a test checks). Migrations: drizzle/pg (`npm run db:generate`).
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";
import {
  APPLICATION_SOURCES,
  APPLICATION_STAGES,
  ATTEMPT_RESULTS,
  DIFFICULTIES,
  INTERVIEW_OUTCOMES,
  LIST_VISIBILITIES,
  PATTERN_STUDY_STATUSES,
  PROBLEM_STATUSES,
  ROUND_TYPES,
} from "@/core/domain";
import type { CompanyTier } from "@/core/domain";
import type { Extraction, ProposedChange } from "@/core/email";
import { PLAN_TASK_KINDS, type Suggestion } from "@/core/planner";
import type { TaskDurations } from "@/core/settings";

import {
  API_TOKEN_ACCESS,
  DEVICE_CODE_STATUSES,
  EMAIL_PARSE_STATUSES,
  PLAN_ITEM_STATUSES,
  STAGE_EVENT_SOURCES,
  SUGGESTION_STATUSES,
  monotonicNow,
} from "./shared";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const timestamps = {
  createdAt: timestamp("created_at", { mode: "date", withTimezone: true })
    .notNull()
    .$defaultFn(monotonicNow),
  updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true })
    .notNull()
    .$defaultFn(monotonicNow)
    .$onUpdateFn(() => new Date()),
};

// ---------------------------------------------------------------------------
// Auth (shape required by @auth/drizzle-adapter)
// ---------------------------------------------------------------------------

export const users = pgTable("users", {
  id: id(),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("email_verified", { mode: "date", withTimezone: true }),
  image: text("image"),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

const userId = () =>
  text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export const userSettings = pgTable("user_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  timeZone: text("time_zone").notNull(),
  targetDate: text("target_date"),
  minutesByWeekday: jsonb("minutes_by_weekday").$type<number[]>().notNull(),
  dailyNewProblemGoal: integer("daily_new_problem_goal").notNull(),
  revisionLadder: jsonb("revision_ladder").$type<number[]>().notNull(),
  hintsIntervalDays: integer("hints_interval_days").notNull(),
  failedIntervalDays: integer("failed_interval_days").notNull(),
  masteryCleanStreak: integer("mastery_clean_streak").notNull(),
  masteryMinIntervalDays: integer("mastery_min_interval_days").notNull(),
  masteredMaintenanceDays: integer("mastered_maintenance_days"),
  taskDurations: jsonb("task_durations").$type<TaskDurations>().notNull(),
  interviewPrepWindowDays: integer("interview_prep_window_days").notNull(),
  sdGapDays: integer("sd_gap_days").notNull(),
  gmailLookbackDays: integer("gmail_lookback_days").notNull(),
  ...timestamps,
});

// ---------------------------------------------------------------------------
// DSA
// ---------------------------------------------------------------------------

export const patterns = pgTable(
  "patterns",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull(),
    studyStatus: text("study_status", { enum: PATTERN_STUDY_STATUSES })
      .notNull()
      .default("not_started"),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("patterns_user_name_uq").on(t.userId, sql`lower(${t.name})`),
    index("patterns_user_order_idx").on(t.userId, t.sortOrder),
  ],
);

export const problems = pgTable(
  "problems",
  {
    id: id(),
    userId: userId(),
    title: text("title").notNull(),
    url: text("url"),
    difficulty: text("difficulty", { enum: DIFFICULTIES }).notNull(),
    status: text("status", { enum: PROBLEM_STATUSES }).notNull().default("backlog"),
    keyIdeaNotes: text("key_idea_notes").notNull().default(""),
    // Revision schedule (maintained by src/core scheduling logic from Phase 2).
    nextReviewDate: text("next_review_date"),
    intervalStep: integer("interval_step").notNull().default(-1),
    consecutiveClean: integer("consecutive_clean").notNull().default(0),
    lastIntervalDays: integer("last_interval_days"),
    masteredAt: text("mastered_at"),
    // Latest manual un-master, kept so history replays reproduce it.
    unmasteredOn: text("unmastered_on"),
    unmasteredAt: timestamp("unmastered_at", { mode: "date", withTimezone: true }),
    backlogPriority: integer("backlog_priority").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index("problems_user_status_review_idx").on(t.userId, t.status, t.nextReviewDate),
    index("problems_user_created_idx").on(t.userId, t.createdAt),
  ],
);

export const problemPatterns = pgTable(
  "problem_patterns",
  {
    problemId: text("problem_id")
      .notNull()
      .references(() => problems.id, { onDelete: "cascade" }),
    patternId: text("pattern_id")
      .notNull()
      .references(() => patterns.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.problemId, t.patternId] }),
    index("problem_patterns_pattern_idx").on(t.patternId),
  ],
);

export const attempts = pgTable(
  "attempts",
  {
    id: id(),
    userId: userId(),
    problemId: text("problem_id")
      .notNull()
      .references(() => problems.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    result: text("result", { enum: ATTEMPT_RESULTS }).notNull(),
    minutes: integer("minutes"),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [
    index("attempts_problem_date_idx").on(t.problemId, t.date),
    index("attempts_user_date_idx").on(t.userId, t.date),
  ],
);

// ---------------------------------------------------------------------------
// Problem lists (shared between users: built-in, private or published)
// ---------------------------------------------------------------------------

export const problemLists = pgTable(
  "problem_lists",
  {
    id: id(),
    // The owner; null for built-in lists.
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    // Stable key of a built-in list (e.g. "blind75"); null for user lists.
    systemKey: text("system_key"),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    visibility: text("visibility", { enum: LIST_VISIBILITIES }).notNull().default("private"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("problem_lists_system_key_uq").on(t.systemKey),
    index("problem_lists_user_idx").on(t.userId),
    index("problem_lists_visibility_idx").on(t.visibility),
  ],
);

export const problemListItems = pgTable(
  "problem_list_items",
  {
    id: id(),
    listId: text("list_id")
      .notNull()
      .references(() => problemLists.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    url: text("url"),
    difficulty: text("difficulty", { enum: DIFFICULTIES }).notNull(),
    // Free-text topic; matched to the follower's patterns by name.
    topic: text("topic").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("problem_list_items_list_position_idx").on(t.listId, t.position)],
);

export const listFollows = pgTable(
  "list_follows",
  {
    userId: userId(),
    listId: text("list_id")
      .notNull()
      .references(() => problemLists.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true })
      .notNull()
      .$defaultFn(monotonicNow),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.listId] }),
    index("list_follows_list_idx").on(t.listId),
  ],
);

// Which list's follow put a problem in the bank. Kept after unfollowing, so the problem
// (and its progress) stays but it stops being offered as new work.
export const problemListOrigins = pgTable(
  "problem_list_origins",
  {
    problemId: text("problem_id")
      .notNull()
      .references(() => problems.id, { onDelete: "cascade" }),
    listId: text("list_id")
      .notNull()
      .references(() => problemLists.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.problemId, t.listId] }),
    index("problem_list_origins_list_idx").on(t.listId),
  ],
);

// ---------------------------------------------------------------------------
// System design
// ---------------------------------------------------------------------------

export const sdConcepts = pgTable(
  "sd_concepts",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    category: text("category").notNull().default(""),
    confidence: integer("confidence").notNull(),
    notes: text("notes").notNull().default(""),
    resourceLinks: jsonb("resource_links").$type<string[]>().notNull(),
    lastReviewedDate: text("last_reviewed_date"),
    ...timestamps,
  },
  (t) => [uniqueIndex("sd_concepts_user_name_uq").on(t.userId, sql`lower(${t.name})`)],
);

export const sdConceptReviews = pgTable(
  "sd_concept_reviews",
  {
    id: id(),
    userId: userId(),
    conceptId: text("concept_id")
      .notNull()
      .references(() => sdConcepts.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    confidenceAfter: integer("confidence_after").notNull(),
    ...timestamps,
  },
  (t) => [index("sd_concept_reviews_user_date_idx").on(t.userId, t.date)],
);

/** System design questions the user added to the bank themselves (the built-in bank is in code). */
export const sdQuestions = pgTable(
  "sd_questions",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    category: text("category").notNull().default(""),
    difficulty: text("difficulty", { enum: DIFFICULTIES }).notNull(),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [uniqueIndex("sd_questions_user_name_uq").on(t.userId, sql`lower(${t.name})`)],
);

export const sdPractices = pgTable(
  "sd_practices",
  {
    id: id(),
    userId: userId(),
    problemName: text("problem_name").notNull(),
    date: text("date").notNull(),
    selfRating: integer("self_rating").notNull(),
    missed: text("missed").notNull().default(""),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("sd_practices_user_date_idx").on(t.userId, t.date)],
);

// ---------------------------------------------------------------------------
// Job search
// ---------------------------------------------------------------------------

export const companies = pgTable(
  "companies",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    tier: integer("tier").$type<CompanyTier>().notNull(),
    website: text("website"),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [uniqueIndex("companies_user_name_uq").on(t.userId, sql`lower(${t.name})`)],
);

export const applications = pgTable(
  "applications",
  {
    id: id(),
    userId: userId(),
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "restrict" }),
    role: text("role").notNull(),
    source: text("source", { enum: APPLICATION_SOURCES }).notNull(),
    stage: text("stage", { enum: APPLICATION_STAGES }).notNull(),
    appliedDate: text("applied_date"),
    nextFollowUpDate: text("next_follow_up_date"),
    jobUrl: text("job_url"),
    notes: text("notes").notNull().default(""),
    boardPosition: integer("board_position").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index("applications_user_stage_idx").on(t.userId, t.stage, t.boardPosition),
    index("applications_company_idx").on(t.companyId),
  ],
);

export const applicationStageEvents = pgTable(
  "application_stage_events",
  {
    id: id(),
    userId: userId(),
    applicationId: text("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    fromStage: text("from_stage", { enum: APPLICATION_STAGES }),
    toStage: text("to_stage", { enum: APPLICATION_STAGES }).notNull(),
    at: timestamp("at", { mode: "date", withTimezone: true }).notNull().$defaultFn(monotonicNow),
    source: text("source", { enum: STAGE_EVENT_SOURCES }).notNull().default("manual"),
  },
  (t) => [index("stage_events_application_idx").on(t.applicationId, t.at)],
);

export const contacts = pgTable(
  "contacts",
  {
    id: id(),
    userId: userId(),
    companyId: text("company_id").references(() => companies.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    role: text("role").notNull().default(""),
    relationship: text("relationship").notNull().default(""),
    email: text("email"),
    linkedinUrl: text("linkedin_url"),
    lastContactedDate: text("last_contacted_date"),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("contacts_user_company_idx").on(t.userId, t.companyId)],
);

export const interviews = pgTable(
  "interviews",
  {
    id: id(),
    userId: userId(),
    applicationId: text("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    roundType: text("round_type", { enum: ROUND_TYPES }).notNull(),
    /** Date and time in the user's time zone. */
    scheduledDate: text("scheduled_date").notNull(),
    scheduledTime: text("scheduled_time"),
    durationMinutes: integer("duration_minutes"),
    outcome: text("outcome", { enum: INTERVIEW_OUTCOMES }).notNull().default("pending"),
    feedbackNotes: text("feedback_notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [
    index("interviews_user_date_idx").on(t.userId, t.scheduledDate),
    index("interviews_application_idx").on(t.applicationId),
  ],
);

export const interviewChecklistItems = pgTable(
  "interview_checklist_items",
  {
    id: id(),
    userId: userId(),
    interviewId: text("interview_id")
      .notNull()
      .references(() => interviews.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    done: boolean("done").notNull().default(false),
    sortOrder: integer("sort_order").notNull(),
    ...timestamps,
  },
  (t) => [index("interview_checklist_interview_idx").on(t.interviewId, t.sortOrder)],
);

/** Optional focus patterns to practise before an interview. */
export const interviewPatterns = pgTable(
  "interview_patterns",
  {
    interviewId: text("interview_id")
      .notNull()
      .references(() => interviews.id, { onDelete: "cascade" }),
    patternId: text("pattern_id")
      .notNull()
      .references(() => patterns.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.interviewId, t.patternId] })],
);

// ---------------------------------------------------------------------------
// Planner
// ---------------------------------------------------------------------------

export const dailyPlans = pgTable(
  "daily_plans",
  {
    id: id(),
    userId: userId(),
    date: text("date").notNull(),
    budgetMinutes: integer("budget_minutes").notNull(),
    generatedAt: timestamp("generated_at", { mode: "date", withTimezone: true }).notNull(),
    ...timestamps,
  },
  (t) => [uniqueIndex("daily_plans_user_date_uq").on(t.userId, t.date)],
);

export const dailyPlanItems = pgTable(
  "daily_plan_items",
  {
    id: id(),
    userId: userId(),
    planId: text("plan_id")
      .notNull()
      .references(() => dailyPlans.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: PLAN_TASK_KINDS }).notNull(),
    refId: text("ref_id"),
    title: text("title").notNull(),
    detail: text("detail").notNull().default(""),
    suggestions: jsonb("suggestions").$type<Suggestion[]>().notNull(),
    estMinutes: integer("est_minutes").notNull(),
    priority: integer("priority").notNull(),
    sortOrder: integer("sort_order").notNull(),
    isOverflow: boolean("is_overflow").notNull().default(false),
    carriedOver: boolean("carried_over").notNull().default(false),
    status: text("status", { enum: PLAN_ITEM_STATUSES }).notNull().default("pending"),
    completedAt: timestamp("completed_at", { mode: "date", withTimezone: true }),
    actualMinutes: integer("actual_minutes"),
    ...timestamps,
  },
  (t) => [
    index("daily_plan_items_plan_idx").on(t.planId, t.sortOrder),
    index("daily_plan_items_user_status_idx").on(t.userId, t.status),
  ],
);

export const weeklyReviews = pgTable(
  "weekly_reviews",
  {
    id: id(),
    userId: userId(),
    weekStartDate: text("week_start_date").notNull(),
    wentWell: text("went_well").notNull().default(""),
    toImprove: text("to_improve").notNull().default(""),
    nextWeekFocus: text("next_week_focus").notNull().default(""),
    ...timestamps,
  },
  (t) => [uniqueIndex("weekly_reviews_user_week_uq").on(t.userId, t.weekStartDate)],
);

// ---------------------------------------------------------------------------
// Behavioral stories
// ---------------------------------------------------------------------------

export const stories = pgTable(
  "stories",
  {
    id: id(),
    userId: userId(),
    title: text("title").notNull(),
    situation: text("situation").notNull().default(""),
    task: text("task").notNull().default(""),
    action: text("action").notNull().default(""),
    result: text("result").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("stories_user_idx").on(t.userId)],
);

export const tags = pgTable(
  "tags",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    ...timestamps,
  },
  (t) => [uniqueIndex("tags_user_name_uq").on(t.userId, sql`lower(${t.name})`)],
);

export const storyTags = pgTable(
  "story_tags",
  {
    storyId: text("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.storyId, t.tagId] }), index("story_tags_tag_idx").on(t.tagId)],
);

/** Stories to review before an interview. */
export const interviewStories = pgTable(
  "interview_stories",
  {
    interviewId: text("interview_id")
      .notNull()
      .references(() => interviews.id, { onDelete: "cascade" }),
    storyId: text("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.interviewId, t.storyId] })],
);

export const mockInterviews = pgTable(
  "mock_interviews",
  {
    id: id(),
    userId: userId(),
    date: text("date").notNull(),
    type: text("type", { enum: ROUND_TYPES }).notNull(),
    partner: text("partner").notNull().default(""),
    rating: integer("rating").notNull(),
    feedback: text("feedback").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("mock_interviews_user_date_idx").on(t.userId, t.date)],
);

export const offers = pgTable(
  "offers",
  {
    id: id(),
    userId: userId(),
    applicationId: text("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    currency: text("currency").notNull(),
    base: bigint("base", { mode: "number" }).notNull(),
    bonus: bigint("bonus", { mode: "number" }).notNull().default(0),
    equityTotal: bigint("equity_total", { mode: "number" }).notNull().default(0),
    equityVestingYears: integer("equity_vesting_years").notNull().default(0),
    signOn: bigint("sign_on", { mode: "number" }).notNull().default(0),
    otherNotes: text("other_notes").notNull().default(""),
    deadlineDate: text("deadline_date"),
    ...timestamps,
  },
  (t) => [uniqueIndex("offers_application_uq").on(t.applicationId)],
);

// ---------------------------------------------------------------------------
// Gmail sync (read-only; suggestions only)
// ---------------------------------------------------------------------------

/** OAuth tokens for Gmail, encrypted at rest (see src/lib/crypto.ts). */
export const gmailConnections = pgTable("gmail_connections", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  googleEmail: text("google_email").notNull(),
  accessTokenEnc: text("access_token_enc").notNull(),
  refreshTokenEnc: text("refresh_token_enc").notNull(),
  expiresAt: timestamp("expires_at", { mode: "date", withTimezone: true }).notNull(),
  scope: text("scope").notNull(),
  lastSyncedAt: timestamp("last_synced_at", { mode: "date", withTimezone: true }),
  ...timestamps,
});

/** Messages already looked at. Only metadata and a short snippet are kept — never bodies. */
export const emailMessages = pgTable(
  "email_messages",
  {
    id: id(),
    userId: userId(),
    gmailMessageId: text("gmail_message_id").notNull(),
    receivedDate: text("received_date").notNull(),
    sender: text("sender").notNull(),
    subject: text("subject").notNull(),
    snippet: text("snippet").notNull(),
    parseStatus: text("parse_status", { enum: EMAIL_PARSE_STATUSES }).notNull(),
    parseError: text("parse_error"),
    extracted: jsonb("extracted").$type<Extraction>(),
    ...timestamps,
  },
  (t) => [uniqueIndex("email_messages_user_gmail_uq").on(t.userId, t.gmailMessageId)],
);

export const emailSuggestions = pgTable(
  "email_suggestions",
  {
    id: id(),
    userId: userId(),
    emailMessageId: text("email_message_id")
      .notNull()
      .references(() => emailMessages.id, { onDelete: "cascade" }),
    proposed: jsonb("proposed").$type<ProposedChange>().notNull(),
    status: text("status", { enum: SUGGESTION_STATUSES }).notNull().default("pending"),
    decidedAt: timestamp("decided_at", { mode: "date", withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("email_suggestions_user_status_idx").on(t.userId, t.status)],
);

// ---------------------------------------------------------------------------
// API access (CLI and agents)
// ---------------------------------------------------------------------------

/** Personal API tokens. Only a SHA-256 hash of the token is stored; never included in backups. */
export const apiTokens = pgTable(
  "api_tokens",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    /** The first characters of the token, shown so tokens can be told apart. */
    prefix: text("prefix").notNull(),
    hash: text("hash").notNull().unique(),
    access: text("access", { enum: API_TOKEN_ACCESS }).notNull(),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true })
      .notNull()
      .$defaultFn(monotonicNow),
    lastUsedAt: timestamp("last_used_at", { mode: "date", withTimezone: true }),
    expiresAt: timestamp("expires_at", { mode: "date", withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { mode: "date", withTimezone: true }),
  },
  (t) => [index("api_tokens_user_idx").on(t.userId)],
);

/** Pending browser approvals for `offerloop login` (the device authorization flow). */
export const deviceCodes = pgTable("device_codes", {
  id: id(),
  deviceCodeHash: text("device_code_hash").notNull().unique(),
  userCode: text("user_code").notNull().unique(),
  clientName: text("client_name").notNull(),
  status: text("status", { enum: DEVICE_CODE_STATUSES }).notNull().default("pending"),
  /** Set when approved: who approved, with what access and token name. */
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
  access: text("access", { enum: API_TOKEN_ACCESS }),
  tokenName: text("token_name"),
  expiresAt: timestamp("expires_at", { mode: "date", withTimezone: true }).notNull(),
  lastPolledAt: timestamp("last_polled_at", { mode: "date", withTimezone: true }),
  createdAt: timestamp("created_at", { mode: "date", withTimezone: true })
    .notNull()
    .$defaultFn(monotonicNow),
});
