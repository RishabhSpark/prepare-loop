import { eq } from "drizzle-orm";
import { SD_CONCEPTS } from "@/presets/sd-data";
import type { Db } from "../client";
import { sdConcepts } from "../schema";

export type ImportResult = { added: number; skipped: number };

const key = (s: string) => s.trim().toLowerCase();

/** Adds the starter system design concepts (confidence 1), skipping names the user already has. */
export async function importSdConcepts(db: Db, userId: string): Promise<ImportResult> {
  const existing = await db
    .select({ name: sdConcepts.name })
    .from(sdConcepts)
    .where(eq(sdConcepts.userId, userId));
  const seen = new Set(existing.map((c) => key(c.name)));
  const fresh = SD_CONCEPTS.filter(([name]) => !seen.has(key(name)));
  if (fresh.length > 0) {
    await db.insert(sdConcepts).values(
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
