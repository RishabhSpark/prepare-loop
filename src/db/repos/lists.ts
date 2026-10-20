import { and, asc, count, desc, eq, inArray, isNotNull, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import {
  listProgress,
  problemsInScope,
  questionIndex,
  type ListProgress,
  type MatchedItem,
} from "@/core/lists";
import { DSA_LISTS, dsaListRows, leetcodeUrl } from "@/presets/dsa";
import type { Db } from "../client";
import {
  DIFFICULTIES,
  LIST_VISIBILITIES,
  listFollows,
  patterns,
  problemListItems,
  problemLists,
  problemListOrigins,
  problemPatterns,
  problems,
  users,
  type Difficulty,
} from "../schema";
import { NotFoundError, ValidationError } from "./errors";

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

/**
 * Every list the viewer can see, optionally matching `search` (title, description or author):
 * built-in lists first (in preset order), then by followers.
 */
export async function browseLists(db: Db, viewerId: string, search = ""): Promise<ListSummary[]> {
  const q = search.trim().toLowerCase();
  const all = (await summaries(db, viewerId, eq(problemLists.id, problemLists.id))).filter(
    (l) =>
      !q ||
      l.title.toLowerCase().includes(q) ||
      l.description.toLowerCase().includes(q) ||
      (l.ownerName ?? "").toLowerCase().includes(q),
  );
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
): Promise<AddResult & { problemIds: string[]; addedIds: string[] }> {
  const known = await myProblems(tx, userId);
  let index = questionIndex(known);
  const patternRows = await tx
    .select({ id: patterns.id, name: patterns.name, sortOrder: patterns.sortOrder })
    .from(patterns)
    .where(eq(patterns.userId, userId));
  const patternIds = new Map(patternRows.map((p) => [p.name.trim().toLowerCase(), p.id]));
  let sortOrder = Math.max(-1, ...patternRows.map((p) => p.sortOrder)) + 1;

  const addedIds: string[] = [];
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
    addedIds.push(row.id);
  }
  const added = addedIds.length;
  return { added, alreadyHad: questions.length - added, problemIds, addedIds };
}

/**
 * Follows a visible list and adds its questions the user doesn't have yet to their bank,
 * remembering the list added them (see `problemsInScope`).
 */
export async function followList(db: Db, userId: string, listId: string): Promise<AddResult> {
  return await db.transaction(async (tx) => {
    await visibleList(tx, userId, listId);
    await tx.insert(listFollows).values({ userId, listId }).onConflictDoNothing();
    const { added, alreadyHad, addedIds } = await addQuestionsToBank(
      tx,
      userId,
      await itemsOf(tx, [listId]),
    );
    if (addedIds.length > 0) {
      await tx
        .insert(problemListOrigins)
        .values(addedIds.map((problemId) => ({ problemId, listId })))
        .onConflictDoNothing();
    }
    return { added, alreadyHad };
  });
}

/**
 * Stops following a list. The user's problems and their history stay (so does the list's
 * progress), but the ones it added are no longer offered as new work.
 */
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

/**
 * Ids of the user's problems that appear in a list they can see (for filtering the bank).
 * `listId` may also be a built-in list's key ("blind75"), so older links keep working.
 */
export async function problemIdsInList(db: Db, userId: string, listId: string): Promise<string[]> {
  const list = (
    await db
      .select({ id: problemLists.id })
      .from(problemLists)
      .where(
        and(or(eq(problemLists.id, listId), eq(problemLists.systemKey, listId)), visibleTo(userId)),
      )
  )[0];
  if (!list) return [];
  const { items } = listProgress(await itemsOf(db, [list.id]), await myProblems(db, userId));
  return items.flatMap((i) => (i.problem ? [i.problem.id] : []));
}

// ---------------------------------------------------------------------------
// My own lists
// ---------------------------------------------------------------------------

export const listInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(120, "Keep the title under 120 characters"),
  description: z
    .string()
    .trim()
    .max(1000, "Keep the description under 1000 characters")
    .default(""),
  visibility: z.enum(LIST_VISIBILITIES, { error: "Pick who can see the list" }).default("private"),
});
export type ListInput = z.input<typeof listInputSchema>;

export const questionInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Title is too long"),
  url: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.url({ protocol: /^https?$/, error: "Use a full http(s) link" }).nullable()),
  difficulty: z.enum(DIFFICULTIES, { error: "Pick a difficulty" }),
  topic: z.string().trim().max(60, "Keep the topic under 60 characters").default(""),
});
export type QuestionInput = z.input<typeof questionInputSchema>;

