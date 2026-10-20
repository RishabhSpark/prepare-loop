import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { problemListItems, problemLists, problems } from "../schema";
import { createUser } from "../test-helpers";
import { NotFoundError, ValidationError } from "./errors";
import {
  activeBacklogCount,
  addListItem,
  addListItemToBank,
  addProblemsToList,
  copyList,
  createList,
  deleteList,
  filterableLists,
  moveListItem,
  myLists,
  removeListItem,
  updateList,
  browseLists,
  ensureSystemLists,
  followList,
  followedLists,
  getListDetail,
  problemIdsInList,
  systemListId,
  unfollowList,
} from "./lists";
import { createPattern, listPatterns } from "./patterns";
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

  it("only offers my own problems and followed lists' as new work", async () => {
    await followList(db, alice, blind75);
    await followList(db, alice, neetcode150);
    await createProblem(db, alice, { title: "My own problem", url: "", difficulty: "easy" });
    await setStatus(alice, "Two Sum", "mastered");
    await setStatus(alice, "Valid Sudoku", "revising"); // NeetCode 150 only
    expect(await activeBacklogCount(db, alice)).toBe(149);

    await unfollowList(db, alice, neetcode150);
    // Blind 75 (one done) plus my own; the NeetCode-only problems stay but aren't offered.
    expect(await activeBacklogCount(db, alice)).toBe(75);
    expect(await listProblems(db, alice)).toHaveLength(151);
    expect((await getListDetail(db, alice, neetcode150)).progress).toEqual({
      total: 150,
      completed: 2,
      mastered: 1,
      inBank: 150,
    });

    // Adding one question by hand makes it mine, whichever list it's on.
    const item = (await getListDetail(db, alice, neetcode150)).items.find(
      (i) => i.title === "Valid Sudoku",
    )!;
    expect((await addListItemToBank(db, alice, item.id)).added).toBe(false);
    await followList(db, alice, neetcode150);
    expect(await activeBacklogCount(db, alice)).toBe(149);
    await unfollowList(db, alice, blind75);
    expect(await activeBacklogCount(db, alice)).toBe(149); // all of Blind 75 is in NeetCode 150
  });

  it("keeps problems added by hand from an unfollowed list", async () => {
    const item = (await getListDetail(db, alice, blind75)).items[2];
    await addListItemToBank(db, alice, item.id);
    await followList(db, alice, blind75);
    await unfollowList(db, alice, blind75);
    expect(await activeBacklogCount(db, alice)).toBe(1);
    expect(await activeBacklogCount(db, bob)).toBe(0);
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

  it("filters my bank by a built-in list key or id", async () => {
    await followList(db, alice, blind75);
    await followList(db, alice, neetcode150);
    await createProblem(db, alice, { title: "My own problem", url: "", difficulty: "easy" });
    expect(await listProblems(db, alice, {})).toHaveLength(151);
    expect(await listProblems(db, alice, { listId: "blind75" })).toHaveLength(75);
    expect(await listProblems(db, alice, { listId: "neetcode150" })).toHaveLength(150);
    expect(await listProblems(db, alice, { listId: blind75 })).toHaveLength(75);
    expect(await listProblems(db, alice, { listId: "nope" })).toEqual([]);
  });

  it("filters my bank by my own list, and offers only relevant lists", async () => {
    const mine = await createList(db, alice, { title: "Mine" });
    await addListItem(db, alice, mine.id, {
      title: "Two Sum",
      url: "",
      difficulty: "easy",
    });
    await createProblem(db, alice, { title: "two sum", url: "", difficulty: "easy" });
    await createProblem(db, alice, { title: "Other", url: "", difficulty: "easy" });
    expect((await listProblems(db, alice, { listId: mine.id })).map((p) => p.title)).toEqual([
      "two sum",
    ]);
    // Bob can't filter by Alice's private list.
    expect(await listProblems(db, bob, { listId: mine.id })).toEqual([]);

    const pub = await createList(db, bob, { title: "Bob's public", visibility: "public" });
    const unfollowed = await createList(db, bob, { title: "Bob's other", visibility: "public" });
    await followList(db, alice, pub.id);
    expect((await filterableLists(db, alice)).map((l) => l.title)).toEqual([
      "NeetCode 150",
      "Blind 75",
      "Mine",
      "Bob's public",
    ]);
    expect((await filterableLists(db, alice)).map((l) => l.id)).not.toContain(unfollowed.id);
  });

  describe("my own lists", () => {
    const q = (title: string, slug?: string) => ({
      title,
      url: slug ? `https://leetcode.com/problems/${slug}/` : "",
      difficulty: "medium" as const,
      topic: "Graphs",
    });
    const titles = async (userId: string, listId: string) =>
      (await getListDetail(db, userId, listId)).items.map((i) => i.title);

    it("creates private lists by default, edits and deletes them", async () => {
      const list = await createList(db, alice, { title: "  Graph drills ", description: "" });
      expect([list.title, list.visibility, list.userId]).toEqual([
        "Graph drills",
        "private",
        alice,
      ]);
      await updateList(db, alice, list.id, {
        title: "Graphs",
        description: "Hard ones",
        visibility: "public",
      });
      expect((await myLists(db, alice)).map((l) => [l.title, l.visibility])).toEqual([
        ["Graphs", "public"],
      ]);
      await expect(createList(db, alice, { title: " " })).rejects.toThrow();
      await deleteList(db, alice, list.id);
      expect(await myLists(db, alice)).toEqual([]);
    });

    it("adds new questions and rejects duplicates", async () => {
      const list = await createList(db, alice, { title: "Mine" });
      await addListItem(db, alice, list.id, q("Word Ladder", "word-ladder"));
      await addListItem(db, alice, list.id, q("Custom puzzle"));
      await expect(addListItem(db, alice, list.id, q("WORD LADDER"))).rejects.toThrow(
        ValidationError,
      );
      await expect(addListItem(db, alice, list.id, q("Renamed", "word-ladder"))).rejects.toThrow(
        ValidationError,
      );
      await expect(
        addListItem(db, alice, list.id, { ...q("Bad link"), url: "javascript:alert(1)" }),
      ).rejects.toThrow();
      expect(await titles(alice, list.id)).toEqual(["Word Ladder", "Custom puzzle"]);
    });

    it("adds problems from my bank with their first pattern as topic", async () => {
      const graphs = await createPattern(db, alice, "Graphs");
      const a = await createProblem(db, alice, {
        title: "Clone Graph",
        url: "https://leetcode.com/problems/clone-graph/",
        difficulty: "medium",
        patternIds: [graphs.id],
      });
      const b = await createProblem(db, alice, { title: "Mine", url: "", difficulty: "hard" });
      const list = await createList(db, alice, { title: "Mine" });
      expect(await addProblemsToList(db, alice, list.id, [b.id, a.id, a.id])).toEqual({
        added: 2,
        skipped: 0,
      });
      expect(await addProblemsToList(db, alice, list.id, [a.id])).toEqual({ added: 0, skipped: 1 });
      const detail = await getListDetail(db, alice, list.id);
      expect(detail.items.map((i) => [i.title, i.topic, i.problem?.id])).toEqual([
        ["Mine", "", b.id],
        ["Clone Graph", "Graphs", a.id],
      ]);
      // Someone else's problem can't be added.
      const bobs = await createProblem(db, bob, { title: "Bob's", url: "", difficulty: "easy" });
      await expect(addProblemsToList(db, alice, list.id, [bobs.id])).rejects.toThrow(NotFoundError);
    });

    it("moves and removes items", async () => {
      const list = await createList(db, alice, { title: "Mine" });
      for (const t of ["A", "B", "C"]) await addListItem(db, alice, list.id, q(t));
      const [a, , c] = (await getListDetail(db, alice, list.id)).items;
      await moveListItem(db, alice, c.id, -1);
      expect(await titles(alice, list.id)).toEqual(["A", "C", "B"]);
      await moveListItem(db, alice, a.id, -5);
      await moveListItem(db, alice, a.id, 10);
      expect(await titles(alice, list.id)).toEqual(["C", "B", "A"]);
      await removeListItem(db, alice, c.id);
      expect(await titles(alice, list.id)).toEqual(["B", "A"]);
      await addListItem(db, alice, list.id, q("D"));
      expect(await titles(alice, list.id)).toEqual(["B", "A", "D"]);
    });

    it("only the owner can change a list, even a public one", async () => {
      const list = await createList(db, alice, { title: "Public", visibility: "public" });
      await addListItem(db, alice, list.id, q("A"));
      const item = (await getListDetail(db, bob, list.id)).items[0];
      await expect(updateList(db, bob, list.id, { title: "Mine now" })).rejects.toThrow(
        NotFoundError,
      );
      await expect(deleteList(db, bob, list.id)).rejects.toThrow(NotFoundError);
      await expect(addListItem(db, bob, list.id, q("B"))).rejects.toThrow(NotFoundError);
      await expect(removeListItem(db, bob, item.id)).rejects.toThrow(NotFoundError);
      await expect(moveListItem(db, bob, item.id, 1)).rejects.toThrow(NotFoundError);
      // Built-in lists belong to nobody.
      await expect(updateList(db, alice, blind75, { title: "Mine" })).rejects.toThrow(
        NotFoundError,
      );
      expect(await titles(alice, list.id)).toEqual(["A"]);
    });

    it("publish, follow, unpublish: followers lose the list but keep problems", async () => {
      const list = await createList(db, alice, { title: "Alice's 3", visibility: "public" });
      for (const t of ["A", "B", "C"]) await addListItem(db, alice, list.id, q(t));
      const found = (await browseLists(db, bob, "alice's")).map((l) => l.title);
      expect(found).toEqual(["Alice's 3"]);
      expect(await browseLists(db, bob, "nothing like this")).toEqual([]);
      await followList(db, bob, list.id);
      expect((await followedLists(db, bob)).map((l) => l.progress.total)).toEqual([3]);

      await updateList(db, alice, list.id, { title: "Alice's 3", visibility: "private" });
      expect(await followedLists(db, bob)).toEqual([]);
      expect((await browseLists(db, bob)).map((l) => l.id)).not.toContain(list.id);
      expect(await listProblems(db, bob)).toHaveLength(3);
    });

    it("copies any visible list into a private list I own", async () => {
      const copy = await copyList(db, bob, blind75);
      expect([copy.title, copy.visibility, copy.userId]).toEqual([
        "Blind 75 (copy)",
        "private",
        bob,
      ]);
      const detail = await getListDetail(db, bob, copy.id);
      expect(detail.items).toHaveLength(75);
      expect(detail.items[0].title).toBe("Contains Duplicate");
      const priv = await privateList(alice);
      await expect(copyList(db, bob, priv)).rejects.toThrow(NotFoundError);
    });
  });
});
