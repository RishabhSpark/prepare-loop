import { eq, max } from "drizzle-orm";
import { DSA_LISTS, dsaListRows, leetcodeUrl, type DsaListId } from "@/presets/dsa";
import { SD_CONCEPTS } from "@/presets/sd-data";
import type { Db } from "../client";
import { patterns, problemPatterns, problems, sdConcepts } from "../schema";
import { ValidationError } from "./errors";

export type ImportResult = { added: number; skipped: number };

/** Normalises a title or link so re-importing never duplicates what the user already has. */
const key = (s: string) => s.trim().toLowerCase();
const slugOf = (url: string | null) => url?.match(/leetcode\.com\/problems\/([^/?#]+)/)?.[1];

/**
 * Adds a preset list to the backlog. Patterns are created when missing; problems already present
 * (same title or same LeetCode link) are skipped.
 */
export async function importDsaList(
  db: Db,
  userId: string,
  listId: DsaListId,
): Promise<ImportResult> {
  if (!DSA_LISTS.some((l) => l.id === listId)) throw new ValidationError("Unknown list");
  const rows = dsaListRows(listId);
  return await db.transaction(async (tx) => {
    const existing = await tx.select().from(problems).where(eq(problems.userId, userId));
    const seenTitles = new Set(existing.map((p) => key(p.title)));
    const seenSlugs = new Set(existing.map((p) => slugOf(p.url)).filter(Boolean));

    const patternRows = await tx.select().from(patterns).where(eq(patterns.userId, userId));
    const patternIds = new Map(patternRows.map((p) => [key(p.name), p.id]));
    let sortOrder =
      ((
        await tx
          .select({ v: max(patterns.sortOrder) })
          .from(patterns)
          .where(eq(patterns.userId, userId))
      )[0]?.v ?? -1) + 1;

    let added = 0;
    for (const [title, slug, difficulty, category] of rows) {
      if (seenTitles.has(key(title)) || seenSlugs.has(slug)) continue;
      let patternId = patternIds.get(key(category));
      if (!patternId) {
        patternId = (
          await tx
            .insert(patterns)
            .values({ userId, name: category, sortOrder: sortOrder++ })
            .returning()
        )[0].id;
        patternIds.set(key(category), patternId);
      }
      const problem = (
        await tx
          .insert(problems)
          .values({ userId, title, url: leetcodeUrl(slug), difficulty })
          .returning({ id: problems.id })
      )[0];
      await tx.insert(problemPatterns).values({ problemId: problem.id, patternId });
      added++;
    }
    return { added, skipped: rows.length - added };
  });
}

/** Adds the starter system design concepts (confidence 1), skipping names the user already has. */
export async function importSdConcepts(db: Db, userId: string): Promise<ImportResult> {
  const existing = await db
    .select({ name: sdConcepts.name })
    .from(sdConcepts)
    .where(eq(sdConcepts.userId, userId));
  const seen = new Set(existing.map((c) => key(c.name)));
  const fresh = SD_CONCEPTS.filter(([name]) => !seen.has(key(name)));
  if (fresh.length > 0) {
    await db
      .insert(sdConcepts)
      .values(
        fresh.map(([name, category]) => ({
          userId,
          name,
          category,
          confidence: 1,
          resourceLinks: [],
        })),
      );
  }
  return { added: fresh.length, skipped: SD_CONCEPTS.length - fresh.length };
}
