"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import { fromOperation } from "@/lib/action-result";
import { firstIssue, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";
import { SETTINGS_LABELS, parseSettingsForm } from "@/lib/settings-form";

export async function saveSettingsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  // Parsed here first for field-labelled messages; the operation validates again.
  const parsed = parseSettingsForm(formData);
  if (!parsed.success) return { error: firstIssue(parsed.error, SETTINGS_LABELS) };
  const { targetDate, masteredMaintenanceDays, ...rest } = parsed.data;
  const state = await fromOperation(() =>
    runAs(userId, "settings.set", {
      ...rest,
      targetDate: targetDate ?? "",
      masteredMaintenanceDays: masteredMaintenanceDays ?? 0,
    }),
  );
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}
