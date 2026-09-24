import { diffDays, type ISODate } from "./dates";
import type {
  ApplicationStage,
  Difficulty,
  PatternStudyStatus,
  ProblemStatus,
  RoundType,
} from "./domain";
import { dueFollowUps, interviewsInPrepWindow } from "./pipeline";
import { dueQueue } from "./scheduling";
import type { TaskDurations } from "./settings";
import { patternStats, rankPatternsForPractice, type AttemptRef } from "./stats";
import { conceptReviewOrder, daysSince } from "./system-design";

/**
 * "What should I do today?"
 *
 * Priorities (see docs/plan.md, Phase 5):
 *   1. Prep for interviews in the next `interviewPrepWindowDays` days.
 *   2. Due or overdue revisions, oldest first.
 *   3. Application follow-ups due today or overdue.
 *   4. New problems from the backlog, weakest pattern first (a "study the pattern" task
 *      comes before the first problem of a pattern not studied yet).
 *   5. A system design practice or concept review if none in the last `sdGapDays` days.
 *
 * Tasks are added until the time budget is full. Priorities 1–3 are always included, and
 * any that go past the budget are flagged as overflow. Unfinished or skipped tasks from the
 * previous plan get a priority boost within their group.
 */

export const PLAN_TASK_KINDS = [
  "interview_prep",
  "revision",
  "follow_up",
  "pattern_study",
  "new_problem",
  "sd_practice",
  "sd_concept_review",
] as const;
export type PlanTaskKind = (typeof PLAN_TASK_KINDS)[number];

export type Suggestion = { label: string; href: string };

export type PlanTask = {
  kind: PlanTaskKind;
  /** The problem, application, interview, pattern or concept this task is about. */
  refId: string | null;
  title: string;
  detail: string;
  suggestions: Suggestion[];
  estMinutes: number;
  priority: 1 | 2 | 3 | 4 | 5;
  overflow: boolean;
  carriedOver: boolean;
};

export type PlannerProblem = {
  id: string;
  title: string;
  difficulty: Difficulty;
  status: ProblemStatus;
  nextReviewDate: ISODate | null;
  consecutiveClean: number;
  patternIds: string[];
  /** Position in the backlog (lower comes first). */
  backlogOrder: number;
};

export type PlannerInput = {
  today: ISODate;
  budgetMinutes: number;
  durations: TaskDurations;
  dailyNewProblemGoal: number;
  interviewPrepWindowDays: number;
  sdGapDays: number;
  interviews: {
    id: string;
    companyName: string;
    roundType: RoundType;
    scheduledDate: ISODate;
    scheduledTime: string | null;
    focusPatternIds: string[];
    storyIds?: string[];
  }[];
  problems: PlannerProblem[];
  patterns: { id: string; name: string; sortOrder: number; studyStatus: PatternStudyStatus }[];
  attempts: AttemptRef[];
  followUps: {
    id: string;
    companyName: string;
    role: string;
    stage: ApplicationStage;
    nextFollowUpDate: ISODate | null;
  }[];
  concepts: { id: string; name: string; confidence: number; lastReviewedDate: ISODate | null }[];
  stories?: { id: string; title: string; tags: string[] }[];
  lastSdPracticeDate: ISODate | null;
  lastConceptReviewDate: ISODate | null;
  /** Unfinished or skipped tasks from the most recent earlier plan. */
  carryOver: { kind: PlanTaskKind; refId: string | null }[];
  /** Tasks already done or skipped today — kept as they are when regenerating. */
  keep: {
    kind: PlanTaskKind;
    refId: string | null;
    estMinutes: number;
    status: "done" | "skipped";
  }[];
};

export type Plan = {
  tasks: PlanTask[];
  /** Minutes of kept (done) tasks plus new tasks. */
  plannedMinutes: number;
  overflowMinutes: number;
};

const SUGGESTION_LIMIT = 3;

const key = (kind: PlanTaskKind, refId: string | null) => `${kind}:${refId ?? ""}`;

