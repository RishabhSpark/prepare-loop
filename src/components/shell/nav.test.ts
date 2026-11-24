import { describe, expect, it } from "vitest";
import { NAV_ITEMS, hrefForShortcut, isActive } from "./nav";

describe("navigation", () => {
  it("gives every page a unique shortcut key", () => {
    const keys = NAV_ITEMS.map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(hrefForShortcut("t")).toBe("/today");
    expect(hrefForShortcut("d")).toBe("/dsa");
    expect(hrefForShortcut("A")).toBe("/applications");
    expect(hrefForShortcut("?")).toBeNull();
  });

  it("marks the active section", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/dsa/123", "/dsa")).toBe(true);
    expect(isActive("/dsa", "/")).toBe(false);
    expect(isActive("/dsa-other", "/dsa")).toBe(false);
  });
});
