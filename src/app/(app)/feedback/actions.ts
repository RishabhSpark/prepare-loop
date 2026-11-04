"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import type { FeedbackKind } from "@/db/schema/shared";
import { fromOperation } from "@/lib/action-result";
import { str, text, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

/** Sends a bug report or feature request for the signed-in user. */
export async function submitFeedbackAction(
  kind: FeedbackKind,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() =>
    runAs(userId, "feedback.submit", {
      kind,
      title: str(formData, "title"),
      description: text(formData, "description"),
      page: str(formData, "page"),
    }),
  );
  if (state?.ok) revalidatePath(kind === "bug" ? "/bug-report" : "/feature-requests");
  return state;
}
