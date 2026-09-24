import { describe, expect, it } from "vitest";
import { conceptFromForm } from "./sd-form";

describe("conceptFromForm", () => {
  it("splits resource links by line", () => {
    const fd = new FormData();
    fd.set("name", "Caching");
    fd.set("category", "caching");
    fd.set("confidence", "3");
    fd.set("resourceLinks", "https://a.example\r\nhttps://b.example\n");
    expect(conceptFromForm(fd)).toEqual({
      name: "Caching",
      category: "caching",
      confidence: 3,
      notes: "",
      resourceLinks: ["https://a.example", "https://b.example"],
    });
  });

  it("makes a missing confidence invalid rather than defaulting it", () => {
    expect(Number.isNaN(conceptFromForm(new FormData()).confidence)).toBe(true);
  });
});