/** A list the user owns. Anyone else's list, public or not, is "not found" for editing. */
async function ownedList(db: DbOrTx, userId: string, listId: string): Promise<ProblemList> {
  const list = (
    await db
      .select()
      .from(problemLists)
      .where(and(eq(problemLists.id, listId), eq(problemLists.userId, userId)))
  )[0];
  if (!list) throw new NotFoundError("List");
  return list;
}

/** The user's own lists, newest first (for "Add to list" menus). */
export async function myLists(db: Db, userId: string): Promise<ProblemList[]> {
  return await db
    .select()
    .from(problemLists)
    .where(eq(problemLists.userId, userId))
    .orderBy(desc(problemLists.createdAt));
}

export async function createList(db: Db, userId: string, raw: ListInput): Promise<ProblemList> {
  const input = listInputSchema.parse(raw);
  return (
    await db
      .insert(problemLists)
      .values({ ...input, userId })
      .returning()
  )[0];
}

export async function updateList(
  db: Db,
  userId: string,
  listId: string,
  raw: ListInput,
): Promise<ProblemList> {
  const input = listInputSchema.parse(raw);
  const row = (
    await db
      .update(problemLists)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(problemLists.id, listId), eq(problemLists.userId, userId)))
      .returning()
  )[0];
  if (!row) throw new NotFoundError("List");
  return row;
}

/** Deletes a list the user owns. Followers lose it; everyone's problems stay. */
export async function deleteList(db: Db, userId: string, listId: string): Promise<void> {
  const row = (
    await db
      .delete(problemLists)
      .where(and(eq(problemLists.id, listId), eq(problemLists.userId, userId)))
      .returning({ id: problemLists.id })
  )[0];
  if (!row) throw new NotFoundError("List");
}

async function appendItems(
  tx: DbOrTx,
  listId: string,
  questions: Question[],
): Promise<{ added: number; skipped: number }> {
  const current = await itemsOf(tx, [listId]);
  const known = [...current];
  let index = questionIndex(known);
  let position = Math.max(-1, ...current.map((i) => i.position)) + 1;
  let added = 0;
  for (const q of questions) {
    if (index.find(q)) continue;
    const row = (
      await tx
        .insert(problemListItems)
        .values({ ...q, listId, position: position++ })
        .returning()
    )[0];
    known.push(row);
    index = questionIndex(known);
    added++;
  }
  return { added, skipped: questions.length - added };
}

/** Adds a new question to the end of a list the user owns. Duplicates are rejected. */
export async function addListItem(
  db: Db,
  userId: string,
  listId: string,
  raw: QuestionInput,
): Promise<void> {
  const question = questionInputSchema.parse(raw);
  await db.transaction(async (tx) => {
    await ownedList(tx, userId, listId);
    const { added } = await appendItems(tx, listId, [question]);
    if (added === 0) throw new ValidationError("That question is already in this list");
  });
}

/**
 * Adds problems from the user's bank to the end of a list they own, in the order given.
 * Each item's topic is the problem's first pattern. Questions already in the list are skipped.
 */
export async function addProblemsToList(
  db: Db,
  userId: string,
  listId: string,
  problemIds: string[],
): Promise<{ added: number; skipped: number }> {
  const ids = [...new Set(problemIds)];
  if (ids.length === 0) return { added: 0, skipped: 0 };
  return await db.transaction(async (tx) => {
    await ownedList(tx, userId, listId);
    const rows = await tx
      .select()
      .from(problems)
      .where(and(eq(problems.userId, userId), inArray(problems.id, ids)));
    if (rows.length !== ids.length) throw new NotFoundError("Problem");
    const topics = new Map<string, string>();
    for (const r of await tx
      .select({ problemId: problemPatterns.problemId, name: patterns.name })
      .from(problemPatterns)
      .innerJoin(patterns, eq(patterns.id, problemPatterns.patternId))
      .where(inArray(problemPatterns.problemId, ids))
      .orderBy(asc(patterns.sortOrder))) {
      if (!topics.has(r.problemId)) topics.set(r.problemId, r.name);
    }
    const byId = new Map(rows.map((r) => [r.id, r]));
    return await appendItems(
      tx,
      listId,
      ids.map((id) => {
        const p = byId.get(id)!;
        return {
          title: p.title,
          url: p.url,
          difficulty: p.difficulty,
          topic: topics.get(id) ?? "",
        };
      }),
    );
  });
}

async function ownedItem(db: DbOrTx, userId: string, itemId: string): Promise<ListItem> {
  const item = (
    await db
      .select({ item: problemListItems })
      .from(problemListItems)
      .innerJoin(problemLists, eq(problemLists.id, problemListItems.listId))
      .where(and(eq(problemListItems.id, itemId), eq(problemLists.userId, userId)))
  )[0]?.item;
  if (!item) throw new NotFoundError("Question");
  return item;
}

