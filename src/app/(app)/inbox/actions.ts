"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import type { ApprovalEdits } from "@/db/repos/email";
import { fromOperation } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

export async function syncEmailAction(): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() => runAs(userId, "inbox.sync", {}));
  // A partial sync still changed things worth showing.
  revalidatePath("/", "layout");
  return state;
}

export async function approveSuggestionAction(
  id: string,
  edits: ApprovalEdits = {},
): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(
    () => runAs(userId, "inbox.approve", { suggestion: id, ...edits }),
    "Applied.",
  );
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

export async function rejectSuggestionAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(
    () => runAs(userId, "inbox.reject", { suggestion: id }),
    "Dismissed.",
  );
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}
