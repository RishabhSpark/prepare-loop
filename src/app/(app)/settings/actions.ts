"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { saveSettings } from "@/db/repos/settings";
import { firstIssue, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";
import { SETTINGS_LABELS, parseSettingsForm } from "@/lib/settings-form";

export async function saveSettingsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const parsed = parseSettingsForm(formData);
  if (!parsed.success) return { error: firstIssue(parsed.error, SETTINGS_LABELS) };
  await saveSettings(await getDb(), userId, parsed.data);
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved." };
}
