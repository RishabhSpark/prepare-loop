import { describe, expect, it } from "vitest";
import { safeNextPath } from "./safe-next";

describe("safeNextPath", () => {
  it("keeps same-site paths", () => {
    expect(safeNextPath("/cli/authorize?code=WDJB-MJHT")).toBe("/cli/authorize?code=WDJB-MJHT");
  });
  it("refuses anything that could leave the site", () => {
    for (const bad of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "cli",
      "",
      undefined,
      ["/x"],
    ])
      expect(safeNextPath(bad)).toBe("/today");
  });
});
