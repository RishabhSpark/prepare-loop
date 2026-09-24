"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { addListItemToBank, followList, unfollowList } from "@/db/repos/lists";
import { toActionState } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function refresh() {
  revalidatePath("/", "layout");
}

export async function followListAction(listId: string): Promise<ActionState> {
  const userId = await requireUserId();
  let message = "";
  const state = await toActionState(async () => {
    const { added, alreadyHad } = await followList(await getDb(), userId, listId);
    message =
      added === 0
        ? "Following. You already had every question."
        : `Following. Added ${added} question${added === 1 ? "" : "s"} to your backlog${alreadyHad ? ` (${alreadyHad} you already had)` : ""}.`;
  });
  if (state?.error) return state;
  refresh();
  return { ok: true, message };
}

export async function unfollowListAction(listId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await toActionState(
    async () => await unfollowList(await getDb(), userId, listId),
    "Unfollowed. Your problems and history are kept.",
  );
  if (state?.ok) refresh();
  return state;
}

export async function addListItemAction(itemId: string): Promise<ActionState> {
  const userId = await requireUserId();
  let added = false;
  const state = await toActionState(async () => {
    added = (await addListItemToBank(await getDb(), userId, itemId)).added;
  });
  if (state?.error) return state;
  refresh();
  return { ok: true, message: added ? "Added to your backlog." : "Already in your bank." };
}
