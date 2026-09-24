import "server-only";
import { listAttempts } from "@/db/repos/attempts";
import { browseLists, followedLists, getListDetail, problemIdsInList } from "@/db/repos/lists";
import { listPatterns } from "@/db/repos/patterns";
import { listDueProblems, listProblems } from "@/db/repos/problems";
import type { ListSummary } from "@/db/repos/lists";
import { resolveList, resolvePattern, resolveProblem } from "../resolvers";
import type { HandlerMap } from "./types";

type Names =
  | "problems.list"
  | "problems.show"
  | "problems.due"
  | "attempts.list"
  | "patterns.list"
  | "lists.browse"
  | "lists.following"
  | "lists.show";

/** Drops the owner's user id (other people's public lists must not reveal it). */
function publicList<T extends ListSummary>(list: T, viewerId: string) {
  const { userId, ...rest } = list;
  return { ...rest, mine: userId === viewerId, builtIn: userId === null };
}

export const dsaReadHandlers = {
  "problems.list": async (ctx, input) => {
    const patternId = input.pattern ? (await resolvePattern(ctx, input.pattern)).id : undefined;
    const rows = await listProblems(ctx.db, ctx.userId, {
      status: input.status,
      difficulty: input.difficulty,
      search: input.search,
      patternId,
      dueOn: input.due ? await ctx.today() : undefined,
    });
    if (!input.list) return rows;
    const inList = new Set(
      await problemIdsInList(ctx.db, ctx.userId, (await resolveList(ctx, input.list)).id),
    );
    return rows.filter((p) => inList.has(p.id));
  },

  "problems.show": async (ctx, input) => {
    const problem = await resolveProblem(ctx, input.problem);
    return { problem, attempts: await listAttempts(ctx.db, ctx.userId, problem.id) };
  },

  "problems.due": async (ctx) => listDueProblems(ctx.db, ctx.userId, await ctx.today()),

  "attempts.list": async (ctx, input) =>
    listAttempts(ctx.db, ctx.userId, (await resolveProblem(ctx, input.problem)).id),

  "patterns.list": (ctx) => listPatterns(ctx.db, ctx.userId),

  "lists.browse": async (ctx, input) =>
    (await browseLists(ctx.db, ctx.userId, input.search ?? "")).map((l) =>
      publicList(l, ctx.userId),
    ),

  "lists.following": async (ctx) =>
    (await followedLists(ctx.db, ctx.userId)).map((l) => publicList(l, ctx.userId)),

  "lists.show": async (ctx, input) => {
    const detail = await getListDetail(ctx.db, ctx.userId, (await resolveList(ctx, input.list)).id);
    return { ...detail, list: publicList(detail.list, ctx.userId) };
  },
} satisfies HandlerMap<Names>;