export async function removeListItem(db: Db, userId: string, itemId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const item = await ownedItem(tx, userId, itemId);
    await tx.delete(problemListItems).where(eq(problemListItems.id, item.id));
  });
}

/** Moves an item `delta` places (negative = earlier) within a list the user owns. */
export async function moveListItem(
  db: Db,
  userId: string,
  itemId: string,
  delta: number,
): Promise<void> {
  await db.transaction(async (tx) => {
    const item = await ownedItem(tx, userId, itemId);
    const ordered = (await itemsOf(tx, [item.listId])).map((i) => i.id);
    const from = ordered.indexOf(item.id);
    const to = Math.max(0, Math.min(ordered.length - 1, from + delta));
    if (to === from) return;
    ordered.splice(to, 0, ...ordered.splice(from, 1));
    for (const [position, id] of ordered.entries()) {
      await tx.update(problemListItems).set({ position }).where(eq(problemListItems.id, id));
    }
  });
}

/** Copies a list the user can see into a new private list they own. */
export async function copyList(db: Db, userId: string, listId: string): Promise<ProblemList> {
  return await db.transaction(async (tx) => {
    const source = await visibleList(tx, userId, listId);
    const copy = (
      await tx
        .insert(problemLists)
        .values({
          userId,
          title: `${source.title} (copy)`.slice(0, 120),
          description: source.description,
          visibility: "private",
        })
        .returning()
    )[0];
    const items = await itemsOf(tx, [source.id]);
    if (items.length > 0) {
      await tx.insert(problemListItems).values(
        items.map(({ title, url, difficulty, topic }, position) => ({
          listId: copy.id,
          position,
          title,
          url,
          difficulty,
          topic,
        })),
      );
    }
    return copy;
  });
}

/** Lists worth filtering my bank by: built-in, mine and followed ones, without repeats. */
export async function filterableLists(
  db: Db,
  userId: string,
): Promise<{ id: string; title: string; systemKey: string | null }[]> {
  const follows = db
    .select({ id: listFollows.listId })
    .from(listFollows)
    .where(eq(listFollows.userId, userId));
  return await db
    .select({ id: problemLists.id, title: problemLists.title, systemKey: problemLists.systemKey })
    .from(problemLists)
    .where(
      and(
        visibleTo(userId),
        or(
          isNotNull(problemLists.systemKey),
          eq(problemLists.userId, userId),
          inArray(problemLists.id, follows),
        ),
      ),
    )
    .orderBy(asc(problemLists.createdAt));
}

/** Ids of the lists the user follows (and can see), earliest-followed first. */
async function followedListIds(db: Db, userId: string): Promise<string[]> {
  const follows = await db
    .select({ listId: listFollows.listId })
    .from(listFollows)
    .innerJoin(problemLists, eq(problemLists.id, listFollows.listId))
    .where(and(eq(listFollows.userId, userId), visibleTo(userId)))
    .orderBy(asc(listFollows.createdAt));
  return follows.map((f) => f.listId);
}

/** The questions of each list the user follows (and can see), earliest-followed list first. */
export async function followedListQuestions(db: Db, userId: string): Promise<ListItem[][]> {
  const ids = await followedListIds(db, userId);
  const items = await itemsOf(db, ids);
  return ids.map((id) => items.filter((i) => i.listId === id));
}

/**
 * Narrows `problems` (the user's own) to those that can be offered as new work: their own,
 * or from a list they follow. See `problemsInScope`.
 */
export async function inFollowedScope<P extends { id: string; title: string; url: string | null }>(
  db: Db,
  userId: string,
  problemsToCheck: P[],
): Promise<P[]> {
  const ids = await followedListIds(db, userId);
  const origins = await db
    .select({ problemId: problemListOrigins.problemId, listId: problemListOrigins.listId })
    .from(problemListOrigins)
    .innerJoin(problems, eq(problems.id, problemListOrigins.problemId))
    .where(eq(problems.userId, userId));
  const byProblem = new Map<string, string[]>();
  for (const o of origins)
    byProblem.set(o.problemId, [...(byProblem.get(o.problemId) ?? []), o.listId]);
  const items = await itemsOf(db, ids);
  return problemsInScope(
    problemsToCheck,
    byProblem,
    new Set(ids),
    ids.map((id) => items.filter((i) => i.listId === id)),
  );
}

/** How many not-yet-started problems can be offered as new work (what the pace counts). */
export async function activeBacklogCount(db: Db, userId: string): Promise<number> {
  const backlog = (await myProblems(db, userId)).filter((p) => p.status === "backlog");
  return (await inFollowedScope(db, userId, backlog)).length;
}
