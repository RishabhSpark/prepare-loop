import { describe, expect, it } from "vitest";
import { generatePlan, type PlannerInput, type PlannerProblem } from "./planner";
import { DEFAULT_TUNABLES } from "./settings";

const today = "2026-09-24";

function problem(id: string, extra: Partial<PlannerProblem> = {}): PlannerProblem {
  return {
    id,
    title: id.toUpperCase(),
    difficulty: "medium",
    status: "backlog",
    nextReviewDate: null,
    consecutiveClean: 0,
    patternIds: [],
    backlogOrder: 0,
    ...extra,
  };
}

function input(extra: Partial<PlannerInput> = {}): PlannerInput {
  return {
    today,
    budgetMinutes: 240,
    durations: DEFAULT_TUNABLES.taskDurations,
    dailyNewProblemGoal: 2,
    interviewPrepWindowDays: 3,
    sdGapDays: 3,
    interviews: [],
    problems: [],
    patterns: [],
    attempts: [],
    followUps: [],
    concepts: [],
    stories: [],
    lastSdPracticeDate: today,
    lastConceptReviewDate: null,
    carryOver: [],
    keep: [],
    ...extra,
  };
}

const kinds = (plan: ReturnType<typeof generatePlan>) => plan.tasks.map((t) => t.kind);
const refs = (plan: ReturnType<typeof generatePlan>) =>
  plan.tasks.map((t) => `${t.kind}:${t.refId}`);

describe("empty data", () => {
  it("plans nothing but a system design session when there is no data", () => {
    const plan = generatePlan(input({ lastSdPracticeDate: null }));
    expect(kinds(plan)).toEqual(["sd_practice"]);
  });
});

describe("priority order", () => {
  it("orders interview prep, revisions, follow-ups, new problems, then system design", () => {
    const plan = generatePlan(
      input({
        budgetMinutes: 1000,
        lastSdPracticeDate: "2026-09-01",
        interviews: [
          {
            id: "iv",
            companyName: "Acme",
            roundType: "dsa",
            scheduledDate: "2026-09-26",
            scheduledTime: "10:00",
            focusPatternIds: [],
          },
        ],
        problems: [
          problem("due", { status: "revising", nextReviewDate: "2026-09-24" }),
          problem("new"),
        ],
        followUps: [
          {
            id: "app",
            companyName: "Acme",
            role: "SWE",
            stage: "applied",
            nextFollowUpDate: today,
          },
        ],
      }),
    );
    expect(refs(plan)).toEqual([
      "interview_prep:iv",
      "revision:due",
      "follow_up:app",
      "new_problem:new",
      "sd_practice:null",
    ]);
    expect(plan.tasks.map((t) => t.priority)).toEqual([1, 2, 3, 4, 5]);
    expect(plan.tasks[0]).toMatchObject({
      title: "Prep for Acme DSA interview",
      detail: "in 2 days at 10:00",
      estMinutes: 30,
    });
  });
});

describe("interview prep", () => {
  const iv = (
    id: string,
    scheduledDate: string,
    roundType: "dsa" | "system_design" | "behavioral" = "dsa",
  ) => ({
    id,
    companyName: id,
    roundType,
    scheduledDate,
    scheduledTime: null,
    focusPatternIds: [] as string[],
  });

  it("covers interviews within the window only", () => {
    const plan = generatePlan(
      input({
        interviews: [
          iv("today", today),
          iv("in2", "2026-09-26"),
          iv("in3", "2026-09-27"),
          iv("past", "2026-09-23"),
        ],
      }),
    );
    expect(refs(plan).filter((r) => r.startsWith("interview"))).toEqual([
      "interview_prep:today",
      "interview_prep:in2",
    ]);
  });

  it("suggests problems to redo from focus patterns, weakest first", () => {
    const plan = generatePlan(
      input({
        patterns: [
          { id: "g", name: "Graphs", sortOrder: 0, studyStatus: "comfortable" },
          { id: "d", name: "DP", sortOrder: 1, studyStatus: "comfortable" },
        ],
        problems: [
          problem("g1", {
            status: "revising",
            patternIds: ["g"],
            consecutiveClean: 2,
            nextReviewDate: "2026-10-10",
          }),
          problem("g2", {
            status: "revising",
            patternIds: ["g"],
            consecutiveClean: 0,
            nextReviewDate: "2026-10-01",
          }),
          problem("d1", { status: "revising", patternIds: ["d"], nextReviewDate: "2026-10-01" }),
          problem("gb", { patternIds: ["g"] }), // backlog: never suggested for a redo
        ],
        interviews: [{ ...iv("acme", "2026-09-25"), focusPatternIds: ["g"] }],
        dailyNewProblemGoal: 0,
      }),
    );
    expect(plan.tasks[0]?.suggestions).toEqual([
      { label: "Redo: G2", href: "/dsa/g2" },
      { label: "Redo: G1", href: "/dsa/g1" },
    ]);
  });

  it("suggests weak concepts for system design rounds and stories for behavioral rounds", () => {
    const plan = generatePlan(
      input({
        concepts: [
          { id: "c1", name: "Caching", confidence: 4, lastReviewedDate: null },
          { id: "c2", name: "Sharding", confidence: 1, lastReviewedDate: null },
        ],
        stories: [
          { id: "s1", title: "Missed deadline", tags: ["failure"] },
          { id: "s2", title: "Led migration", tags: ["leadership"] },
        ],
        interviews: [
          iv("sd", "2026-09-25", "system_design"),
          { ...iv("beh", "2026-09-25", "behavioral"), storyIds: ["s2"] },
        ],
      }),
    );
    expect(plan.tasks[0]?.suggestions.map((s) => s.label)).toEqual([
      "Sharding (1/5)",
      "Caching (4/5)",
    ]);
    expect(plan.tasks[1]?.suggestions.map((s) => s.label)).toEqual(["Led migration"]);
  });
});

