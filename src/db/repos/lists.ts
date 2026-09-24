import { and, asc, count, eq, inArray, or, type SQL } from "drizzle-orm";
import { listProgress, questionIndex, type ListProgress, type MatchedItem } from "@/core/lists";
import { DSA_LISTS, dsaListRows, leetcodeUrl } from "@/presets/dsa";
import type { Db } from "../client";
import {
  listFollows,
  patterns,
  problemListItems,
  problemLists,
  problemPatterns,
  problems,
  users,
  type Difficulty,
} from "../schema";
import { NotFoundError } from "./errors";

/**
 * Problem lists: ordered sets of questions that users follow to track progress. Built-in
 * lists (NeetCode 150, Blind 75) have no owner; user lists are private or public. A list is
 * visible to its owner and, when public, to everyone. Items are self-contained questions and
 * are matched to a user's own problems by LeetCode slug or title (see `src/core/lists`).
 */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbOrTx = Db | Tx;

export type ProblemList = typeof problemLists.$inferSelect;
export type ListItem = typeof problemListItems.$inferSelect;
export type Question = { title: string; url: string | null; difficulty: Difficulty; topic: string };

export type ListSummary = ProblemList & {
  ownerName: string | null;
  itemCount: number;
  followerCount: number;
  following: boolean;
};

/** Lists `viewerId` may see: public ones and their own. */
function visibleTo(viewerId: string): SQL {
  return or(eq(problemLists.visibility, "public"), eq(problemLists.userId, viewerId))!;
}

// ---------------------------------------------------------------------------
// Built-in lists
// ---------------------------------------------------------------------------

/**
 * Creates the built-in lists, or brings their items in line with `src/presets`. Safe to call
 * repeatedly; the app calls it once per server start.
 */
export async function ensureSystemLists(db: Db): Promise<void> {
  for (const preset of DSA_LISTS) {
    const wanted = dsaListRows(preset.id).map(([title, slug, difficulty, topic]) => ({
      title,
      url: leetcodeUrl(slug),
      difficulty,
      topic,
    }));
    await db.transaction(async (tx) => {
      await tx
        .insert(problemLists)
        .values({
          systemKey: preset.id,
          title: preset.label,
          description: preset.description,
          visibility: "public",
        })
        .onConflictDoNothing({ target: problemLists.systemKey });
      const list = (
        await tx.select().from(problemLists).where(eq(problemLists.systemKey, preset.id))
      )[0];
      if (list.title !== preset.label || list.description !== preset.description) {
        await tx
          .update(problemLists)
          .set({ title: preset.label, description: preset.description, updatedAt: new Date() })
          .where(eq(problemLists.id, list.id));
      }
      const current = await tx
        .select()
        .from(problemListItems)
        .where(eq(problemListItems.listId, list.id))
        .orderBy(asc(problemListItems.position));
      const same =
        current.length === wanted.length &&
        current.every(
          (c, i) =>
            c.title === wanted[i].title &&
            c.url === wanted[i].url &&
            c.difficulty === wanted[i].difficulty &&
            c.topic === wanted[i].topic,
        );
      if (same) return;
      await tx.delete(problemListItems).where(eq(problemListItems.listId, list.id));
      await tx
        .insert(problemListItems)
        .values(wanted.map((q, position) => ({ ...q, listId: list.id, position })));
    });
  }
}

