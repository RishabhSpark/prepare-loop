"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { updateFeedback } from "@/db/repos/feedback";
import type { FeedbackStatus } from "@/db/schema/shared";
import { toActionState } from "@/lib/action-result";
import { isAdminEmail } from "@/lib/admin";
import { str, text, type ActionState } from "@/lib/forms";
import { requireUserId, currentUser } from "@/lib/session";

/**
 * Sets a submission's status and our reply. Operators only (ADMIN_EMAILS); the check lives
 * here, not just on the page, because anyone can call a server action.
 */
export async function updateFeedbackAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUserId();
  if (!isAdminEmail((await currentUser())?.email)) notFound();
  const state = await toActionState(
    async () =>
      await updateFeedback(await getDb(), id, {
        status: str(formData, "status") as FeedbackStatus,
        adminNote: text(formData, "adminNote"),
      }),
    "Saved.",
  );
  if (state?.ok) revalidatePath("/admin/feedback");
  return state;
}