describe("behavioral prep", () => {
  const behavioral = (storyIds: string[] = []) => ({
    id: "hm",
    companyName: "Acme",
    roundType: "hiring_manager" as const,
    scheduledDate: "2026-09-25",
    scheduledTime: null,
    focusPatternIds: [],
    storyIds,
  });
  const stories = [
    { id: "a", title: "Conflict with PM", tags: ["conflict"] },
    { id: "b", title: "Why this company", tags: ["hiring manager"] },
    { id: "c", title: "Mentoring", tags: ["leadership"] },
  ];

  it("uses linked stories first", () => {
    const plan = generatePlan(input({ stories, interviews: [behavioral(["c"])] }));
    expect(plan.tasks[0]?.suggestions.map((s) => s.label)).toEqual(["Mentoring"]);
  });

  it("falls back to stories tagged with the round type, then all stories", () => {
    expect(
      generatePlan(input({ stories, interviews: [behavioral()] })).tasks[0]?.suggestions.map(
        (s) => s.label,
      ),
    ).toEqual(["Why this company"]);
    expect(
      generatePlan(input({ stories: [stories[0]!, stories[2]!], interviews: [behavioral()] }))
        .tasks[0]?.suggestions.length,
    ).toBe(2);
  });
});

describe("revisions and follow-ups", () => {
  it("lists due revisions oldest first, with maintenance checks after", () => {
    const plan = generatePlan(
      input({
        problems: [
          problem("recent", { status: "revising", nextReviewDate: "2026-09-23" }),
          problem("maint", { status: "mastered", nextReviewDate: "2026-09-01" }),
          problem("old", { status: "in_progress", nextReviewDate: "2026-09-20" }),
          problem("future", { status: "revising", nextReviewDate: "2026-09-25" }),
        ],
        dailyNewProblemGoal: 0,
      }),
    );
    expect(refs(plan)).toEqual(["revision:old", "revision:recent", "revision:maint"]);
    expect(plan.tasks[0]).toMatchObject({ title: "Revise: OLD", detail: "4 days overdue" });
    expect(plan.tasks[2]?.title).toBe("Maintenance check: MAINT");
  });

  it("includes follow-ups due today or overdue, not closed ones", () => {
    const plan = generatePlan(
      input({
        followUps: [
          {
            id: "a",
            companyName: "A",
            role: "r",
            stage: "applied",
            nextFollowUpDate: "2026-09-22",
          },
          {
            id: "b",
            companyName: "B",
            role: "r",
            stage: "rejected",
            nextFollowUpDate: "2026-09-22",
          },
          {
            id: "c",
            companyName: "C",
            role: "r",
            stage: "applied",
            nextFollowUpDate: "2026-09-25",
          },
        ],
      }),
    );
    expect(refs(plan)).toEqual(["follow_up:a"]);
    expect(plan.tasks[0]?.estMinutes).toBe(5);
  });
});

