"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { completeOnboarding } from "@/db/repos/settings";
import { firstIssue, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";
import { SETTINGS_LABELS, parseOnboardingForm } from "@/lib/settings-form";

export async function completeOnboardingAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const parsed = parseOnboardingForm(formData);
  if (!parsed.success) return { error: firstIssue(parsed.error, SETTINGS_LABELS) };
  await completeOnboarding(await getDb(), userId, parsed.data);
  redirect("/today");
}
