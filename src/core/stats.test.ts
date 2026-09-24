import { describe, expect, it } from "vitest";
import {
  countPerWeek,
  currentStreak,
  firstAttemptDates,
  funnel,
  patternStats,
  plannedVsActual,
  rankPatternsForPractice,
  weekStart,
  weeklyNewProblemGoal,
  type AttemptRef,
} from "./stats";

const patterns = [
  { id: "tp", name: "Two Pointers", sortOrder: 0 },
  { id: "dp", name: "DP", sortOrder: 2 },
  { id: "gr", name: "Graphs", sortOrder: 1 },
  { id: "hp", name: "Heaps", sortOrder: 3 },
];
const problems = [
  { id: "p1", patternIds: ["tp"] },
  { id: "p2", patternIds: ["tp", "dp"] },
  { id: "p3", patternIds: ["gr"] },
  { id: "p4", patternIds: [] },
];
const a = (problemId: string, result: AttemptRef["result"], date = "2026-09-20"): AttemptRef => ({
  problemId,
  result,
  date,
});

describe("patternStats", () => {
  it("computes clean-solve rates per pattern, in pattern order", () => {
    const stats = patternStats(patterns, problems, [
      a("p1", "clean"),
      a("p1", "failed"),
      a("p2", "clean"),
      a("p3", "hints"),
      a("p4", "clean"),
    ]);
    expect(stats.map((s) => [s.id, s.attempts, s.clean, s.cleanRate])).toEqual([
      ["tp", 3, 2, 2 / 3],
      ["gr", 1, 0, 0],
      ["dp", 1, 1, 1],
      ["hp", 0, 0, null],
    ]);
  });
});

describe("rankPatternsForPractice", () => {
  it("puts the weakest started pattern first and unstarted ones last, in pattern order", () => {
    const stats = patternStats(patterns, problems, [
      a("p1", "clean"),
      a("p2", "failed"),
      a("p3", "hints"),
    ]);
    // tp: 1/2, dp: 0/1, gr: 0/1 (gr before dp in pattern order), hp: none
    expect(rankPatternsForPractice(stats).map((s) => s.id)).toEqual(["gr", "dp", "tp", "hp"]);
  });

  it("falls back to pattern order without any data", () => {
    expect(rankPatternsForPractice(patternStats(patterns, problems, [])).map((s) => s.id)).toEqual([
      "tp",
      "gr",
      "dp",
      "hp",
    ]);
  });
});

describe("currentStreak", () => {
  it("counts consecutive days ending today", () => {
    expect(currentStreak(["2026-09-22", "2026-09-23", "2026-09-24"], "2026-09-24")).toBe(3);
  });

  it("stays alive through today until the day is over", () => {
    expect(currentStreak(["2026-09-22", "2026-09-23"], "2026-09-24")).toBe(2);
  });

  it("breaks on a missed day", () => {
    expect(currentStreak(["2026-09-20", "2026-09-22"], "2026-09-24")).toBe(0);
    expect(currentStreak(["2026-09-20", "2026-09-23", "2026-09-24"], "2026-09-24")).toBe(2);
    expect(currentStreak([], "2026-09-24")).toBe(0);
  });
});

describe("weeks", () => {
  it("finds the Monday of a week", () => {
    expect(weekStart("2026-09-24")).toBe("2026-09-21"); // Thursday
    expect(weekStart("2026-09-21")).toBe("2026-09-21");
    expect(weekStart("2026-09-27")).toBe("2026-09-21"); // Sunday
  });

  it("buckets dates by week, oldest first", () => {
    expect(
      countPerWeek(
        ["2026-09-24", "2026-09-21", "2026-09-20", "2026-09-01", "2026-09-30"],
        "2026-09-24",
        3,
      ),
    ).toEqual([
      { weekStart: "2026-09-07", count: 0 },
      { weekStart: "2026-09-14", count: 1 },
      { weekStart: "2026-09-21", count: 2 },
    ]);
  });

  it("uses the first attempt date per problem", () => {
    expect(
      firstAttemptDates([
        a("p1", "failed", "2026-09-20"),
        a("p1", "clean", "2026-09-18"),
        a("p2", "clean"),
      ]).sort(),
    ).toEqual(["2026-09-18", "2026-09-20"]);
  });

  it("scales the weekly goal by study days", () => {
    const settings = { minutesByWeekday: [0, 60, 60, 60, 60, 60, 0], dailyNewProblemGoal: 3 };
    expect(weeklyNewProblemGoal(settings, "2026-09-21")).toBe(15);
  });
});

describe("funnel", () => {
  it("counts applications reaching at least each stage", () => {
    expect(
      funnel([
        ["wishlist", "applied", "recruiter_screen", "rejected"],
        ["applied"],
        ["wishlist"],
        ["applied", "technical_screen", "onsite", "offer"],
        ["wishlist", "withdrawn"],
      ]),
    ).toEqual([
      { stage: "wishlist", count: 5 },
      { stage: "applied", count: 3 },
      { stage: "recruiter_screen", count: 2 },
      { stage: "technical_screen", count: 1 },
      { stage: "onsite", count: 1 },
      { stage: "offer", count: 1 },
    ]);
  });
});

describe("plannedVsActual", () => {
  it("sums planned and done minutes per day", () => {
    expect(
      plannedVsActual(
        [
          { date: "2026-09-23", estMinutes: 30, actualMinutes: 45, status: "done" },
          { date: "2026-09-23", estMinutes: 15, actualMinutes: null, status: "done" },
          { date: "2026-09-23", estMinutes: 20, actualMinutes: null, status: "skipped" },
          { date: "2026-09-24", estMinutes: 60, actualMinutes: null, status: "pending" },
        ],
        ["2026-09-22", "2026-09-23", "2026-09-24"],
      ),
    ).toEqual([
      { date: "2026-09-22", planned: 0, actual: 0 },
      { date: "2026-09-23", planned: 65, actual: 60 },
      { date: "2026-09-24", planned: 60, actual: 0 },
    ]);
  });
});
