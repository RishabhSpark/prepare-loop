import { describe, expect, it } from "vitest";
import { weekSummary } from "./weekly";

describe("weekSummary", () => {
  it("summarises only the given Monday–Sunday week", () => {
    const s = weekSummary({
      weekStart: "2026-09-21",
      planItems: [
        { date: "2026-09-21", estMinutes: 30, actualMinutes: 40, status: "done" },
        { date: "2026-09-22", estMinutes: 20, actualMinutes: null, status: "done" },
        { date: "2026-09-27", estMinutes: 15, actualMinutes: null, status: "skipped" },
        { date: "2026-09-28", estMinutes: 99, actualMinutes: null, status: "done" }, // next week
      ],
      attempts: [
        { problemId: "a", result: "failed", date: "2026-09-18" }, // started last week
        { problemId: "a", result: "clean", date: "2026-09-22" },
        { problemId: "b", result: "hints", date: "2026-09-23" },
        { problemId: "c", result: "clean", date: "2026-09-27" },
      ],
      patterns: [
        { id: "tp", name: "Two Pointers", sortOrder: 0 },
        { id: "dp", name: "DP", sortOrder: 1 },
      ],
      problems: [
        { id: "a", patternIds: ["tp"] },
        { id: "b", patternIds: ["dp"] },
        { id: "c", patternIds: ["dp"] },
      ],
      practiceDates: ["2026-09-21", "2026-09-30"],
      conceptReviewDates: ["2026-09-24", "2026-09-25"],
      stageEvents: [
        { date: "2026-09-21", fromStage: null, toStage: "wishlist" },
        { date: "2026-09-22", fromStage: "wishlist", toStage: "applied" },
        { date: "2026-09-26", fromStage: "onsite", toStage: "offer" },
        { date: "2026-09-26", fromStage: "applied", toStage: "rejected" },
        { date: "2026-09-20", fromStage: null, toStage: "applied" },
      ],
      interviewDates: ["2026-09-23", "2026-10-01"],
    });
    expect(s).toEqual({
      weekStart: "2026-09-21",
      weekEnd: "2026-09-27",
      tasks: { total: 3, done: 2, skipped: 1 },
      minutes: { planned: 65, actual: 60 },
      problems: { started: 2, attempts: 3, clean: 2 },
      patterns: [
        { name: "DP", attempts: 2, clean: 1, cleanRate: 0.5 },
        { name: "Two Pointers", attempts: 1, clean: 1, cleanRate: 1 },
      ],
      systemDesign: { practices: 1, conceptReviews: 2 },
      pipeline: { added: 1, moved: 3, offers: 1, rejections: 1, interviews: 1 },
    });
  });
});
