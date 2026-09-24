import { describe, expect, it } from "vitest";
import { isMonth, monthGrid, monthOf, shiftMonth } from "./calendar";

describe("calendar", () => {
  it("parses and shifts months", () => {
    expect(monthOf("2026-09-24")).toBe("2026-09");
    expect(isMonth("2026-09")).toBe(true);
    expect(isMonth("2026-13")).toBe(false);
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-09", 0)).toBe("2026-09");
  });

  it("builds Monday-first weeks covering the month", () => {
    const weeks = monthGrid("2026-09"); // Sept 1 2026 is a Tuesday
    expect(weeks[0]).toEqual([
      "2026-08-31",
      "2026-09-01",
      "2026-09-02",
      "2026-09-03",
      "2026-09-04",
      "2026-09-05",
      "2026-09-06",
    ]);
    expect(weeks.at(-1)?.at(-1)).toBe("2026-10-04");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks).toHaveLength(5);
  });

  it("handles a month starting on Monday", () => {
    const weeks = monthGrid("2026-06"); // June 1 2026 is a Monday
    expect(weeks[0]![0]).toBe("2026-06-01");
    expect(weeks.at(-1)?.at(-1)).toBe("2026-07-05");
  });
});
