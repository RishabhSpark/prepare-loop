import { describe, expect, it } from "vitest";
import { conceptReviewOrder, daysSince, lastSdActivityDate } from "./system-design";

describe("lastSdActivityDate", () => {
  it("returns the latest date or null", () => {
    expect(lastSdActivityDate([])).toBeNull();
    expect(lastSdActivityDate(["2026-09-01", "2026-09-20", "2026-09-05"])).toBe("2026-09-20");
  });
});

describe("daysSince", () => {
  it("counts days or returns null", () => {
    expect(daysSince(null, "2026-09-24")).toBeNull();
    expect(daysSince("2026-09-21", "2026-09-24")).toBe(3);
    expect(daysSince("2026-09-24", "2026-09-24")).toBe(0);
  });
});

describe("conceptReviewOrder", () => {
  it("orders by confidence, then never reviewed, then oldest review, then name", () => {
    const c = (name: string, confidence: number, lastReviewedDate: string | null) => ({
      name,
      confidence,
      lastReviewedDate,
    });
    const ordered = conceptReviewOrder([
      c("Caching", 3, "2026-09-01"),
      c("Sharding", 2, "2026-09-20"),
      c("Queues", 2, null),
      c("CAP", 2, "2026-09-10"),
      c("Bloom filters", 3, "2026-09-01"),
      c("CDN", 5, null),
    ]);
    expect(ordered.map((x) => x.name)).toEqual([
      "Queues",
      "CAP",
      "Sharding",
      "Bloom filters",
      "Caching",
      "CDN",
    ]);
  });

  it("does not mutate its input", () => {
    const input = [
      { name: "b", confidence: 2, lastReviewedDate: null },
      { name: "a", confidence: 1, lastReviewedDate: null },
    ];
    conceptReviewOrder(input);
    expect(input[0]!.name).toBe("b");
  });
});
