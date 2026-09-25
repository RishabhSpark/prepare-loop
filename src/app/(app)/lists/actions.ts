"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { runAs } from "@/api/server/run";
import type { ListVisibility } from "@/core/domain";
import { fromOperation, toActionState } from "@/lib/action-result";
import { str, text, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function listFromForm(fd: FormData) {
  return {
    title: str(fd, "title"),
    description: text(fd, "description"),
    visibility: (str(fd, "visibility") || "private") as ListVisibility,
  };
}

function refresh() {
  revalidatePath("/", "layout");
}

export async function followListAction(listId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() => runAs(userId, "lists.follow", { list: listId }));
  if (state?.ok) refresh();
  return state;
}

export async function unfollowListAction(listId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(
    () => runAs(userId, "lists.unfollow", { list: listId }),
    "Unfollowed. Your problems and history are kept.",
  );
  if (state?.ok) refresh();
  return state;
}

export async function addListItemAction(itemId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() => runAs(userId, "lists.take-item", { item: itemId }));
  if (state?.ok) refresh();
  return state;
}

export async function createListAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  let id = "";
  const state = await toActionState(async () => {
    id = (await runAs(userId, "lists.create", listFromForm(formData))).id;
  });
  if (state?.error) return state;
  refresh();
  redirect(`/lists/${id}`);
}

export async function updateListAction(
  listId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(
    () => runAs(userId, "lists.update", { list: listId, ...listFromForm(formData) }),
    "Saved.",
  );
  if (state?.ok) refresh();
  return state;
}

export async function deleteListAction(listId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() => runAs(userId, "lists.delete", { list: listId }));
  if (state?.error) return state;
  refresh();
  redirect("/lists");
}

export async function copyListAction(listId: string): Promise<ActionState> {
  const userId = await requireUserId();
  let id = "";
  const state = await toActionState(async () => {
    id = (await runAs(userId, "lists.copy", { list: listId })).id;
  });
  if (state?.error) return state;
  refresh();
  redirect(`/lists/${id}`);
}

export async function addQuestionAction(
  listId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(
    () =>
      runAs(userId, "lists.add-question", {
        list: listId,
        title: str(formData, "title"),
        url: str(formData, "url"),
        difficulty: str(formData, "difficulty") as "easy" | "medium" | "hard",
        topic: str(formData, "topic"),
      }),
    "Added to the list.",
  );
  if (state?.ok) refresh();
  return state;
}

export async function addProblemsToListAction(
  listId: string,
  problemIds: string[],
): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() =>
    runAs(userId, "lists.add-problems", { list: listId, problems: problemIds }),
  );
  if (state?.ok) refresh();
  return state;
}

export async function removeListItemAction(itemId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() => runAs(userId, "lists.remove-item", { item: itemId }));
  if (state?.ok) refresh();
  return state;
}

export async function moveListItemAction(itemId: string, delta: number): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() =>
    runAs(userId, "lists.move-item", { item: itemId, by: delta }),
  );
  if (state?.ok) refresh();
  return state;
}