/** The built-in list with this key (e.g. "blind75"), if it has been seeded. */
export async function systemListId(db: Db, key: string): Promise<string | undefined> {
  return (
    await db
      .select({ id: problemLists.id })
      .from(problemLists)
      .where(eq(problemLists.systemKey, key))
  )[0]?.id;
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

async function summaries(db: Db, viewerId: string, where: SQL): Promise<ListSummary[]> {
  const rows = await db
    .select({ list: problemLists, ownerName: users.name })
    .from(problemLists)
    .leftJoin(users, eq(users.id, problemLists.userId))
    .where(and(visibleTo(viewerId), where))
    .orderBy(asc(problemLists.createdAt));
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.list.id);
  const itemCounts = new Map(
    (
      await db
        .select({ id: problemListItems.listId, n: count() })
        .from(problemListItems)
        .where(inArray(problemListItems.listId, ids))
        .groupBy(problemListItems.listId)
    ).map((r) => [r.id, Number(r.n)]),
  );
  const followRows = await db
    .select({ listId: listFollows.listId, userId: listFollows.userId })
    .from(listFollows)
    .where(inArray(listFollows.listId, ids));
  const followerCounts = new Map<string, number>();
  const mine = new Set<string>();
  for (const f of followRows) {
    followerCounts.set(f.listId, (followerCounts.get(f.listId) ?? 0) + 1);
    if (f.userId === viewerId) mine.add(f.listId);
  }
  return rows.map(({ list, ownerName }) => ({
    ...list,
    ownerName,
    itemCount: itemCounts.get(list.id) ?? 0,
    followerCount: followerCounts.get(list.id) ?? 0,
    following: mine.has(list.id),
  }));
}

/** Every list the viewer can see: built-in lists first (in preset order), then by followers. */
export async function browseLists(db: Db, viewerId: string): Promise<ListSummary[]> {
  const all = await summaries(db, viewerId, eq(problemLists.id, problemLists.id));
  const builtIn = all.filter((l) => l.systemKey !== null);
  const rest = all
    .filter((l) => l.systemKey === null)
    .sort((a, b) => b.followerCount - a.followerCount || a.title.localeCompare(b.title));
  return [...builtIn, ...rest];
}

async function visibleList(db: DbOrTx, viewerId: string, listId: string): Promise<ProblemList> {
  const list = (
    await db
      .select()
      .from(problemLists)
      .where(and(eq(problemLists.id, listId), visibleTo(viewerId)))
  )[0];
  if (!list) throw new NotFoundError("List");
  return list;
}

async function itemsOf(db: DbOrTx, listIds: string[]): Promise<ListItem[]> {
  if (listIds.length === 0) return [];
  return await db
    .select()
    .from(problemListItems)
    .where(inArray(problemListItems.listId, listIds))
    .orderBy(asc(problemListItems.position), asc(problemListItems.createdAt));
}

type MyProblem = {
  id: string;
  title: string;
  url: string | null;
  status: typeof problems.$inferSelect.status;
};

async function myProblems(db: DbOrTx, userId: string): Promise<MyProblem[]> {
  return await db
    .select({ id: problems.id, title: problems.title, url: problems.url, status: problems.status })
    .from(problems)
    .where(eq(problems.userId, userId))
    .orderBy(asc(problems.createdAt));
}

export type ListDetail = {
  list: ListSummary;
  progress: ListProgress;
  items: MatchedItem<ListItem, MyProblem>[];
};

/** A list with each item matched to the viewer's problems. Private lists of others: not found. */
export async function getListDetail(db: Db, viewerId: string, listId: string): Promise<ListDetail> {
  const list = (await summaries(db, viewerId, eq(problemLists.id, listId)))[0];
  if (!list) throw new NotFoundError("List");
  const { progress, items } = listProgress(
    await itemsOf(db, [listId]),
    await myProblems(db, viewerId),
  );
  return { list, progress, items };
}

export type FollowedList = ListSummary & { progress: ListProgress };

/** The lists the user follows (and can still see), in the order they followed them. */
export async function followedLists(db: Db, userId: string): Promise<FollowedList[]> {
  const follows = await db
    .select({ listId: listFollows.listId })
    .from(listFollows)
    .where(eq(listFollows.userId, userId))
    .orderBy(asc(listFollows.createdAt));
  if (follows.length === 0) return [];
  const order = follows.map((f) => f.listId);
  const lists = await summaries(db, userId, inArray(problemLists.id, order));
  const items = await itemsOf(
    db,
    lists.map((l) => l.id),
  );
  const mine = await myProblems(db, userId);
  return lists
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
    .map((l) => ({
      ...l,
      progress: listProgress(
        items.filter((i) => i.listId === l.id),
        mine,
      ).progress,
    }));
}

// ---------------------------------------------------------------------------
// Following and adding to my bank
// ---------------------------------------------------------------------------

