"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { runAs } from "@/api/server/run";
import { fromOperation } from "@/lib/action-result";
import { str, type ActionState } from "@/lib/forms";
import { interviewFromForm } from "@/lib/interview-form";
import { requireUserId } from "@/lib/session";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

function fields(fd: FormData) {
  const i = interviewFromForm(fd);
  return {
    round: i.roundType,
    date: i.scheduledDate,
    time: i.scheduledTime ?? "",
    patterns: i.patternIds ?? [],
    ...(i.durationMinutes === null || i.durationMinutes === undefined
      ? {}
      : { minutes: i.durationMinutes }),
  };
}

export async function createInterviewAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const i = interviewFromForm(fd);
  return done(
    await fromOperation(
      () =>
        runAs(userId, "interviews.add", {
          application: i.applicationId,
          ...fields(fd),
          notes: i.feedbackNotes ?? "",
        }),
      "Added.",
    ),
  );
}

export async function updateInterviewAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const i = interviewFromForm(fd);
  return done(
    await fromOperation(
      () =>
        runAs(userId, "interviews.update", {
          interview: id,
          ...fields(fd),
          outcome: i.outcome ?? "pending",
          feedback: i.feedbackNotes ?? "",
        }),
      "Saved.",
    ),
  );
}

export async function deleteInterviewAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() => runAs(userId, "interviews.delete", { interview: id }));
  if (state?.error) return state;
  revalidatePath("/", "layout");
  redirect("/interviews");
}

export async function addChecklistItemAction(
  interviewId: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(
      () => runAs(userId, "checklist.add", { interview: interviewId, text: str(fd, "text") }),
      "",
    ),
  );
}

export async function setChecklistItemDoneAction(
  id: string,
  isDone: boolean,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(() => runAs(userId, "checklist.done", { item: id, undo: !isDone }), ""),
  );
}

export async function deleteChecklistItemAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "checklist.remove", { item: id }), ""));
}
