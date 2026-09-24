import { describe, expect, it } from "vitest";
import { describeChange } from "./suggestion-text";

describe("describeChange", () => {
  it("describes creations and moves", () => {
    expect(
      describeChange({
        kind: "create_application",
        companyId: null,
        companyName: "Acme",
        role: "Backend Engineer",
        stage: "applied",
        source: "job_board",
        date: "2026-09-20",
      }),
    ).toBe("Create application: Acme (new company), Backend Engineer, Applied on 2026-09-20");
    expect(
      describeChange({
        kind: "update_stage",
        applicationId: "a",
        companyName: "Acme",
        role: "SWE",
        fromStage: "applied",
        toStage: "technical_screen",
        date: "2026-09-20",
      }),
    ).toBe("Move Acme — SWE from Applied to Technical screen");
  });
});
