import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OPERATIONS, type Operation } from "../../src/api/contract";
import { ANSWERS } from "../../src/api/server/test-helpers";
import { openTestDb, type Db } from "../../src/db/client";
import { createApiToken } from "../../src/db/repos/api-tokens";
import { createApplication } from "../../src/db/repos/applications";
import { createCompany } from "../../src/db/repos/companies";
import { createInterview } from "../../src/db/repos/interviews";
import { ensureSystemLists } from "../../src/db/repos/lists";
import { ensureReleaseNotes } from "../../src/db/repos/release-notes";
import { createPattern } from "../../src/db/repos/patterns";
import { createProblem } from "../../src/db/repos/problems";
import { completeOnboarding } from "../../src/db/repos/settings";
import { createConcept } from "../../src/db/repos/sd-concepts";
import { createUser } from "../../src/db/test-helpers";
import { makeCli, startApi } from "./test-harness";

/** Splits a documented command line like a shell would (quotes, no expansion). */
function argv(line: string): string[] {
  const out: string[] = [];
  for (const m of line.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) out.push(m[1] ?? m[2] ?? m[3]!);
  return out;
}

/** Every command we show people or agents: contract examples and the SKILL.md task table. */
function documentedCommands(): string[] {
  const fromContract = OPERATIONS.flatMap((o) => (o as Operation).cli.examples ?? []);
  const skill = readFileSync(path.join(process.cwd(), "skills/prepare-loop/SKILL.md"), "utf8");
  const table = skill.slice(
    skill.indexOf("## Common tasks"),
    skill.indexOf("## Command reference"),
  );
  const fromSkill = [...table.matchAll(/\| `([a-z][^`]*)`/g)].map((m) => `prepareloop ${m[1]}`);
  return [...fromContract, ...fromSkill]
    .map((c) => c.replace(/\s*>\s*\S+$/, "")) // shell redirection isn't part of the command
    .filter((c) => !/\s@\S/.test(c)); // commands that read a local file
}

/** A small account that the documented examples talk about. */
async function world(db: Db) {
  await ensureSystemLists(db);
  await ensureReleaseNotes(db);
  const userId = await createUser(db, "examples@example.com");
  await completeOnboarding(db, userId, { ...ANSWERS, targetDate: null });
  const tp = await createPattern(db, userId, "Two Pointers");
  await createPattern(db, userId, "Arrays");
  await createPattern(db, userId, "Graphs");
  await createProblem(db, userId, {
    title: "Two Sum",
    url: "",
    difficulty: "easy",
    patternIds: [tp!.id],
  });
  await createConcept(db, userId, { name: "Caching", confidence: 2 });
  const stripe = await createCompany(db, userId, { name: "Stripe", tier: 1 });
  const app = await createApplication(
    db,
    userId,
    { companyId: stripe.id, role: "Backend Engineer", source: "referral", stage: "applied" },
    "2026-09-24",
  );
  await createInterview(db, userId, {
    applicationId: app.id,
    roundType: "dsa",
    scheduledDate: "2099-01-01",
  });
  return (await createApiToken(db, userId, { name: "examples", access: "write" })).token;
}

describe("documented commands", () => {
  let db: Db;
  let api: Awaited<ReturnType<typeof startApi>>;
  beforeEach(async () => {
    db = await openTestDb();
    api = await startApi(db);
  });
  afterEach(async () => {
    await api.close();
  });

  it("finds enough examples to be meaningful", () => {
    expect(documentedCommands().length).toBeGreaterThan(30);
  });

  it("every example and SKILL.md command runs successfully", async () => {
    const failures: string[] = [];
    for (const line of documentedCommands()) {
      // A fresh account for each, so examples don't depend on one another.
      const fresh = await openTestDb();
      const token = await world(fresh);
      const own = await startApi(fresh);
      const cli = makeCli({ PREPARELOOP_URL: own.url, PREPARELOOP_TOKEN: token });
      try {
        const [bin, ...args] = argv(line);
        expect(bin).toBe("prepareloop");
        const res = await cli(...args, "--json", "--yes");
        if (res.code !== 0)
          failures.push(`${line}\n    → ${JSON.stringify(res.json?.error ?? res.stderr)}`);
      } finally {
        cli.cleanup();
        await own.close();
      }
    }
    expect(failures, failures.join("\n")).toEqual([]);
  }, 120_000);
});
