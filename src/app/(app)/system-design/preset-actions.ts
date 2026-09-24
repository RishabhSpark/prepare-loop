"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import { requireUserId } from "@/lib/session";

export async function importSdConceptsAction() {
  const userId = await requireUserId();
  const { message } = await runAs(userId, "concepts.import-presets", {});
  revalidatePath("/", "layout");
  return { message };
}
