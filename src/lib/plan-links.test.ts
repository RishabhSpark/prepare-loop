import { describe, expect, it } from "vitest";
import { PLAN_TASK_KINDS } from "@/core/planner";
import { taskLink } from "./plan-links";

describe("taskLink", () => {
  it("links every task kind to its action", () => {
    for (const kind of PLAN_TASK_KINDS) expect(taskLink(kind, "x").href).toMatch(/^\//);
    expect(taskLink("revision", "p1")).toEqual({ href: "/dsa/p1", label: "Log attempt" });
    expect(taskLink("follow_up", "a1").href).toBe("/applications/a1");
    expect(taskLink("interview_prep", "i1").href).toBe("/interviews/i1");
  });
});