export type AddResult = { added: number; alreadyHad: number };

/**
 * Adds the questions the user doesn't already have to their bank as backlog problems, in
 * order, tagging each with the pattern named like its topic (created if missing).
 */
async function addQuestionsToBank(
  tx: DbOrTx,
  userId: string,
  questions: Question[],
): Promise<AddResult & { problemIds: string[] }> {
  const known = await myProblems(tx, userId);
  let index = questionIndex(known);
  const patternRows = await tx
    .select({ id: patterns.id, name: patterns.name, sortOrder: patterns.sortOrder })
    .from(patterns)
    .where(eq(patterns.userId, userId));
  const patternIds = new Map(patternRows.map((p) => [p.name.trim().toLowerCase(), p.id]));
  let sortOrder = Math.max(-1, ...patternRows.map((p) => p.sortOrder)) + 1;

  let added = 0;
  const problemIds: string[] = [];
  for (const q of questions) {
    const have = index.find(q);
    if (have) {
      problemIds.push(have.id);
      continue;
    }
    let patternId: string | undefined;
    const topic = q.topic.trim();
    if (topic) {
      patternId = patternIds.get(topic.toLowerCase());
      if (!patternId) {
        patternId = (
          await tx
            .insert(patterns)
            .values({ userId, name: topic, sortOrder: sortOrder++ })
            .returning({ id: patterns.id })
        )[0].id;
        patternIds.set(topic.toLowerCase(), patternId);
      }
    }
    const row = (
      await tx
        .insert(problems)
        .values({ userId, title: q.title, url: q.url, difficulty: q.difficulty })
        .returning({
          id: problems.id,
          title: problems.title,
          url: problems.url,
          status: problems.status,
        })
    )[0];
    if (patternId) await tx.insert(problemPatterns).values({ problemId: row.id, patternId });
    known.push(row);
    index = questionIndex(known);
    problemIds.push(row.id);
    added++;
  }
  return { added, alreadyHad: questions.length - added, problemIds };
}

/** Follows a visible list and adds its questions the user doesn't have yet to their bank. */
export async function followList(db: Db, userId: string, listId: string): Promise<AddResult> {
  return await db.transaction(async (tx) => {
    await visibleList(tx, userId, listId);
    await tx.insert(listFollows).values({ userId, listId }).onConflictDoNothing();
    const { added, alreadyHad } = await addQuestionsToBank(tx, userId, await itemsOf(tx, [listId]));
    return { added, alreadyHad };
  });
}

/** Stops following a list. The user's problems and their history stay. */
export async function unfollowList(db: Db, userId: string, listId: string): Promise<void> {
  await db
    .delete(listFollows)
    .where(and(eq(listFollows.userId, userId), eq(listFollows.listId, listId)));
}

/** Adds one question from a visible list to the user's bank; returns the problem's id. */
export async function addListItemToBank(
  db: Db,
  userId: string,
  itemId: string,
): Promise<{ problemId: string; added: boolean }> {
  return await db.transaction(async (tx) => {
    const item = (
      await tx
        .select({ item: problemListItems })
        .from(problemListItems)
        .innerJoin(problemLists, eq(problemLists.id, problemListItems.listId))
        .where(and(eq(problemListItems.id, itemId), visibleTo(userId)))
    )[0]?.item;
    if (!item) throw new NotFoundError("Question");
    const { added, problemIds } = await addQuestionsToBank(tx, userId, [item]);
    return { problemId: problemIds[0], added: added === 1 };
  });
}

/** Ids of the user's problems that appear in a list they can see (for filtering the bank). */
export async function problemIdsInList(db: Db, userId: string, listId: string): Promise<string[]> {
  const list = (
    await db
      .select({ id: problemLists.id })
      .from(problemLists)
      .where(and(eq(problemLists.id, listId), visibleTo(userId)))
  )[0];
  if (!list) return [];
  const { items } = listProgress(await itemsOf(db, [list.id]), await myProblems(db, userId));
  return items.flatMap((i) => (i.problem ? [i.problem.id] : []));
}
