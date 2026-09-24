import { describe, expect, it } from "vitest";
import { interviewFromForm } from "./interview-form";

describe("interviewFromForm", () => {
  it("reads fields with defaults", () => {
    const fd = new FormData();
    fd.set("applicationId", "a1");
    fd.set("roundType", "dsa");
    fd.set("scheduledDate", "2026-09-26");
    fd.set("scheduledTime", "");
    fd.set("durationMinutes", "45");
    fd.append("patternIds", "p1");
    expect(interviewFromForm(fd)).toEqual({
      applicationId: "a1",
      roundType: "dsa",
      scheduledDate: "2026-09-26",
      scheduledTime: "",
      durationMinutes: 45,
      outcome: "pending",
      feedbackNotes: "",
      patternIds: ["p1"],
    });
  });
});
