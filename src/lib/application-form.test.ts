import { describe, expect, it } from "vitest";
import { NEW_COMPANY, applicationFromForm } from "./application-form";

function form(values: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

describe("applicationFromForm", () => {
  const base = { role: "SWE", source: "referral", stage: "applied", appliedDate: "", notes: "x" };

  it("reads an application for an existing company", () => {
    expect(applicationFromForm(form({ ...base, companyId: "c1" }))).toEqual({
      input: {
        companyId: "c1",
        role: "SWE",
        source: "referral",
        stage: "applied",
        appliedDate: "",
        nextFollowUpDate: "",
        jobUrl: "",
        notes: "x",
      },
    });
  });

  it("reads a new company when chosen", () => {
    const result = applicationFromForm(
      form({ ...base, companyId: NEW_COMPANY, newCompanyName: " Globex ", newCompanyTier: "1" }),
    );
    expect(result.input.companyId).toBe("");
    expect(result.newCompany).toEqual({ name: "Globex", tier: 1 });
  });
});
