import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OPERATIONS } from "../../src/api/contract";
import { openTestDb, type Db } from "../../src/db/client";
import { createApiToken } from "../../src/db/repos/api-tokens";
import { createProblem } from "../../src/db/repos/problems";
import { ensureReleaseNotes } from "../../src/db/repos/release-notes";
import { createUser } from "../../src/db/test-helpers";
import { seedUserData } from "../../src/db/test-seed";
import { makeCli, startApi, type Cli } from "./test-harness";

/** Arguments that make each read command find the seeded data. */
const ARGS: Record<string, string[]> = {
  "problems.show": ["two sum"],
  "attempts.list": ["two sum"],
  "lists.show": ["my drills"],
  "concepts.show": ["caching"],
  "applications.show": ["acme"],
  "companies.show": ["acme"],
  "interviews.show": ["acme"],
  "stories.show": ["led migration"],
  "plan.show": ["today"],
  search: ["acme"],
};

describe("read commands", () => {
  let db: Db;
  let api: Awaited<ReturnType<typeof startApi>>;
  let cli: Cli;
  let userId: string;

  beforeEach(async () => {
    db = await openTestDb();
    userId = await createUser(db, "reader@example.com");
    await seedUserData(db, userId);
    await ensureReleaseNotes(db);
    const { token } = await createApiToken(db, userId, { name: "t", access: "read" });
    api = await startApi(db);
    cli = makeCli({ PREPARELOOP_URL: api.url, PREPARELOOP_TOKEN: token });
  });
  afterEach(async () => {
    cli.cleanup();
    await api.close();
  });

  it("every read command prints readable output and valid JSON", async () => {
    for (const op of OPERATIONS.filter((o) => o.access === "read" && o.name !== "auth.logout")) {
      const args = [...op.cli.command, ...(ARGS[op.name] ?? [])];
      const human = await cli(...args);
      expect(human.code, `${args.join(" ")}: ${human.stderr}`).toBe(0);
      expect(human.stdout.trim().length, args.join(" ")).toBeGreaterThan(0);
      const json = await cli(...args, "--json");
      expect(json.json?.ok, args.join(" ")).toBe(true);
    }
  });

  it("shows candidates instead of guessing", async () => {
    await createProblem(db, userId, {
      title: "Two Sum II",
      url: "",
      difficulty: "medium",
      patternIds: [],
    });
    const res = await cli("problems", "show", "two");
    expect(res.code).toBe(2);
    expect(res.stderr).toContain("Two Sum II");
    const json = await cli("problems", "show", "two", "--json");
    expect(json.json.error.code).toBe("ambiguous");
    expect(json.json.error.candidates).toHaveLength(2);
  });

  it("passes flags through with the right types", async () => {
    const res = await cli("problems", "list", "--difficulty", "medium", "--json");
    expect(res.json.data.map((p: { title: string }) => p.title)).toEqual(["Coin Change"]);
    const bad = await cli("problems", "list", "--difficulty", "impossible");
    expect(bad.code).toBe(2);
    const concepts = await cli("concepts", "list", "--needs-review", "--json");
    expect(concepts.json.data[0].name).toBe("Caching");
  });
});
