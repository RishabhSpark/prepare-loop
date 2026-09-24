import { describe, expect, it } from "vitest";
import { problemFiltersFromSearchParams, problemFromForm } from "./problem-form";

describe("problemFromForm", () => {
  it("collects all selected patterns", () => {
    const fd = new FormData();
    fd.set("title", " Two Sum ");
    fd.set("difficulty", "easy");
    fd.append("patternIds", "a");
    fd.append("patternIds", "b");
    expect(problemFromForm(fd)).toEqual({
      title: "Two Sum",
      url: "",
      difficulty: "easy",
      patternIds: ["a", "b"],
      keyIdeaNotes: "",
    });
  });
});

describe("problemFiltersFromSearchParams", () => {
  it("keeps valid filters", () => {
    expect(
      problemFiltersFromSearchParams({
        pattern: "p1",
        difficulty: "hard",
        status: "revising",
        q: "sum",
      }),
    ).toEqual({ patternId: "p1", difficulty: "hard", status: "revising", search: "sum" });
  });

  it("drops invalid, empty or repeated values", () => {
    expect(
      problemFiltersFromSearchParams({
        difficulty: "insane",
        status: ["backlog", "mastered"],
        q: "",
      }),
    ).toEqual({
      patternId: undefined,
      difficulty: undefined,
      status: undefined,
      search: undefined,
    });
  });
});
