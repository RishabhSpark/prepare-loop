"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { importSdConcepts } from "@/db/repos/presets";
import { requireUserId } from "@/lib/session";

export async function importSdConceptsAction() {
  const userId = await requireUserId();
  const { added, skipped } = await importSdConcepts(await getDb(), userId);
  revalidatePath("/", "layout");
  return {
    message:
      added === 0
        ? "Every starter concept is already in your list."
        : `Added ${added} concept${added === 1 ? "" : "s"}${skipped ? `, skipped ${skipped} you already had` : ""}.`,
  };
}
