import { describe, expect, it } from "vitest";
import { isAdminEmail } from "./admin";

describe("isAdminEmail", () => {
  const list = "Owner@Example.com, second@example.com ,, ";

  it("matches listed addresses ignoring case and spaces", () => {
    expect(isAdminEmail("owner@example.com", list)).toBe(true);
    expect(isAdminEmail(" SECOND@example.com ", list)).toBe(true);
  });

  it("rejects anyone else", () => {
    expect(isAdminEmail("other@example.com", list)).toBe(false);
    expect(isAdminEmail("owner@example.com.evil.com", list)).toBe(false);
  });

  it("is off when nothing is configured or the user has no email", () => {
    expect(isAdminEmail("owner@example.com", undefined)).toBe(false);
    expect(isAdminEmail("owner@example.com", "")).toBe(false);
    expect(isAdminEmail(null, list)).toBe(false);
    expect(isAdminEmail("", ",")).toBe(false);
  });
});