describe("time budget", () => {
  const many = Array.from({ length: 10 }, (_, i) =>
    problem(`r${i}`, {
      status: "revising",
      nextReviewDate: `2026-09-${String(10 + i).padStart(2, "0")}`,
    }),
  );

  it("always includes priorities 1–3 and flags what goes past the budget", () => {
    const plan = generatePlan(input({ budgetMinutes: 60, problems: [...many, problem("new")] }));
    expect(kinds(plan)).toEqual(Array(10).fill("revision"));
    expect(plan.tasks.map((t) => t.overflow)).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
      true,
      true,
      true,
      true,
    ]);
    expect(plan.plannedMinutes).toBe(150);
    expect(plan.overflowMinutes).toBe(90);
  });

  it("stops adding optional tasks once the budget is full", () => {
    const plan = generatePlan(
      input({
        budgetMinutes: 50,
        dailyNewProblemGoal: 5,
        problems: [
          problem("a", { difficulty: "easy" }),
          problem("b", { difficulty: "medium" }),
          problem("c", { difficulty: "easy" }),
        ],
      }),
    );
    // a (20) fits; b (35) would exceed 50, so new problems stop there.
    expect(refs(plan)).toEqual(["new_problem:a"]);
    expect(plan.overflowMinutes).toBe(0);
  });

  it("plans only mandatory work on a day with no time", () => {
    const plan = generatePlan(
      input({
        budgetMinutes: 0,
        lastSdPracticeDate: null,
        problems: [problem("due", { status: "revising", nextReviewDate: today }), problem("new")],
      }),
    );
    expect(refs(plan)).toEqual(["revision:due"]);
    expect(plan.tasks[0]?.overflow).toBe(true);
  });

  it("uses per-difficulty estimates", () => {
    const plan = generatePlan(
      input({
        dailyNewProblemGoal: 3,
        problems: [
          problem("e", { difficulty: "easy", backlogOrder: 0 }),
          problem("m", { difficulty: "medium", backlogOrder: 1 }),
          problem("h", { difficulty: "hard", backlogOrder: 2 }),
        ],
      }),
    );
    expect(plan.tasks.map((t) => t.estMinutes)).toEqual([20, 35, 45]);
  });
});

describe("new problems", () => {
  const patterns = [
    { id: "tp", name: "Two Pointers", sortOrder: 0, studyStatus: "comfortable" as const },
    { id: "gr", name: "Graphs", sortOrder: 1, studyStatus: "comfortable" as const },
    { id: "dp", name: "DP", sortOrder: 2, studyStatus: "comfortable" as const },
  ];

  it("respects the daily goal and backlog order", () => {
    const plan = generatePlan(
      input({
        patterns,
        dailyNewProblemGoal: 2,
        problems: [
          problem("tp2", { patternIds: ["tp"], backlogOrder: 2 }),
          problem("tp1", { patternIds: ["tp"], backlogOrder: 1 }),
          problem("tp3", { patternIds: ["tp"], backlogOrder: 3 }),
        ],
      }),
    );
    expect(refs(plan)).toEqual(["new_problem:tp1", "new_problem:tp2"]);
  });

  it("favours the weakest started pattern", () => {
    const plan = generatePlan(
      input({
        patterns,
        dailyNewProblemGoal: 1,
        problems: [
          problem("tpSolved", {
            status: "revising",
            patternIds: ["tp"],
            nextReviewDate: "2026-10-01",
          }),
          problem("drSolved", {
            status: "revising",
            patternIds: ["dp"],
            nextReviewDate: "2026-10-01",
          }),
          problem("tpNew", { patternIds: ["tp"] }),
          problem("grNew", { patternIds: ["gr"] }),
          problem("dpNew", { patternIds: ["dp"] }),
        ],
        attempts: [
          { problemId: "tpSolved", result: "clean", date: "2026-09-20" },
          { problemId: "drSolved", result: "failed", date: "2026-09-20" },
          { problemId: "drSolved", result: "clean", date: "2026-09-21" },
        ],
      }),
    );
    // dp: 50% clean, tp: 100%; graphs not started comes after started patterns.
    expect(refs(plan)).toEqual(["new_problem:dpNew"]);
    expect(plan.tasks[0]?.detail).toBe("medium · DP");
  });

  it("uses pattern order when there is no data or rates tie", () => {
    const noData = generatePlan(
      input({
        patterns,
        dailyNewProblemGoal: 1,
        problems: [problem("dp", { patternIds: ["dp"] }), problem("gr", { patternIds: ["gr"] })],
      }),
    );
    expect(refs(noData)).toEqual(["new_problem:gr"]);
  });

  it("moves on to the next pattern when the weakest runs out", () => {
    const plan = generatePlan(
      input({
        patterns,
        dailyNewProblemGoal: 3,
        problems: [
          problem("tp", { patternIds: ["tp"] }),
          problem("gr", { patternIds: ["gr"] }),
          problem("none"),
        ],
      }),
    );
    expect(refs(plan)).toEqual(["new_problem:tp", "new_problem:gr", "new_problem:none"]);
  });

  it("adds a problem in several patterns only once", () => {
    const plan = generatePlan(
      input({
        patterns,
        dailyNewProblemGoal: 3,
        problems: [problem("both", { patternIds: ["tp", "gr"] })],
      }),
    );
    expect(refs(plan)).toEqual(["new_problem:both"]);
  });

  it("schedules studying a pattern before its first problem", () => {
    const plan = generatePlan(
      input({
        patterns: [{ id: "tp", name: "Two Pointers", sortOrder: 0, studyStatus: "not_started" }],
        dailyNewProblemGoal: 2,
        budgetMinutes: 200,
        problems: [problem("a", { patternIds: ["tp"] }), problem("b", { patternIds: ["tp"] })],
      }),
    );
    expect(refs(plan)).toEqual(["pattern_study:tp", "new_problem:a", "new_problem:b"]);
    expect(plan.tasks[0]).toMatchObject({
      title: "Study the Two Pointers pattern",
      estMinutes: 60,
      priority: 4,
    });
  });

  it("skips the study task once the pattern is being studied", () => {
    const plan = generatePlan(
      input({
        patterns: [{ id: "tp", name: "Two Pointers", sortOrder: 0, studyStatus: "studying" }],
        dailyNewProblemGoal: 1,
        problems: [problem("a", { patternIds: ["tp"] })],
      }),
    );
    expect(kinds(plan)).toEqual(["new_problem"]);
  });

  it("doesn't start a pattern whose study session doesn't fit", () => {
    const plan = generatePlan(
      input({
        patterns: [{ id: "tp", name: "Two Pointers", sortOrder: 0, studyStatus: "not_started" }],
        budgetMinutes: 50,
        problems: [problem("a", { patternIds: ["tp"] })],
      }),
    );
    expect(plan.tasks).toEqual([]);
  });

  it("plans no new problems with a goal of zero", () => {
    expect(generatePlan(input({ dailyNewProblemGoal: 0, problems: [problem("a")] })).tasks).toEqual(
      [],
    );
  });
});

