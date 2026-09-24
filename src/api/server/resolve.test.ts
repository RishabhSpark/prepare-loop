import { describe, expect, it } from "vitest";
import { pickOne } from "./resolve";

const items = [
  { id: "1", title: "Two Sum" },
  { id: "2", title: "Two Sum II" },
  { id: "3", title: "Coin Change" },
];
const opts = {
  id: (i: (typeof items)[number]) => i.id,
  names: (i: (typeof items)[number]) => [i.title],
  describe: (i: (typeof items)[number]) => ({ title: i.title }),
};

describe("pickOne", () => {
  it("prefers an id, then an exact name, then a unique partial match", () => {
    expect(pickOne(items, "3", "problem", opts).id).toBe("3");
    expect(pickOne(items, "two sum", "problem", opts).id).toBe("1");
    expect(pickOne(items, "coin", "problem", opts).id).toBe("3");
  });
  it("refuses to guess", () => {
    expect(() => pickOne(items, "two", "problem", opts)).toThrow(/matches 2 problems/);
    expect(() => pickOne(items, "graph", "problem", opts)).toThrow(/No problem matches/);
  });
});
