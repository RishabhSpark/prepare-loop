import { describe, expect, it } from "vitest";
import {
  dueFollowUps,
  interviewsInPrepWindow,
  nextFollowUp,
  reorderColumn,
  stageMove,
  upcomingInterviews,
} from "./pipeline";

const today = "2026-09-24";

describe("stageMove", () => {
  it("records nothing for a reorder within the same stage", () => {
    expect(stageMove({ stage: "applied", appliedDate: "2026-09-01" }, "applied", today)).toEqual({
      event: null,
      appliedDate: "2026-09-01",
    });
  });

  it("records the move and fills the applied date when leaving the wishlist", () => {
    expect(stageMove({ stage: "wishlist", appliedDate: null }, "applied", today)).toEqual({
      event: { fromStage: "wishlist", toStage: "applied" },
      appliedDate: today,
    });
    expect(
      stageMove({ stage: "wishlist", appliedDate: null }, "recruiter_screen", today).appliedDate,
    ).toBe(today);
  });

  it("keeps an existing applied date", () => {
    expect(
      stageMove({ stage: "wishlist", appliedDate: "2026-09-01" }, "applied", today).appliedDate,
    ).toBe("2026-09-01");
  });

  it("doesn't invent an applied date for wishlist items that were dropped", () => {
    expect(stageMove({ stage: "wishlist", appliedDate: null }, "withdrawn", today)).toEqual({
      event: { fromStage: "wishlist", toStage: "withdrawn" },
      appliedDate: null,
    });
  });

  it("allows moving backwards", () => {
    expect(
      stageMove({ stage: "onsite", appliedDate: "2026-09-01" }, "technical_screen", today).event,
    ).toEqual({
      fromStage: "onsite",
      toStage: "technical_screen",
    });
  });
});

describe("dueFollowUps", () => {
  const app = (
    companyName: string,
    stage: "applied" | "rejected" | "offer",
    nextFollowUpDate: string | null,
  ) => ({
    companyName,
    stage,
    nextFollowUpDate,
  });

  it("lists open applications due today or earlier, oldest first", () => {
    const due = dueFollowUps(
      [
        app("Later", "applied", "2026-09-25"),
        app("Today", "applied", today),
        app("Old", "applied", "2026-09-20"),
        app("Closed", "rejected", "2026-09-01"),
        app("None", "applied", null),
        app("Offer", "offer", "2026-09-22"),
        app("A-Today", "applied", today),
      ],
      today,
    );
    expect(due.map((a) => a.companyName)).toEqual(["Old", "Offer", "A-Today", "Today"]);
  });
});

describe("nextFollowUp", () => {
  it("schedules or clears", () => {
    expect(nextFollowUp(today, 7)).toBe("2026-10-01");
    expect(nextFollowUp(today, null)).toBeNull();
  });
});

describe("reorderColumn", () => {
  it("moves within a column", () => {
    expect(reorderColumn(["a", "b", "c"], "c", 0)).toEqual(["c", "a", "b"]);
    expect(reorderColumn(["a", "b", "c"], "a", 2)).toEqual(["b", "c", "a"]);
  });

  it("inserts a card coming from another column and clamps the index", () => {
    expect(reorderColumn(["a", "b"], "x", 1)).toEqual(["a", "x", "b"]);
    expect(reorderColumn(["a", "b"], "x", 99)).toEqual(["a", "b", "x"]);
    expect(reorderColumn([], "x", -3)).toEqual(["x"]);
  });
});

describe("interviews", () => {
  const i = (id: string, scheduledDate: string, scheduledTime: string | null = null) => ({
    id,
    scheduledDate,
    scheduledTime,
  });
  const items = [
    i("past", "2026-09-20", "10:00"),
    i("later-today", today, "15:00"),
    i("today-no-time", today),
    i("early-today", today, "09:30"),
    i("in-2", "2026-09-26"),
    i("in-3", "2026-09-27"),
  ];

  it("lists upcoming interviews soonest first, untimed ones last within a day", () => {
    expect(upcomingInterviews(items, today).map((x) => x.id)).toEqual([
      "early-today",
      "later-today",
      "today-no-time",
      "in-2",
      "in-3",
    ]);
  });

  it("selects those within the prep window", () => {
    expect(interviewsInPrepWindow(items, today, 3).map((x) => x.id)).toEqual([
      "early-today",
      "later-today",
      "today-no-time",
      "in-2",
    ]);
    expect(interviewsInPrepWindow(items, today, 1)).toHaveLength(3);
  });
});