describe("system design", () => {
  it("suggests nothing if there was system design work within the gap", () => {
    expect(generatePlan(input({ lastSdPracticeDate: "2026-09-22" })).tasks).toEqual([]);
    expect(
      generatePlan(input({ lastSdPracticeDate: "2026-09-01", lastConceptReviewDate: "2026-09-23" }))
        .tasks,
    ).toEqual([]);
  });

  it("suggests practice after the gap when there are no concepts", () => {
    const plan = generatePlan(input({ lastSdPracticeDate: "2026-09-21" }));
    expect(plan.tasks[0]).toMatchObject({
      kind: "sd_practice",
      detail: "last system design work 3 days ago",
      estMinutes: 45,
    });
  });

  it("alternates to whichever was done less recently, reviewing the weakest concept", () => {
    const concepts = [
      { id: "c1", name: "Caching", confidence: 3, lastReviewedDate: "2026-09-01" },
      { id: "c2", name: "Queues", confidence: 2, lastReviewedDate: "2026-09-10" },
    ];
    const review = generatePlan(
      input({ concepts, lastSdPracticeDate: "2026-09-15", lastConceptReviewDate: "2026-09-10" }),
    );
    expect(review.tasks[0]).toMatchObject({
      kind: "sd_concept_review",
      refId: "c2",
      title: "Review concept: Queues",
    });

    const practice = generatePlan(
      input({ concepts, lastSdPracticeDate: "2026-09-05", lastConceptReviewDate: "2026-09-10" }),
    );
    expect(practice.tasks[0]?.kind).toBe("sd_practice");
  });

  it("only adds system design if it fits", () => {
    expect(generatePlan(input({ budgetMinutes: 30, lastSdPracticeDate: null })).tasks).toEqual([]);
  });
});

