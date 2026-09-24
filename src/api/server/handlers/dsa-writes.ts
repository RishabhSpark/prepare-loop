import "server-only";
import { and, eq } from "drizzle-orm";
import type { ProblemWithPatterns } from "@/db/repos/problems";
import { deleteAttempt, logAttempt, unmasterProblem, updateAttempt } from "@/db/repos/attempts";
import {
  addListItem,
  addListItemToBank,
  addProblemsToList,
  copyList,
  createList,
  deleteList,
  followList,
  moveListItem,
  myLists,
  removeListItem,
  unfollowList,
  updateList,
} from "@/db/repos/lists";
import {
  createPattern,
  deletePattern,
  movePattern,
  renamePattern,
  setPatternStudyStatus,
} from "@/db/repos/patterns";
import { completeMatchingTasks } from "@/db/repos/plans";
import { createProblem, deleteProblem, getProblem, updateProblem } from "@/db/repos/problems";
import { attempts } from "@/db/schema";
import type { OpContext } from "../context";
import { ApiError } from "../errors";
import { pickOne } from "../resolve";
import { resolveList, resolvePattern, resolveProblem } from "../resolvers";
import type { HandlerMap } from "./types";

type Names =
  | "problems.add"
  | "problems.update"
  | "problems.delete"
  | "problems.unmaster"
  | "attempts.log"
  | "attempts.update"
  | "attempts.delete"
  | "patterns.add"
  | "patterns.rename"
  | "patterns.status"
  | "patterns.move"
  | "patterns.delete"
  | "lists.follow"
  | "lists.unfollow"
  | "lists.create"
  | "lists.update"
  | "lists.delete"
  | "lists.copy"
  | "lists.add-question"
  | "lists.add-problems"
  | "lists.take-item"
  | "lists.remove-item"
  | "lists.move-item";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

async function patternIds(ctx: OpContext, refs: string[] | undefined) {
  if (!refs) return undefined;
  const ids: string[] = [];
  for (const ref of refs) ids.push((await resolvePattern(ctx, ref)).id);
  return ids;
}

/** Only the caller's own lists can be edited. */
async function resolveMyList(ctx: OpContext, q: string) {
  return pickOne(await myLists(ctx.db, ctx.userId), q, "list of yours", {
    id: (l) => l.id,
    names: (l) => [l.title],
    describe: (l) => ({ title: l.title }),
  });
}

async function ownAttempt(ctx: OpContext, id: string) {
  const row = (
    await ctx.db
      .select()
      .from(attempts)
      .where(and(eq(attempts.id, id), eq(attempts.userId, ctx.userId)))
  )[0];
  if (!row) throw new ApiError("not_found", "Attempt not found");
  return row;
}

/** What happened to the schedule, in words. */
export function scheduleMessage(
  p: Pick<ProblemWithPatterns, "status" | "nextReviewDate" | "title"> | null,
) {
  if (!p) return "Logged.";
  if (p.status === "mastered") {
    return p.nextReviewDate
      ? `${p.title}: mastered — maintenance check on ${p.nextReviewDate}.`
      : `${p.title}: mastered — it leaves the review queue.`;
  }
  return p.nextReviewDate
    ? `${p.title}: next review on ${p.nextReviewDate}.`
    : `${p.title}: logged.`;
}

