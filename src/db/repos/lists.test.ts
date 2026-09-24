import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { problemListItems, problemLists, problems } from "../schema";
import { createUser } from "../test-helpers";
import { NotFoundError } from "./errors";
import {
  addListItemToBank,
  browseLists,
  ensureSystemLists,
  followList,
  followedLists,
  getListDetail,
  problemIdsInList,
  systemListId,
  unfollowList,
} from "./lists";
import { listPatterns } from "./patterns";
import { createProblem, listProblems } from "./problems";

describe("problem lists", () => {
  let db: Db;
  let alice: string;
  let bob: string;
  let blind75: string;
  let neetcode150: string;

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
    await ensureSystemLists(db);
    blind75 = (await systemListId(db, "blind75"))!;
    neetcode150 = (await systemListId(db, "neetcode150"))!;
  });

  async function setStatus(userId: string, title: string, status: "revising" | "mastered") {
    const p = (await listProblems(db, userId, { search: title })).find((x) => x.title === title)!;
    await db.update(problems).set({ status }).where(eq(problems.id, p.id));
  }

  async function privateList(ownerId: string) {
    const list = (
      await db
        .insert(problemLists)
        .values({ userId: ownerId, title: "Alice's drills", visibility: "private" })
        .returning()
    )[0];
    await db.insert(problemListItems).values([
      { listId: list.id, position: 0, title: "Two Sum", url: null, difficulty: "easy" },
      {
        listId: list.id,
        position: 1,
        title: "Custom Puzzle",
        url: null,
        difficulty: "hard",
        topic: "Puzzles",
      },
    ]);
    return list.id;
  }

  it("seeds the built-in lists once and keeps them in step", async () => {
    await ensureSystemLists(db);
    const lists = await browseLists(db, alice);
    expect(lists.map((l) => [l.title, l.itemCount, l.ownerName])).toEqual([
      ["NeetCode 150", 150, null],
      ["Blind 75", 75, null],
    ]);
    // A drifted item is restored on the next run.
    await db.delete(problemListItems).where(eq(problemListItems.listId, blind75));
    await ensureSystemLists(db);
    expect((await getListDetail(db, alice, blind75)).items).toHaveLength(75);
  });

  it("follows a list: adds missing questions as backlog with topics, once", async () => {
    await createProblem(db, alice, { title: "two sum", url: "", difficulty: "easy" });
    expect(await followList(db, alice, blind75)).toEqual({ added: 74, alreadyHad: 1 });
    expect(await followList(db, alice, blind75)).toEqual({ added: 0, alreadyHad: 75 });
    expect(await listProblems(db, alice)).toHaveLength(75);
    expect((await listPatterns(db, alice)).length).toBeGreaterThan(10);
    expect(await listProblems(db, bob)).toHaveLength(0);
  });

  it("tracks progress per list over one shared bank", async () => {
    await followList(db, alice, blind75);
    expect(await followList(db, alice, neetcode150)).toEqual({ added: 75, alreadyHad: 75 });
    await setStatus(alice, "Two Sum", "mastered");
    await setStatus(alice, "Valid Sudoku", "revising"); // NeetCode 150 only

    const followed = await followedLists(db, alice);
    expect(followed.map((l) => [l.title, l.progress])).toEqual([
      ["Blind 75", { total: 75, completed: 1, mastered: 1, inBank: 75 }],
      ["NeetCode 150", { total: 150, completed: 2, mastered: 1, inBank: 150 }],
    ]);
    const detail = await getListDetail(db, alice, blind75);
    expect(detail.list.following).toBe(true);
    expect(detail.items.find((i) => i.title === "Two Sum")?.problem?.status).toBe("mastered");
    expect(await problemIdsInList(db, alice, blind75)).toHaveLength(75);
  });

  it("unfollowing keeps problems", async () => {
    await followList(db, alice, blind75);
    await unfollowList(db, alice, blind75);
    expect(await followedLists(db, alice)).toEqual([]);
    expect(await listProblems(db, alice)).toHaveLength(75);
    expect((await getListDetail(db, alice, blind75)).list.following).toBe(false);
  });

  it("adds a single question without following", async () => {
    const item = (await getListDetail(db, alice, blind75)).items[2];
    const first = await addListItemToBank(db, alice, item.id);
    expect(first.added).toBe(true);
    expect(await addListItemToBank(db, alice, item.id)).toEqual({
      problemId: first.problemId,
      added: false,
    });
    expect(await followedLists(db, alice)).toEqual([]);
    expect((await getListDetail(db, alice, blind75)).progress.inBank).toBe(1);
  });

  it("keeps private lists invisible to other users", async () => {
    const listId = await privateList(alice);
    expect((await browseLists(db, alice)).map((l) => l.title)).toContain("Alice's drills");
    expect((await browseLists(db, bob)).map((l) => l.title)).not.toContain("Alice's drills");
    await expect(getListDetail(db, bob, listId)).rejects.toThrow(NotFoundError);
    await expect(followList(db, bob, listId)).rejects.toThrow(NotFoundError);
    const item = (await getListDetail(db, alice, listId)).items[1];
    await expect(addListItemToBank(db, bob, item.id)).rejects.toThrow(NotFoundError);
    expect(await problemIdsInList(db, bob, listId)).toEqual([]);
    expect(await listProblems(db, bob)).toHaveLength(0);

    // The owner can follow; a follow of a list that later goes private disappears.
    await followList(db, bob, blind75);
    await db
      .update(problemLists)
      .set({ visibility: "private", userId: alice })
      .where(eq(problemLists.id, blind75));
    expect(await followedLists(db, bob)).toEqual([]);
    expect(await listProblems(db, bob)).toHaveLength(75);
  });

  it("counts followers", async () => {
    await followList(db, alice, blind75);
    await followList(db, bob, blind75);
    const b = (await browseLists(db, bob)).find((l) => l.id === blind75)!;
    expect([b.followerCount, b.following]).toEqual([2, true]);
  });

  it("NeetCode 150 alone gives 18 topics; Blind 75 after it adds nothing", async () => {
    expect(await followList(db, alice, neetcode150)).toEqual({ added: 150, alreadyHad: 0 });
    expect(await listPatterns(db, alice)).toHaveLength(18);
    expect((await followList(db, alice, blind75)).added).toBe(0);
  });

  it("filters my bank by a built-in list (static ?list= filter)", async () => {
    await followList(db, alice, blind75);
    await followList(db, alice, neetcode150);
    await createProblem(db, alice, { title: "My own problem", url: "", difficulty: "easy" });
    expect(await listProblems(db, alice, {})).toHaveLength(151);
    expect(await listProblems(db, alice, { listId: "blind75" })).toHaveLength(75);
    expect(await listProblems(db, alice, { listId: "neetcode150" })).toHaveLength(150);
  });
});
