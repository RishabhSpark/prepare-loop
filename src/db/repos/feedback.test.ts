import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { openTestDb } from "../client";
import { createUser } from "../test-helpers";
import {
  createFeedback,
  DAILY_FEEDBACK_LIMIT,
  listAllFeedback,
  listOwnFeedback,
  updateFeedback,
} from "./feedback";
import { NotFoundError, ValidationError } from "./errors";

const ctx = { appVersion: "1.0.0" };
const bug = {
  kind: "bug",
  title: "Broken page",
  description: "It crashes when I open it.",
} as const;

describe("createFeedback", () => {
  it("stores it open, with the version and page, trimmed", async () => {
    const db = await openTestDb();
    const alice = await createUser(db);
    const f = await createFeedback(
      db,
      alice,
      { ...bug, title: "  Broken page  ", page: " /dsa " },
      ctx,
    );
    expect(f).toMatchObject({
      userId: alice,
      kind: "bug",
      title: "Broken page",
      body: bug.description,
      status: "open",
      adminNote: "",
      appVersion: "1.0.0",
      page: "/dsa",
    });
  });

  it("rejects a bad kind, a short title and a short description", async () => {
    const db = await openTestDb();
    const alice = await createUser(db);
    await expect(createFeedback(db, alice, { ...bug, kind: "rant" as never }, ctx)).rejects.toThrow(
      ZodError,
    );
    await expect(createFeedback(db, alice, { ...bug, title: "ab" }, ctx)).rejects.toThrow(
      /short title/,
    );
    await expect(
      createFeedback(db, alice, { ...bug, description: "too short" }, ctx),
    ).rejects.toThrow(/few details/);
    expect(await listOwnFeedback(db, alice)).toHaveLength(0);
  });

  it("caps how many one person can send in a day, without affecting anyone else", async () => {
    const db = await openTestDb();
    const alice = await createUser(db);
    const bob = await createUser(db);
    const start = new Date("2026-11-01T10:00:00Z");
    for (let i = 0; i < DAILY_FEEDBACK_LIMIT; i++) {
      await createFeedback(db, alice, bug, { ...ctx, now: start });
    }
    await expect(createFeedback(db, alice, bug, { ...ctx, now: start })).rejects.toThrow(
      ValidationError,
    );
    await expect(createFeedback(db, bob, bug, { ...ctx, now: start })).resolves.toBeDefined();
  });
});

describe("reading feedback", () => {
  it("shows people only their own, newest first, filtered by kind", async () => {
    const db = await openTestDb();
    const alice = await createUser(db);
    const bob = await createUser(db);
    await createFeedback(db, alice, bug, ctx);
    await createFeedback(db, alice, { ...bug, kind: "feature", title: "Dark theme please" }, ctx);
    await createFeedback(db, bob, { ...bug, title: "Bob's bug" }, ctx);

    const mine = await listOwnFeedback(db, alice);
    expect(mine.map((f) => f.title)).toEqual(["Dark theme please", "Broken page"]);
    expect((await listOwnFeedback(db, alice, "bug")).map((f) => f.title)).toEqual(["Broken page"]);
    expect((await listOwnFeedback(db, bob)).map((f) => f.title)).toEqual(["Bob's bug"]);
  });
});

describe("answering feedback (operators)", () => {
  it("lists everyone's with the author, filterable, and updates status and reply", async () => {
    const db = await openTestDb();
    const alice = await createUser(db, "alice@example.com");
    const bob = await createUser(db, "bob@example.com");
    const a = await createFeedback(db, alice, bug, ctx);
    await createFeedback(db, bob, { ...bug, kind: "feature", title: "Bob's idea" }, ctx);

    const all = await listAllFeedback(db);
    expect(all.map((f) => f.authorEmail).sort()).toEqual(["alice@example.com", "bob@example.com"]);
    expect((await listAllFeedback(db, { kind: "feature" })).map((f) => f.title)).toEqual([
      "Bob's idea",
    ]);

    await updateFeedback(db, a.id, { status: "planned", adminNote: "  Fixing it next week.  " });
    const [mine] = await listOwnFeedback(db, alice);
    expect(mine).toMatchObject({ status: "planned", adminNote: "Fixing it next week." });
    expect(await listAllFeedback(db, { status: "planned" })).toHaveLength(1);
  });

  it("rejects an unknown status or id", async () => {
    const db = await openTestDb();
    const alice = await createUser(db);
    const f = await createFeedback(db, alice, bug, ctx);
    await expect(updateFeedback(db, f.id, { status: "wontfix" as never })).rejects.toThrow(
      ZodError,
    );
    await expect(updateFeedback(db, "missing", { status: "done" })).rejects.toThrow(NotFoundError);
  });
});