export const dsaWriteHandlers = {
  "problems.add": async (ctx, input) => {
    const p = await createProblem(ctx.db, ctx.userId, {
      title: input.title,
      url: input.url ?? "",
      difficulty: input.difficulty,
      patternIds: (await patternIds(ctx, input.patterns)) ?? [],
      keyIdeaNotes: input.keyIdea ?? "",
    });
    return { message: `Added "${p.title}" to your backlog.`, id: p.id };
  },

  "problems.update": async (ctx, input) => {
    const p = await resolveProblem(ctx, input.problem);
    await updateProblem(ctx.db, ctx.userId, p.id, {
      title: input.title ?? p.title,
      url: input.url ?? p.url ?? "",
      difficulty: input.difficulty ?? p.difficulty,
      patternIds: (await patternIds(ctx, input.patterns)) ?? p.patterns.map((x) => x.id),
      keyIdeaNotes: input.keyIdea ?? p.keyIdeaNotes,
    });
    return { message: `Saved "${input.title ?? p.title}".`, id: p.id };
  },

  "problems.delete": async (ctx, input) => {
    const p = await resolveProblem(ctx, input.problem);
    await deleteProblem(ctx.db, ctx.userId, p.id);
    return { message: `Deleted "${p.title}".`, id: p.id };
  },

  "problems.unmaster": async (ctx, input) => {
    const p = await resolveProblem(ctx, input.problem);
    await unmasterProblem(ctx.db, ctx.userId, p.id, await ctx.today());
    return { message: `"${p.title}" is back in the revision queue.`, id: p.id };
  },

  "attempts.log": async (ctx, input) => {
    const p = await resolveProblem(ctx, input.problem);
    const settings = await ctx.settings();
    const today = await ctx.today();
    const date = input.date ? await ctx.date(input.date) : today;
    const attempt = await logAttempt(
      ctx.db,
      ctx.userId,
      p.id,
      { date, result: input.result, minutes: input.minutes ?? null, notes: input.notes ?? "" },
      { today, config: settings },
    );
    // Logging today's work ticks off the plan task for it.
    const tasksCompleted =
      date === today
        ? await completeMatchingTasks(
            ctx.db,
            ctx.userId,
            today,
            ["new_problem", "revision"],
            p.id,
            input.minutes ?? null,
          )
        : 0;
    const after = await getProblem(ctx.db, ctx.userId, p.id);
    return {
      message: scheduleMessage(after) + (tasksCompleted ? " Plan task done." : ""),
      id: attempt.id,
      status: after?.status ?? p.status,
      nextReviewDate: after?.nextReviewDate ?? null,
      tasksCompleted,
    };
  },

  "attempts.update": async (ctx, input) => {
    const a = await ownAttempt(ctx, input.attempt);
    await updateAttempt(
      ctx.db,
      ctx.userId,
      a.id,
      {
        date: input.date ? await ctx.date(input.date) : a.date,
        result: input.result ?? a.result,
        minutes: input.minutes ?? a.minutes,
        notes: input.notes ?? a.notes,
      },
      { today: await ctx.today(), config: await ctx.settings() },
    );
    return { message: "Attempt updated.", id: a.id };
  },

  "attempts.delete": async (ctx, input) => {
    const a = await ownAttempt(ctx, input.attempt);
    await deleteAttempt(ctx.db, ctx.userId, a.id, { config: await ctx.settings() });
    return { message: "Attempt deleted.", id: a.id };
  },

  "patterns.add": async (ctx, input) => {
    const p = (await createPattern(ctx.db, ctx.userId, input.name))!;
    return { message: `Added pattern "${p.name}".`, id: p.id };
  },

  "patterns.rename": async (ctx, input) => {
    const p = await resolvePattern(ctx, input.pattern);
    await renamePattern(ctx.db, ctx.userId, p.id, input.name);
    return { message: `Renamed "${p.name}" to "${input.name.trim()}".`, id: p.id };
  },

  "patterns.status": async (ctx, input) => {
    const p = await resolvePattern(ctx, input.pattern);
    await setPatternStudyStatus(ctx.db, ctx.userId, p.id, input.status);
    return { message: `"${p.name}" is now ${input.status.replace("_", " ")}.`, id: p.id };
  },

  "patterns.move": async (ctx, input) => {
    const p = await resolvePattern(ctx, input.pattern);
    await movePattern(ctx.db, ctx.userId, p.id, input.by);
    return { message: `Moved "${p.name}".`, id: p.id };
  },

  "patterns.delete": async (ctx, input) => {
    const p = await resolvePattern(ctx, input.pattern);
    await deletePattern(ctx.db, ctx.userId, p.id);
    return { message: `Deleted pattern "${p.name}".`, id: p.id };
  },

  "lists.follow": async (ctx, input) => {
    const l = await resolveList(ctx, input.list);
    const { added, alreadyHad } = await followList(ctx.db, ctx.userId, l.id);
    return {
      message:
        added === 0
          ? `Following "${l.title}". You already had every question.`
          : `Following "${l.title}". Added ${plural(added, "question")} to your backlog${alreadyHad ? ` (${alreadyHad} you already had)` : ""}.`,
      id: l.id,
      added,
      alreadyHad,
    };
  },

  "lists.unfollow": async (ctx, input) => {
    const l = await resolveList(ctx, input.list);
    await unfollowList(ctx.db, ctx.userId, l.id);
    return { message: `Unfollowed "${l.title}". Your problems and history are kept.`, id: l.id };
  },

  "lists.create": async (ctx, input) => {
    const l = await createList(ctx.db, ctx.userId, {
      title: input.title,
      description: input.description ?? "",
      visibility: input.visibility ?? "private",
    });
    return { message: `Created list "${l.title}".`, id: l.id };
  },

  "lists.update": async (ctx, input) => {
    const l = await resolveMyList(ctx, input.list);
    await updateList(ctx.db, ctx.userId, l.id, {
      title: input.title ?? l.title,
      description: input.description ?? l.description,
      visibility: input.visibility ?? l.visibility,
    });
    return { message: "Saved.", id: l.id };
  },

  "lists.delete": async (ctx, input) => {
    const l = await resolveMyList(ctx, input.list);
    await deleteList(ctx.db, ctx.userId, l.id);
    return { message: `Deleted list "${l.title}".`, id: l.id };
  },

  "lists.copy": async (ctx, input) => {
    const l = await resolveList(ctx, input.list);
    const copy = await copyList(ctx.db, ctx.userId, l.id);
    return { message: `Copied to "${copy.title}".`, id: copy.id };
  },

  "lists.add-question": async (ctx, input) => {
    const l = await resolveMyList(ctx, input.list);
    await addListItem(ctx.db, ctx.userId, l.id, {
      title: input.title,
      url: input.url ?? "",
      difficulty: input.difficulty,
      topic: input.topic ?? "",
    });
    return { message: `Added "${input.title}" to "${l.title}".`, id: l.id };
  },

  "lists.add-problems": async (ctx, input) => {
    const l = await resolveMyList(ctx, input.list);
    const ids: string[] = [];
    for (const ref of input.problems) ids.push((await resolveProblem(ctx, ref)).id);
    const { added, skipped } = await addProblemsToList(ctx.db, ctx.userId, l.id, ids);
    return {
      message:
        added === 0
          ? "Those questions are already in the list."
          : `Added ${plural(added, "question")}${skipped ? ` (${skipped} already there)` : ""}.`,
      id: l.id,
      added,
      skipped,
    };
  },

  "lists.take-item": async (ctx, input) => {
    const { problemId, added } = await addListItemToBank(ctx.db, ctx.userId, input.item);
    return {
      message: added ? "Added to your backlog." : "Already in your bank.",
      id: problemId,
      problemId,
      added,
    };
  },

  "lists.remove-item": async (ctx, input) => {
    await removeListItem(ctx.db, ctx.userId, input.item);
    return { message: "Removed from the list.", id: input.item };
  },

  "lists.move-item": async (ctx, input) => {
    await moveListItem(ctx.db, ctx.userId, input.item, input.by);
    return { message: "Moved.", id: input.item };
  },
} satisfies HandlerMap<Names>;
