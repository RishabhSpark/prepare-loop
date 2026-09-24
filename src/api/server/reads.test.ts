import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "@/db/client";
import { createApiToken } from "@/db/repos/api-tokens";
import { createProblem } from "@/db/repos/problems";
import { createUser } from "@/db/test-helpers";
import { seedUserData, type SeededIds } from "@/db/test-seed";
import { call, op } from "./test-helpers";

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("read operations", () => {
  let db: Db;
  let token: string;
  let ids: SeededIds;
  let userId: string;

  beforeEach(async () => {
    db = await openTestDb();
    userId = await createUser(db, "reader@example.com");
    ids = await seedUserData(db, userId);
    token = (await createApiToken(db, userId, { name: "t", access: "read" })).token;
  });

  it("finds problems by title, filters, and refuses to guess", async () => {
    const shown = await op<Any>(db, token, "problems.show", { problem: "two sum" });
    expect(shown.problem.id).toBe(ids.problemId);
    expect(shown.attempts.length).toBeGreaterThan(0);

    const inPattern = await op<Any[]>(db, token, "problems.list", { pattern: "dp" });
    expect(inPattern.map((p) => p.title)).toEqual(["Coin Change"]);
    expect(await op<Any[]>(db, token, "problems.list", { difficulty: "hard" })).toEqual([]);

    await createProblem(db, userId, {
      title: "Two Sum II",
      url: "",
      difficulty: "medium",
      patternIds: [],
    });
    const ambiguous = await call(db, "ops/problems.show", { token, body: { problem: "two" } });
    expect(ambiguous.json.error?.code).toBe("ambiguous");
    expect((ambiguous.json.error as Any).candidates).toHaveLength(2);
    const missing = await call(db, "ops/problems.show", { token, body: { problem: "graphs" } });
    expect(missing.json.error?.code).toBe("not_found");
  });

  it("shows an application with its history, interviews, offer and contacts", async () => {
    const a = await op<Any>(db, token, "applications.show", { application: "acme" });
    expect(a.application.id).toBe(ids.applicationId);
    expect(a.history.map((e: Any) => e.toStage)).toContain("applied");
    expect(a.interviews.map((i: Any) => i.id)).toEqual([ids.interviewId]);
    expect(a.offer).toMatchObject({ base: 100000, equityPerYear: 10000, annual: 110000 });
    expect(a.contacts.map((c: Any) => c.name)).toEqual(["Priya"]);
  });

  it("shows an interview with checklist, patterns and linked stories", async () => {
    const i = await op<Any>(db, token, "interviews.show", { interview: ids.interviewId });
    expect(i.checklist.map((c: Any) => c.text)).toEqual(["Redo graphs"]);
    expect(i.patterns.map((p: Any) => p.name)).toEqual(["Two Pointers"]);
    expect(i.stories.map((s: Any) => s.title)).toEqual(["Led migration"]);
    const story = await op<Any>(db, token, "stories.show", { story: "led migration" });
    expect(story.interviews.map((x: Any) => x.id)).toEqual([ids.interviewId]);
  });

  it("lists concepts by review need, the question bank, offers and companies", async () => {
    const concepts = await op<Any[]>(db, token, "concepts.list", { needsReview: true });
    expect(concepts[0].name).toBe("Caching");
    const questions = await op<Any[]>(db, token, "questions.list", { unpractised: true });
    expect(questions.length).toBeGreaterThan(10);
    expect(questions.every((q) => q.practised === 0)).toBe(true);
    expect(questions.filter((q) => q.custom).map((q) => q.name)).toEqual([
      "Design a coupon system",
    ]);
    const companies = await op<Any[]>(db, token, "companies.list");
    expect(companies).toEqual([
      expect.objectContaining({ name: "Acme", applicationCount: 1 }),
      expect.objectContaining({ name: "Initech", applicationCount: 0 }),
    ]);
  });

  it("resolves friendly dates and summarises the week", async () => {
    const plan = await op<Any>(db, token, "plan.show", { date: "today" });
    expect(plan.items).toBeDefined();
    const past = await op<Any>(db, token, "plan.show", { date: "1990-01-01" });
    expect(past).toBeNull();
    const bad = await call(db, "ops/plan.show", { token, body: { date: "someday" } });
    expect(bad.json.error?.code).toBe("invalid_input");
    const week = await op<Any>(db, token, "weekly.show", { week: "2026-09-24" });
    expect(week.weekStart).toBe("2026-09-21");
    expect(week.reflection.wentWell).toBe("Consistent");
    const stats = await op<Any>(db, token, "stats");
    expect(stats.problems.total).toBe(2);
  });

  it("searches across everything", async () => {
    const hits = await op<Any[]>(db, token, "search", { text: "acme" });
    expect(new Set(hits.map((h) => h.type))).toEqual(
      new Set(["company", "application", "interview", "contact"]),
    );
  });

  it("never reveals who owns a list", async () => {
    const lists = await op<Any[]>(db, token, "lists.browse");
    expect(lists.length).toBeGreaterThan(0);
    for (const l of lists) expect(l).not.toHaveProperty("userId");
    expect(lists.find((l) => l.id === ids.listId)).toMatchObject({ mine: true, builtIn: false });
  });
});
