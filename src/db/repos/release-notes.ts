import { asc, eq, inArray, notInArray } from "drizzle-orm";
import { RELEASE_NOTES, type ReleaseNoteEntry } from "@/presets/release-notes";
import type { Db } from "../client";
import { releaseNoteItems, releaseNotes } from "../schema";

export type ReleaseNote = {
  version: string;
  releasedOn: string;
  title: string;
  summary: string;
  new: string[];
  improved: string[];
  fixed: string[];
  knownIssues: string[];
};

/** Compares dotted version numbers: negative if a < b. Non-numeric parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Brings the database in line with the release notes in code: adds and updates every
 * version listed, and removes versions that are no longer listed. Safe to run any number of
 * times; part of the release step (see `migrateDatabase`).
 */
export async function ensureReleaseNotes(
  db: Db,
  entries: ReleaseNoteEntry[] = RELEASE_NOTES,
): Promise<void> {
  await db.transaction(async (tx) => {
    for (const entry of entries) {
      const row = (
        await tx
          .insert(releaseNotes)
          .values({
            version: entry.version,
            releasedOn: entry.releasedOn,
            title: entry.title,
            summary: entry.summary ?? "",
          })
          .onConflictDoUpdate({
            target: releaseNotes.version,
            set: {
              releasedOn: entry.releasedOn,
              title: entry.title,
              summary: entry.summary ?? "",
              updatedAt: new Date(),
            },
          })
          .returning({ id: releaseNotes.id })
      )[0];
      await tx.delete(releaseNoteItems).where(eq(releaseNoteItems.releaseId, row.id));
      if (entry.items.length > 0) {
        await tx.insert(releaseNoteItems).values(
          entry.items.map((item, position) => ({
            releaseId: row.id,
            kind: item.kind,
            text: item.text,
            position,
          })),
        );
      }
    }
    const keep = entries.map((e) => e.version);
    await tx
      .delete(releaseNotes)
      .where(keep.length > 0 ? notInArray(releaseNotes.version, keep) : undefined);
  });
}

/** Every release, newest version first. */
export async function listReleaseNotes(db: Db): Promise<ReleaseNote[]> {
  const releases = await db.select().from(releaseNotes);
  if (releases.length === 0) return [];
  const items = await db
    .select()
    .from(releaseNoteItems)
    .where(
      inArray(
        releaseNoteItems.releaseId,
        releases.map((r) => r.id),
      ),
    )
    .orderBy(asc(releaseNoteItems.position));
  return releases
    .map((r): ReleaseNote => {
      const mine = items.filter((i) => i.releaseId === r.id);
      const texts = (kind: string) => mine.filter((i) => i.kind === kind).map((i) => i.text);
      return {
        version: r.version,
        releasedOn: r.releasedOn,
        title: r.title,
        summary: r.summary,
        new: texts("new"),
        improved: texts("improved"),
        fixed: texts("fixed"),
        knownIssues: texts("known_issue"),
      };
    })
    .sort((a, b) => compareVersions(b.version, a.version));
}
