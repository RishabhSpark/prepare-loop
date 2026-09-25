"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import { fromOperation } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

/** Forgets the Gmail tokens and revokes them at Google. Processed messages are kept. */
export async function disconnectGmailAction(): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() => runAs(userId, "inbox.disconnect", {}));
  revalidatePath("/inbox");
  return state;
}