describe("carry-over", () => {
  const patterns = [
    { id: "tp", name: "Two Pointers", sortOrder: 0, studyStatus: "comfortable" as const },
  ];

  it("boosts yesterday's unfinished new problem ahead of the usual pick", () => {
    const plan = generatePlan(
      input({
        patterns,
        dailyNewProblemGoal: 1,
        problems: [
          problem("first", { patternIds: ["tp"], backlogOrder: 0 }),
          problem("carried", { backlogOrder: 5 }),
        ],
        carryOver: [{ kind: "new_problem", refId: "carried" }],
      }),
    );
    expect(refs(plan)).toEqual(["new_problem:carried"]);
    expect(plan.tasks[0]?.carriedOver).toBe(true);
  });

  it("drops carried problems that are no longer in the backlog", () => {
    const plan = generatePlan(
      input({
        dailyNewProblemGoal: 1,
        problems: [
          problem("next"),
          problem("gone", { status: "revising", nextReviewDate: "2026-10-01" }),
        ],
        carryOver: [{ kind: "new_problem", refId: "gone" }],
      }),
    );
    expect(refs(plan)).toEqual(["new_problem:next"]);
  });

  it("boosts carried revisions within the revision group and marks them", () => {
    const plan = generatePlan(
      input({
        problems: [
          problem("older", { status: "revising", nextReviewDate: "2026-09-20" }),
          problem("carried", { status: "revising", nextReviewDate: "2026-09-23" }),
        ],
        carryOver: [{ kind: "revision", refId: "carried" }],
        dailyNewProblemGoal: 0,
      }),
    );
    expect(refs(plan)).toEqual(["revision:carried", "revision:older"]);
    expect(plan.tasks.map((t) => t.carriedOver)).toEqual([true, false]);
  });

  it("keeps a carried-over pattern study", () => {
    const plan = generatePlan(
      input({
        patterns: [{ id: "tp", name: "TP", sortOrder: 0, studyStatus: "not_started" }],
        problems: [problem("a", { patternIds: ["tp"] })],
        dailyNewProblemGoal: 1,
        carryOver: [{ kind: "pattern_study", refId: "tp" }],
        budgetMinutes: 200,
      }),
    );
    expect(refs(plan)).toEqual(["pattern_study:tp", "new_problem:a"]);
    expect(plan.tasks[0]?.carriedOver).toBe(true);
  });

  it("carries over a system design concept review", () => {
    const plan = generatePlan(
      input({
        concepts: [
          { id: "weak", name: "Weak", confidence: 1, lastReviewedDate: null },
          { id: "carried", name: "Carried", confidence: 4, lastReviewedDate: null },
        ],
        lastSdPracticeDate: "2026-09-01",
        lastConceptReviewDate: null,
        carryOver: [{ kind: "sd_concept_review", refId: "carried" }],
      }),
    );
    expect(refs(plan)).toEqual(["sd_concept_review:carried"]);
  });
});

describe("regenerating", () => {
  it("keeps done and skipped tasks out of the new list and counts done time", () => {
    const plan = generatePlan(
      input({
        budgetMinutes: 60,
        dailyNewProblemGoal: 2,
        problems: [
          problem("dueDone", { status: "revising", nextReviewDate: today }),
          problem("dueSkipped", { status: "revising", nextReviewDate: today }),
          problem("a", { difficulty: "easy", backlogOrder: 0 }),
          problem("b", { difficulty: "easy", backlogOrder: 1 }),
        ],
        keep: [
          { kind: "revision", refId: "dueDone", estMinutes: 15, status: "done" },
          { kind: "revision", refId: "dueSkipped", estMinutes: 15, status: "skipped" },
          { kind: "new_problem", refId: "a", estMinutes: 20, status: "done" },
        ],
      }),
    );
    // 15 + 20 used by done tasks; one new problem left in the goal; b (20) fits in 60.
    expect(refs(plan)).toEqual(["new_problem:b"]);
    expect(plan.plannedMinutes).toBe(55);
  });

  it("doesn't re-suggest system design once some was done today", () => {
    const plan = generatePlan(
      input({
        lastSdPracticeDate: null,
        keep: [{ kind: "sd_practice", refId: null, estMinutes: 45, status: "done" }],
      }),
    );
    expect(plan.tasks).toEqual([]);
  });

  it("doesn't re-add a skipped pattern study, but still offers the pattern's problems", () => {
    const plan = generatePlan(
      input({
        patterns: [{ id: "tp", name: "TP", sortOrder: 0, studyStatus: "not_started" }],
        problems: [problem("a", { patternIds: ["tp"] })],
        dailyNewProblemGoal: 1,
        keep: [{ kind: "pattern_study", refId: "tp", estMinutes: 60, status: "skipped" }],
      }),
    );
    expect(refs(plan)).toEqual(["new_problem:a"]);
  });

  it("is deterministic", () => {
    const data = input({
      dailyNewProblemGoal: 3,
      problems: [
        problem("a"),
        problem("b"),
        problem("c", { status: "revising", nextReviewDate: today }),
      ],
    });
    expect(generatePlan(data)).toEqual(generatePlan(data));
  });
});