function whenLabel(today: ISODate, date: ISODate, time: string | null) {
  const d = diffDays(today, date);
  const day = d === 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`;
  return time ? `${day} at ${time}` : day;
}

const ROUND_NAMES: Record<RoundType, string> = {
  dsa: "DSA",
  system_design: "system design",
  behavioral: "behavioral",
  practical: "practical",
  hiring_manager: "hiring manager",
  other: "",
};

/** Rounds prepared with behavioral stories rather than problems or concepts. */
const STORY_ROUNDS: RoundType[] = ["behavioral", "hiring_manager"];

export function generatePlan(input: PlannerInput): Plan {
  const { today, durations, budgetMinutes } = input;
  const tasks: PlanTask[] = [];
  const keptKeys = new Set(input.keep.map((k) => key(k.kind, k.refId)));
  const carried = new Set(input.carryOver.map((c) => key(c.kind, c.refId)));
  let used = input.keep
    .filter((k) => k.status === "done")
    .reduce((sum, k) => sum + k.estMinutes, 0);

  function add(task: Omit<PlanTask, "overflow" | "carriedOver">, mandatory: boolean): boolean {
    const k = key(task.kind, task.refId);
    if (keptKeys.has(k)) return true;
    const fits = used + task.estMinutes <= budgetMinutes;
    if (!mandatory && !fits) return false;
    tasks.push({ ...task, overflow: !fits, carriedOver: carried.has(k) });
    keptKeys.add(k);
    used += task.estMinutes;
    return true;
  }

  const stats = patternStats(
    input.patterns,
    input.problems.map((p) => ({ id: p.id, patternIds: p.patternIds })),
    input.attempts,
  );
  const ranked = rankPatternsForPractice(stats);

  // 1. Interview prep.
  for (const iv of interviewsInPrepWindow(input.interviews, today, input.interviewPrepWindowDays)) {
    const round = ROUND_NAMES[iv.roundType];
    add(
      {
        kind: "interview_prep",
        refId: iv.id,
        title: `Prep for ${iv.companyName}${round ? ` ${round}` : ""} interview`,
        detail: whenLabel(today, iv.scheduledDate, iv.scheduledTime),
        suggestions: prepSuggestions(
          input,
          iv,
          ranked.map((r) => r.id),
        ),
        estMinutes: durations.interviewPrep,
        priority: 1,
      },
      true,
    );
  }

  // 2. Due revisions, oldest first (maintenance checks of mastered problems last).
  for (const p of boostCarried(dueQueue(input.problems, today), "revision", carried)) {
    const overdue = diffDays(p.nextReviewDate!, today);
    add(
      {
        kind: "revision",
        refId: p.id,
        title: `${p.status === "mastered" ? "Maintenance check" : "Revise"}: ${p.title}`,
        detail: overdue === 0 ? "due today" : `${overdue} day${overdue === 1 ? "" : "s"} overdue`,
        suggestions: [],
        estMinutes: durations.revision,
        priority: 2,
      },
      true,
    );
  }

  // 3. Follow-ups.
  for (const f of dueFollowUps(input.followUps, today)) {
    const overdue = diffDays(f.nextFollowUpDate!, today);
    add(
      {
        kind: "follow_up",
        refId: f.id,
        title: `Follow up: ${f.companyName} — ${f.role}`,
        detail: overdue === 0 ? "due today" : `${overdue} day${overdue === 1 ? "" : "s"} overdue`,
        suggestions: [],
        estMinutes: durations.followUp,
        priority: 3,
      },
      true,
    );
  }

  // 4. New problems.
  addNewProblems(input, ranked, add);

  // 5. System design.
  addSystemDesign(input, carried, add);

  const plannedMinutes = used;
  return { tasks, plannedMinutes, overflowMinutes: Math.max(0, plannedMinutes - budgetMinutes) };
}

/** Moves carried-over items to the front, keeping the rest of the order. */
function boostCarried<T extends { id: string }>(
  items: T[],
  kind: PlanTaskKind,
  carried: Set<string>,
) {
  const boosted = items.filter((i) => carried.has(key(kind, i.id)));
  return [...boosted, ...items.filter((i) => !carried.has(key(kind, i.id)))];
}

type AddFn = (task: Omit<PlanTask, "overflow" | "carriedOver">, mandatory: boolean) => boolean;

function newProblemTask(p: PlannerProblem, input: PlannerInput, patternName: string | null) {
  const minutes = {
    easy: input.durations.newEasy,
    medium: input.durations.newMedium,
    hard: input.durations.newHard,
  }[p.difficulty];
  return {
    kind: "new_problem" as const,
    refId: p.id,
    title: `New problem: ${p.title}`,
    detail: `${p.difficulty}${patternName ? ` · ${patternName}` : ""}`,
    suggestions: [],
    estMinutes: minutes,
    priority: 4 as const,
  };
}

function addNewProblems(input: PlannerInput, ranked: { id: string; name: string }[], add: AddFn) {
  const alreadyDone = input.keep.filter(
    (k) => k.kind === "new_problem" && k.status === "done",
  ).length;
  let remaining = input.dailyNewProblemGoal - alreadyDone;
  if (remaining <= 0) return;

  const backlog = input.problems
    .filter((p) => p.status === "backlog")
    .sort((a, b) => a.backlogOrder - b.backlogOrder);
  const byId = new Map(input.problems.map((p) => [p.id, p]));
  const patternById = new Map(input.patterns.map((p) => [p.id, p]));
  // A study session done or deliberately skipped today isn't suggested again.
  const studied = new Set(input.keep.filter((k) => k.kind === "pattern_study").map((k) => k.refId));
  // Problems already on today's plan (done or skipped) aren't picked again.
  const used = new Set(
    input.keep.filter((k) => k.kind === "new_problem" && k.refId).map((k) => k.refId!),
  );

  /** Adds the study task (if needed) and the problem; false once the budget is full. */
  function tryAdd(problem: PlannerProblem, patternId: string | null): boolean {
    const pattern = patternId ? patternById.get(patternId) : undefined;
    if (pattern && pattern.studyStatus === "not_started" && !studied.has(pattern.id)) {
      const ok = add(
        {
          kind: "pattern_study",
          refId: pattern.id,
          title: `Study the ${pattern.name} pattern`,
          detail: "before your first problem from it",
          suggestions: [],
          estMinutes: input.durations.patternStudy,
          priority: 4,
        },
        false,
      );
      if (!ok) return false;
      studied.add(pattern.id);
    }
    if (!add(newProblemTask(problem, input, pattern?.name ?? null), false)) return false;
    used.add(problem.id);
    remaining -= 1;
    return true;
  }

  // Carried-over new problems and pattern studies first.
  for (const c of input.carryOver) {
    if (remaining <= 0) return;
    if (c.kind === "new_problem" && c.refId) {
      const p = byId.get(c.refId);
      if (!p || p.status !== "backlog" || used.has(p.id)) continue;
      const patternId = ranked.find((r) => p.patternIds.includes(r.id))?.id ?? null;
      if (!tryAdd(p, patternId)) return;
    }
    if (c.kind === "pattern_study" && c.refId) {
      const p = backlog.find((x) => x.patternIds.includes(c.refId!) && !used.has(x.id));
      if (p && !tryAdd(p, c.refId)) return;
    }
  }

  // Then weakest pattern first; problems without a pattern last.
  const groups: { patternId: string | null; problems: PlannerProblem[] }[] = [
    ...ranked.map((r) => ({
      patternId: r.id,
      problems: backlog.filter((p) => p.patternIds.includes(r.id)),
    })),
    { patternId: null, problems: backlog.filter((p) => p.patternIds.length === 0) },
  ];
  for (const group of groups) {
    for (const p of group.problems) {
      if (remaining <= 0) return;
      if (used.has(p.id)) continue;
      if (!tryAdd(p, group.patternId)) return;
    }
  }
}

function addSystemDesign(input: PlannerInput, carried: Set<string>, add: AddFn) {
  const { today } = input;
  const last = [input.lastSdPracticeDate, input.lastConceptReviewDate]
    .filter((d): d is ISODate => d !== null)
    .sort()
    .at(-1);
  const since = daysSince(last ?? null, today);
  const doneToday = input.keep.some(
    (k) => (k.kind === "sd_practice" || k.kind === "sd_concept_review") && k.status === "done",
  );
  if (doneToday || (since !== null && since < input.sdGapDays)) return;

  const concept = conceptReviewOrder(input.concepts)[0];
  const carriedConcept = input.carryOver.find((c) => c.kind === "sd_concept_review");
  const carriedPractice = [...carried].some((k) => k.startsWith("sd_practice:"));

  // Prefer whatever was carried over; otherwise whichever kind was done less recently.
  let kind: "sd_practice" | "sd_concept_review";
  if (carriedPractice) kind = "sd_practice";
  else if (carriedConcept && concept) kind = "sd_concept_review";
  else if (!concept) kind = "sd_practice";
  else {
    const practice = input.lastSdPracticeDate ?? "";
    const review = input.lastConceptReviewDate ?? "";
    kind = review < practice ? "sd_concept_review" : "sd_practice";
  }

  if (kind === "sd_practice") {
    add(
      {
        kind: "sd_practice",
        refId: null,
        title: "System design practice",
        detail:
          since === null
            ? "you haven't practised yet"
            : `last system design work ${since} days ago`,
        suggestions: [],
        estMinutes: input.durations.sdPractice,
        priority: 5,
      },
      false,
    );
    return;
  }
  const target =
    input.concepts.find((c) => carriedConcept && c.id === carriedConcept.refId) ?? concept!;
  add(
    {
      kind: "sd_concept_review",
      refId: target.id,
      title: `Review concept: ${target.name}`,
      detail: `confidence ${target.confidence}/5`,
      suggestions: [],
      estMinutes: input.durations.sdConceptReview,
      priority: 5,
    },
    false,
  );
}

function prepSuggestions(
  input: PlannerInput,
  iv: PlannerInput["interviews"][number],
  rankedPatternIds: string[],
): Suggestion[] {
  if (iv.roundType === "system_design") {
    return conceptReviewOrder(input.concepts)
      .slice(0, SUGGESTION_LIMIT)
      .map((c) => ({ label: `${c.name} (${c.confidence}/5)`, href: "/system-design" }));
  }

  const stories = input.stories ?? [];
  if (STORY_ROUNDS.includes(iv.roundType)) {
    // Stories linked to the interview, else stories tagged with the round type, else all.
    const linked = new Set(iv.storyIds ?? []);
    const roundTags = [iv.roundType, iv.roundType.replace("_", " "), ROUND_NAMES[iv.roundType]];
    const byLink = stories.filter((s) => linked.has(s.id));
    const byTag = stories.filter((s) => s.tags.some((t) => roundTags.includes(t.toLowerCase())));
    const pool = byLink.length > 0 ? byLink : byTag.length > 0 ? byTag : stories;
    return pool.slice(0, SUGGESTION_LIMIT).map((s) => ({ label: s.title, href: "/stories" }));
  }

  // Coding rounds: problems to redo from the focus patterns, else the weakest patterns.
  const patternIds = iv.focusPatternIds.length > 0 ? iv.focusPatternIds : rankedPatternIds;
  const solved = input.problems.filter((p) => p.status === "revising" || p.status === "mastered");
  const picks: PlannerProblem[] = [];
  for (const pid of patternIds) {
    const candidates = solved
      .filter((p) => p.patternIds.includes(pid) && !picks.includes(p))
      .sort(
        (a, b) =>
          a.consecutiveClean - b.consecutiveClean ||
          (a.nextReviewDate ?? "").localeCompare(b.nextReviewDate ?? ""),
      );
    picks.push(...candidates);
    if (picks.length >= SUGGESTION_LIMIT) break;
  }
  return picks
    .slice(0, SUGGESTION_LIMIT)
    .map((p) => ({ label: `Redo: ${p.title}`, href: `/dsa/${p.id}` }));
}
