"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { importDsaList } from "@/db/repos/presets";
import { DSA_LISTS, type DsaListId } from "@/presets/dsa";
import { requireUserId } from "@/lib/session";

export async function importDsaListAction(id: string) {
  const userId = await requireUserId();
  const list = DSA_LISTS.find((l) => l.id === id);
  if (!list) return { error: "Unknown list" };
  const { added, skipped } = await importDsaList(await getDb(), userId, list.id as DsaListId);
  revalidatePath("/", "layout");
  return {
    message:
      added === 0
        ? `${list.label}: everything was already in your list.`
        : `${list.label}: added ${added} problem${added === 1 ? "" : "s"}${skipped ? `, skipped ${skipped} you already had` : ""}.`,
  };
}
