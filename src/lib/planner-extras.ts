import "server-only";
import type { Db } from "@/db/client";
import type { PlannerExtras } from "@/db/repos/plans";
import { listStories, storyIdsByInterview } from "@/db/repos/stories";

/** Planner data contributed by other features: behavioral stories for interview prep. */
export async function plannerExtras(db: Db, userId: string): Promise<PlannerExtras> {
  return {
    stories: (await listStories(db, userId)).map((s) => ({
      id: s.id,
      title: s.title,
      tags: s.tags,
    })),
    storyIdsByInterview: await storyIdsByInterview(db, userId),
  };
}
