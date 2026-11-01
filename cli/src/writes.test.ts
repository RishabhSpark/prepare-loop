import { writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../../src/db/client";
import { createApiToken } from "../../src/db/repos/api-tokens";
import { completeOnboarding } from "../../src/db/repos/settings";
import { createUser } from "../../src/db/test-helpers";
import { ANSWERS } from "../../src/api/server/test-helpers";
import { makeCli, startApi, type Cli } from "./test-harness";

describe("write commands, the way an agent would use them", () => {
  let db: Db;
  let api: Awaited<ReturnType<typeof startApi>>;
  let cli: Cli;

  beforeEach(async () => {
    db = await openTestDb();
    const userId = await createUser(db, "writer@example.com");
    await completeOnboarding(db, userId, ANSWERS);
    const { token } = await createApiToken(db, userId, { name: "t", access: "write" });
    api = await startApi(db);
    cli = makeCli({ PREPARELOOP_URL: api.url, PREPARELOOP_TOKEN: token });
  });
  afterEach(async () => {
    cli.cleanup();
    await api.close();
  });

  const ok = async (...args: string[]) => {
    const res = await cli(...args, "--json");
    expect(res.json?.ok, `${args.join(" ")}: ${JSON.stringify(res.json?.error)}`).toBe(true);
    return res.json.data;
  };

  it("DSA: patterns, problems, attempts and the revision schedule", async () => {
    await ok("patterns", "add", "Two Pointers");
    await ok("problems", "add", "Two Sum", "--difficulty", "easy", "--patterns", "two pointers");
    const logged = await ok("attempt", "two sum", "clean", "--minutes", "12");
    expect(logged.nextReviewDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(logged.message).toContain("Next review on");
    const shown = await ok("problems", "show", "two sum");
    expect(shown.problem.patterns.map((p: { name: string }) => p.name)).toEqual(["Two Pointers"]);
    await ok("problems", "update", "two sum", "--difficulty", "medium");
    expect((await ok("problems", "show", "two sum")).problem.difficulty).toBe("medium");
    const human = await cli("attempt", "two sum", "hints");
    expect(human.stdout).toMatch(/Logged Two Sum\. Next review on/);
  });

  it("job search: application with a new company, interview, follow-up, story, offer", async () => {
    const added = await ok(
      "applications",
      "add",
      "Stripe",
      "Backend Engineer",
      "--source",
      "referral",
    );
    expect(added.companyCreated).toBe(true);
    await ok("applications", "move", "stripe", "onsite");
    await ok("applications", "follow-up", "stripe", "--on", "+7d");
    const app = await ok("applications", "show", "stripe");
    expect(app.application.stage).toBe("onsite");
    expect(app.application.nextFollowUpDate).not.toBeNull();

    await ok(
      "interviews",
      "add",
      "stripe",
      "--round",
      "system_design",
      "--date",
      "tomorrow",
      "--time",
      "14:00",
    );
    await ok("interviews", "checklist", "add", "stripe", "Review sharding");
    await ok(
      "stories",
      "add",
      "Led the billing migration",
      "--result",
      "Zero downtime",
      "--tags",
      "leadership",
    );
    await ok("interviews", "stories", "stripe", "billing migration");
    const interview = await ok("interviews", "show", "stripe");
    expect(interview.checklist.map((c: { text: string }) => c.text)).toEqual(["Review sharding"]);
    expect(interview.stories.map((s: { title: string }) => s.title)).toEqual([
      "Led the billing migration",
    ]);

    await ok(
      "offers",
      "add",
      "stripe",
      "--currency",
      "usd",
      "--base",
      "200000",
      "--equity",
      "400000",
      "--vesting-years",
      "4",
    );
    const [offer] = await ok("offers", "list");
    expect(offer).toMatchObject({ currency: "USD", annual: 300000 });

    // A second application at the same company reuses it.
    const second = await ok(
      "applications",
      "add",
      "stripe",
      "Staff Engineer",
      "--stage",
      "wishlist",
    );
    expect(second.companyCreated).toBe(false);
  });

  it("destructive commands need --yes, then work", async () => {
    await ok("problems", "add", "Coin Change", "--difficulty", "medium");
    const refused = await cli("problems", "delete", "coin change", "--json");
    expect(refused.code).toBe(2);
    expect(refused.json.error.code).toBe("confirmation_required");
    await ok("problems", "delete", "coin change", "--yes");
    expect(await ok("problems", "list")).toEqual([]);
  });

  it("system design: concepts, practice and your own questions", async () => {
    await ok("concepts", "add", "Consistent hashing", "--confidence", "2", "--category", "Storage");
    await ok("concepts", "review", "consistent", "--confidence", "4");
    expect((await ok("concepts", "show", "consistent")).concept.confidence).toBe(4);
    await ok(
      "questions",
      "add",
      "Design a coupon system",
      "--difficulty",
      "medium",
      "--category",
      "Commerce",
    );
    await ok(
      "practice",
      "log",
      "Design a coupon system",
      "--rating",
      "3",
      "--missed",
      "idempotency",
    );
    const bank = await ok("questions", "list", "--category", "commerce");
    expect(bank).toContainEqual(
      expect.objectContaining({ name: "Design a coupon system", custom: true, practised: 1 }),
    );
  });

  it("settings, weekly reflection, plan and a backup round trip", async () => {
    const s = await ok(
      "settings",
      "set",
      "--daily-new-problem-goal",
      "4",
      "--task-durations",
      '{"revision":25}',
    );
    expect(s.settings.dailyNewProblemGoal).toBe(4);
    expect(s.settings.taskDurations.revision).toBe(25);
    await ok("weekly", "reflect", "--went-well", "Consistent mornings");
    expect((await ok("weekly")).reflection.wentWell).toBe("Consistent mornings");
    await ok("plan", "regenerate", "--budget", "90");

    await ok("companies", "add", "Acme", "--tier", "1");
    const exported = await cli("backup", "export");
    const file = path.join(cli.dir, "backup.json");
    writeFileSync(file, exported.stdout);
    await ok("companies", "delete", "acme", "--yes");
    const restored = await ok("backup", "import", `@${file}`, "--yes");
    expect(restored.restored.companies).toBe(1);
    expect((await ok("companies", "list")).map((c: { name: string }) => c.name)).toEqual(["Acme"]);
  });
});
