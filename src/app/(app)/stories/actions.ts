"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import { fromOperation } from "@/lib/action-result";
import { str, text, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function storyFromForm(fd: FormData) {
  return {
    title: str(fd, "title"),
    situation: text(fd, "situation"),
    task: text(fd, "task"),
    action: text(fd, "action"),
    result: text(fd, "result"),
    tags: str(fd, "tags")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
  };
}

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

export async function createStoryAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "stories.add", storyFromForm(fd)), "Added."));
}

export async function updateStoryAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(
      () => runAs(userId, "stories.update", { story: id, ...storyFromForm(fd) }),
      "Saved.",
    ),
  );
}

export async function deleteStoryAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "stories.delete", { story: id })));
}

export async function setInterviewStoriesAction(
  interviewId: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const ids = fd.getAll("storyIds").filter((v): v is string => typeof v === "string");
  return done(
    await fromOperation(
      () => runAs(userId, "interviews.stories", { interview: interviewId, stories: ids }),
      "Saved.",
    ),
  );
}
