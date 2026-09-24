"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import {
  addListItem,
  addListItemToBank,
  addProblemsToList,
  copyList,
  createList,
  deleteList,
  followList,
  moveListItem,
  removeListItem,
  unfollowList,
  updateList,
  type ListInput,
  type QuestionInput,
} from "@/db/repos/lists";
import { toActionState } from "@/lib/action-result";
import { str, text, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function listFromForm(fd: FormData): ListInput {
  return {
    title: str(fd, "title"),
    description: text(fd, "description"),
    visibility: str(fd, "visibility") as ListInput["visibility"],
  };
}

function questionFromForm(fd: FormData): QuestionInput {
  return {
    title: str(fd, "title"),
    url: str(fd, "url"),
    difficulty: str(fd, "difficulty") as QuestionInput["difficulty"],
    topic: str(fd, "topic"),
  };
}

function refresh() {
  revalidatePath("/", "layout");
}

export async function followListAction(listId: string): Promise<ActionState> {
  const userId = await requireUserId();
  let message = "";
  const state = await toActionState(async () => {
    const { added, alreadyHad } = await followList(await getDb(), userId, listId);
    message =
      added === 0
        ? "Following. You already had every question."
        : `Following. Added ${added} question${added === 1 ? "" : "s"} to your backlog${alreadyHad ? ` (${alreadyHad} you already had)` : ""}.`;
  });
  if (state?.error) return state;
  refresh();
  return { ok: true, message };
}

export async function unfollowListAction(listId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await toActionState(
    async () => await unfollowList(await getDb(), userId, listId),
    "Unfollowed. Your problems and history are kept.",
  );
  if (state?.ok) refresh();
  return state;
}

export async function addListItemAction(itemId: string): Promise<ActionState> {
  const userId = await requireUserId();
  let added = false;
  const state = await toActionState(async () => {
    added = (await addListItemToBank(await getDb(), userId, itemId)).added;
  });
  if (state?.error) return state;
  refresh();
  return { ok: true, message: added ? "Added to your backlog." : "Already in your bank." };
}

export async function createListAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  let id = "";
  const state = await toActionState(async () => {
    id = (await createList(await getDb(), userId, listFromForm(formData))).id;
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
  const state = await toActionState(
    async () => await updateList(await getDb(), userId, listId, listFromForm(formData)),
    "Saved.",
  );
  if (state?.ok) refresh();
  return state;
}

export async function deleteListAction(listId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await toActionState(async () => await deleteList(await getDb(), userId, listId));
  if (state?.error) return state;
  refresh();
  redirect("/lists");
}

export async function copyListAction(listId: string): Promise<ActionState> {
  const userId = await requireUserId();
  let id = "";
  const state = await toActionState(async () => {
    id = (await copyList(await getDb(), userId, listId)).id;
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
  const state = await toActionState(
    async () => await addListItem(await getDb(), userId, listId, questionFromForm(formData)),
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
  let message = "";
  const state = await toActionState(async () => {
    const { added, skipped } = await addProblemsToList(await getDb(), userId, listId, problemIds);
    message =
      added === 0
        ? "Those questions are already in the list."
        : `Added ${added} question${added === 1 ? "" : "s"}${skipped ? ` (${skipped} already there)` : ""}.`;
  });
  if (state?.error) return state;
  refresh();
  return { ok: true, message };
}

export async function removeListItemAction(itemId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await toActionState(
    async () => await removeListItem(await getDb(), userId, itemId),
  );
  if (state?.ok) refresh();
  return state;
}

export async function moveListItemAction(itemId: string, delta: number): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await toActionState(
    async () => await moveListItem(await getDb(), userId, itemId, delta),
  );
  if (state?.ok) refresh();
  return state;
}
