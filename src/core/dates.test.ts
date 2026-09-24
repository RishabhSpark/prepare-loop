import { describe, expect, it } from "vitest";
import {
  addDays,
  diffDays,
  isISODate,
  isValidTimeZone,
  resolveDate,
  todayFor,
  weekdayOf,
} from "./dates";

describe("isISODate", () => {
  it("accepts real calendar dates", () => {
    expect(isISODate("2026-09-24")).toBe(true);
    expect(isISODate("2028-02-29")).toBe(true);
  });

  it("rejects malformed or impossible dates", () => {
    expect(isISODate("2026-9-24")).toBe(false);
    expect(isISODate("2026-02-30")).toBe(false);
    expect(isISODate("2027-02-29")).toBe(false);
    expect(isISODate("")).toBe(false);
    expect(isISODate("2026-09-24T00:00:00Z")).toBe(false);
  });
});

describe("todayFor", () => {
  const instant = new Date("2026-09-24T22:30:00Z");

  it("returns the date in the given time zone", () => {
    expect(todayFor("UTC", instant)).toBe("2026-09-24");
    expect(todayFor("Asia/Kolkata", instant)).toBe("2026-09-25");
    expect(todayFor("America/Los_Angeles", instant)).toBe("2026-09-24");
  });

  it("handles a zone behind UTC crossing midnight", () => {
    expect(todayFor("America/New_York", new Date("2026-09-25T02:00:00Z"))).toBe("2026-09-24");
  });
});

describe("addDays / diffDays", () => {
  it("adds across month and year boundaries", () => {
    expect(addDays("2026-09-30", 1)).toBe("2026-10-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("is unaffected by daylight saving transitions", () => {
    expect(addDays("2026-03-08", 1)).toBe("2026-03-09");
    expect(diffDays("2026-03-07", "2026-03-09")).toBe(2);
  });

  it("measures signed whole days", () => {
    expect(diffDays("2026-09-24", "2026-10-24")).toBe(30);
    expect(diffDays("2026-09-24", "2026-09-24")).toBe(0);
    expect(diffDays("2026-09-24", "2026-09-20")).toBe(-4);
  });

  it("throws on invalid input", () => {
    expect(() => addDays("nope", 1)).toThrow();
  });
});

describe("weekdayOf", () => {
  it("returns 0 for Sunday through 6 for Saturday", () => {
    expect(weekdayOf("2026-09-27")).toBe(0);
    expect(weekdayOf("2026-09-24")).toBe(4);
    expect(weekdayOf("2026-09-26")).toBe(6);
  });
});

describe("isValidTimeZone", () => {
  it("recognises IANA zones", () => {
    expect(isValidTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidTimeZone("Not/AZone")).toBe(false);
  });
});

describe("resolveDate", () => {
  const today = "2026-09-24"; // a Thursday
  it("understands words, weekdays, offsets and ISO dates", () => {
    expect(resolveDate("today", today)).toBe("2026-09-24");
    expect(resolveDate("Tomorrow", today)).toBe("2026-09-25");
    expect(resolveDate("yesterday", today)).toBe("2026-09-23");
    expect(resolveDate("fri", today)).toBe("2026-09-25");
    expect(resolveDate("thu", today)).toBe("2026-10-01"); // the next Thursday, not today
    expect(resolveDate("mon", today)).toBe("2026-09-28");
    expect(resolveDate("+3d", today)).toBe("2026-09-27");
    expect(resolveDate("-1w", today)).toBe("2026-09-17");
    expect(resolveDate("2026-12-01", today)).toBe("2026-12-01");
  });
  it("rejects anything else", () => {
    for (const bad of ["2026-02-30", "next week", "3d", ""])
      expect(resolveDate(bad, today)).toBeNull();
  });
});
