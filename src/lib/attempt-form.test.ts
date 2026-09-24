import { describe, expect, it } from "vitest";
import { attemptFromForm } from "./attempt-form";

describe("attemptFromForm", () => {
  it("reads fields, treating blank minutes as unknown", () => {
    const fd = new FormData();
    fd.set("date", "2026-09-24");
    fd.set("result", "hints");
    fd.set("minutes", "");
    fd.set("notes", "needed the two-heap trick");
    expect(attemptFromForm(fd)).toEqual({
      date: "2026-09-24",
      result: "hints",
      minutes: null,
      notes: "needed the two-heap trick",
    });
  });

  it("parses minutes", () => {
    const fd = new FormData();
    fd.set("minutes", "25");
    expect(attemptFromForm(fd).minutes).toBe(25);
  });
});
