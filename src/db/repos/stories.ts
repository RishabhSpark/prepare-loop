import { and, asc, eq, inArray, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../client";
import { interviewStories, interviews, stories, storyTags, tags } from "../schema";
import { NotFoundError, ValidationError } from "./errors";

const tagName = z.string().trim().min(1).max(40, "Keep tags under 40 characters");

export const storyInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Title is too long"),
  situation: z.string().max(20_000).default(""),
  task: z.string().max(20_000).default(""),
  action: z.string().max(20_000).default(""),
  result: z.string().max(20_000).default(""),
  tags: z
    .array(z.string())
    .default([])
    .transform((list) => list.map((t) => t.trim().toLowerCase()).filter(Boolean))
    .pipe(z.array(tagName).max(20, "At most 20 tags")),
});
export type StoryInput = z.input<typeof storyInputSchema>;
export type Story = typeof stories.$inferSelect & { tags: string[] };

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbOrTx = Db | Tx;

function tagsFor(db: DbOrTx, storyIds: string[]) {
  const map = new Map<string, string[]>();
  if (storyIds.length === 0) return map;
  for (const r of db
    .select({ storyId: storyTags.storyId, name: tags.name })
    .from(storyTags)
    .innerJoin(tags, eq(tags.id, storyTags.tagId))
    .where(inArray(storyTags.storyId, storyIds))
    .orderBy(asc(tags.name))
    .all()) {
    map.set(r.storyId, [...(map.get(r.storyId) ?? []), r.name]);
  }
  return map;
}

export function listStories(
  db: Db,
  userId: string,
  { tag, search }: { tag?: string; search?: string } = {},
): Story[] {
  const rows = db
    .select()
    .from(stories)
    .where(eq(stories.userId, userId))
    .orderBy(asc(sql`lower(${stories.title})`))
    .all();
  const byStory = tagsFor(
    db,
    rows.map((r) => r.id),
  );
  const q = search?.trim().toLowerCase();
  return rows
    .map((r) => ({ ...r, tags: byStory.get(r.id) ?? [] }))
    .filter((s) => !tag || s.tags.includes(tag.toLowerCase()))
    .filter(
      (s) =>
        !q ||
        [s.title, s.situation, s.task, s.action, s.result].some((f) => f.toLowerCase().includes(q)),
    );
}

/** Tags in use, with how many stories carry each. */
export function listTags(db: Db, userId: string): { name: string; count: number }[] {
  return db
    .select({ name: tags.name, count: sql<number>`count(${storyTags.storyId})` })
    .from(tags)
    .innerJoin(storyTags, eq(storyTags.tagId, tags.id))
    .where(eq(tags.userId, userId))
    .groupBy(tags.id)
    .orderBy(asc(tags.name))
    .all();
}

function writeTags(tx: Tx, userId: string, storyId: string, names: string[]) {
  tx.delete(storyTags).where(eq(storyTags.storyId, storyId)).run();
  for (const name of [...new Set(names)]) {
    const existing = tx
      .select({ id: tags.id })
      .from(tags)
      .where(and(eq(tags.userId, userId), eq(sql`lower(${tags.name})`, name)))
      .get();
    const tagId = existing?.id ?? tx.insert(tags).values({ userId, name }).returning().get().id;
    tx.insert(storyTags).values({ storyId, tagId }).run();
  }
  // Drop tags no story uses any more.
  const used = tx.select({ id: storyTags.tagId }).from(storyTags);
  tx.delete(tags)
    .where(and(eq(tags.userId, userId), notInArray(tags.id, used)))
    .run();
}

export function createStory(db: Db, userId: string, raw: StoryInput): Story {
  const { tags: names, ...input } = storyInputSchema.parse(raw);
  return db.transaction((tx) => {
    const row = tx
      .insert(stories)
      .values({ userId, ...input })
      .returning()
      .get();
    writeTags(tx, userId, row.id, names);
    return { ...row, tags: [...new Set(names)].sort() };
  });
}

export function updateStory(db: Db, userId: string, id: string, raw: StoryInput): Story {
  const { tags: names, ...input } = storyInputSchema.parse(raw);
  return db.transaction((tx) => {
    const row = tx
      .update(stories)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(stories.id, id), eq(stories.userId, userId)))
      .returning()
      .get();
    if (!row) throw new NotFoundError("Story");
    writeTags(tx, userId, id, names);
    return { ...row, tags: [...new Set(names)].sort() };
  });
}

export function deleteStory(db: Db, userId: string, id: string) {
  db.transaction((tx) => {
    const row = tx
      .delete(stories)
      .where(and(eq(stories.id, id), eq(stories.userId, userId)))
      .returning({ id: stories.id })
      .get();
    if (!row) throw new NotFoundError("Story");
    const used = tx.select({ id: storyTags.tagId }).from(storyTags);
    tx.delete(tags)
      .where(and(eq(tags.userId, userId), notInArray(tags.id, used)))
      .run();
  });
}

/** Sets which stories to review before an interview. */
export function setInterviewStories(
  db: Db,
  userId: string,
  interviewId: string,
  storyIds: string[],
) {
  const unique = [...new Set(storyIds)];
  db.transaction((tx) => {
    const iv = tx
      .select({ id: interviews.id })
      .from(interviews)
      .where(and(eq(interviews.id, interviewId), eq(interviews.userId, userId)))
      .get();
    if (!iv) throw new NotFoundError("Interview");
    if (unique.length > 0) {
      const owned = tx
        .select({ id: stories.id })
        .from(stories)
        .where(and(eq(stories.userId, userId), inArray(stories.id, unique)))
        .all();
      if (owned.length !== unique.length) throw new ValidationError("Unknown story selected");
    }
    tx.delete(interviewStories).where(eq(interviewStories.interviewId, interviewId)).run();
    if (unique.length > 0) {
      tx.insert(interviewStories)
        .values(unique.map((storyId) => ({ interviewId, storyId })))
        .run();
    }
  });
}

/** Story ids linked to each of the user's interviews. */
export function storyIdsByInterview(db: Db, userId: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const r of db
    .select({ interviewId: interviewStories.interviewId, storyId: interviewStories.storyId })
    .from(interviewStories)
    .innerJoin(interviews, eq(interviews.id, interviewStories.interviewId))
    .where(eq(interviews.userId, userId))
    .all()) {
    map.set(r.interviewId, [...(map.get(r.interviewId) ?? []), r.storyId]);
  }
  return map;
}
