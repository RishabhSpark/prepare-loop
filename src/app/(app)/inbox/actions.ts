"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { approveSuggestion, rejectSuggestion, type ApprovalEdits } from "@/db/repos/email";
import { toActionState } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { syncEmail } from "@/server/email-sync";
import { gmailClientFor } from "@/server/gmail-session";
import { GoogleAuthError } from "@/server/google";
import { HttpError } from "@/server/http";
import { extractJobEmail, llmConfig } from "@/server/llm";

export async function syncEmailAction(): Promise<ActionState> {
  const userId = await requireUserId();
  const db = await getDb();
  const { settings } = await loadUserContext(db, userId);
  const llm = llmConfig();
  if (!llm)
    return { error: "Email reading isn't configured (LLM_BASE_URL, LLM_API_KEY, LLM_MODEL)." };
  const mail = await gmailClientFor(db, userId);
  if (!mail) return { error: "Connect Gmail first." };
  try {
    const r = await syncEmail(db, userId, {
      mail,
      extract: (email) => extractJobEmail(fetch, llm, email),
      lookbackDays: settings.gmailLookbackDays,
      timeZone: settings.timeZone,
    });
    revalidatePath("/", "layout");
    const parts = [
      `${r.found - r.alreadyProcessed} new email${r.found - r.alreadyProcessed === 1 ? "" : "s"} checked`,
      `${r.suggestions} suggestion${r.suggestions === 1 ? "" : "s"}`,
      r.failed > 0 ? `${r.failed} couldn't be read` : null,
    ].filter(Boolean);
    return r.stoppedEarly
      ? { error: `${parts.join(", ")}. ${r.stoppedEarly}` }
      : { ok: true, message: `${parts.join(", ")}.` };
  } catch (error) {
    if (error instanceof GoogleAuthError) {
      return {
        error: error.reconnect
          ? "Gmail access has expired or was revoked. Disconnect and connect Gmail again."
          : "Couldn't refresh Gmail access. Try again in a moment.",
      };
    }
    if (error instanceof HttpError) {
      return { error: `Gmail is unavailable right now (${error.status}). Try again later.` };
    }
    throw error;
  }
}

export async function approveSuggestionAction(
  id: string,
  edits: ApprovalEdits = {},
): Promise<ActionState> {
  const userId = await requireUserId();
  const db = await getDb();
  const { today } = await loadUserContext(db, userId);
  const state = await toActionState(
    async () => await approveSuggestion(db, userId, id, today, edits),
    "Applied.",
  );
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

export async function rejectSuggestionAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await toActionState(
    async () => await rejectSuggestion(await getDb(), userId, id),
    "Dismissed.",
  );
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}
