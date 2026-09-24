import "server-only";
import { completeMatchingTasks } from "@/db/repos/plans";
import { importSdConcepts } from "@/db/repos/presets";
import { createConcept, deleteConcept, reviewConcept, updateConcept } from "@/db/repos/sd-concepts";
import { createPractice, deletePractice, updatePractice } from "@/db/repos/sd-practices";
import {
  createSdQuestion,
  deleteSdQuestion,
  listSdQuestions,
  updateSdQuestion,
} from "@/db/repos/sd-questions";
import type { OpContext } from "../context";
import { pickOne } from "../resolve";
import { resolveConcept, resolvePractice } from "../resolvers";
import type { HandlerMap } from "./types";

type Names =
  | "concepts.add"
  | "concepts.update"
  | "concepts.delete"
  | "concepts.review"
  | "concepts.import-presets"
  | "practice.log"
  | "practice.update"
  | "practice.delete"
  | "questions.add"
  | "questions.update"
  | "questions.delete";

export async function resolveQuestion(ctx: OpContext, q: string) {
  return pickOne(await listSdQuestions(ctx.db, ctx.userId), q, "question of yours", {
    id: (x) => x.id,
    names: (x) => [x.name],
    describe: (x) => ({ name: x.name, category: x.category }),
  });
}

export const sdWriteHandlers = {
  "concepts.add": async (ctx, input) => {
    const c = await createConcept(ctx.db, ctx.userId, {
      name: input.name,
      confidence: input.confidence,
      category: input.category ?? "",
      notes: input.notes ?? "",
      resourceLinks: input.links ?? [],
    });
    return { message: `Added concept "${c.name}".`, id: c.id };
  },

  "concepts.update": async (ctx, input) => {
    const c = await resolveConcept(ctx, input.concept);
    await updateConcept(ctx.db, ctx.userId, c.id, {
      name: input.name ?? c.name,
      confidence: input.confidence ?? c.confidence,
      category: input.category ?? c.category,
      notes: input.notes ?? c.notes,
      resourceLinks: input.links ?? c.resourceLinks,
    });
    return { message: `Saved "${input.name ?? c.name}".`, id: c.id };
  },

  "concepts.delete": async (ctx, input) => {
    const c = await resolveConcept(ctx, input.concept);
    await deleteConcept(ctx.db, ctx.userId, c.id);
    return { message: `Deleted concept "${c.name}".`, id: c.id };
  },

  "concepts.review": async (ctx, input) => {
    const c = await resolveConcept(ctx, input.concept);
    const today = await ctx.today();
    const date = input.date ? await ctx.date(input.date) : today;
    const after = await reviewConcept(ctx.db, ctx.userId, c.id, {
      date,
      confidence: input.confidence,
    });
    if (date === today)
      await completeMatchingTasks(ctx.db, ctx.userId, today, ["sd_concept_review"], c.id);
    return { message: `Reviewed "${c.name}" (confidence ${after.confidence}).`, id: c.id };
  },

  "concepts.import-presets": async (ctx) => {
    const { added, skipped } = await importSdConcepts(ctx.db, ctx.userId);
    return {
      message:
        added === 0
          ? "Every starter concept is already in your list."
          : `Added ${added} concept${added === 1 ? "" : "s"}${skipped ? `, skipped ${skipped} you already had` : ""}.`,
      added,
      skipped,
    };
  },

  "practice.log": async (ctx, input) => {
    const today = await ctx.today();
    const date = input.date ? await ctx.date(input.date) : today;
    const p = (await createPractice(
      ctx.db,
      ctx.userId,
      {
        problemName: input.question,
        date,
        selfRating: input.rating,
        missed: input.missed ?? "",
        notes: input.notes ?? "",
      },
      today,
    ))!;
    if (date === today)
      await completeMatchingTasks(ctx.db, ctx.userId, today, ["sd_practice"], null);
    return { message: `Logged practice on "${p.problemName}".`, id: p.id };
  },

  "practice.update": async (ctx, input) => {
    const p = await resolvePractice(ctx, input.entry);
    await updatePractice(
      ctx.db,
      ctx.userId,
      p.id,
      {
        problemName: input.question ?? p.problemName,
        date: input.date ? await ctx.date(input.date) : p.date,
        selfRating: input.rating ?? p.selfRating,
        missed: input.missed ?? p.missed,
        notes: input.notes ?? p.notes,
      },
      await ctx.today(),
    );
    return { message: "Saved.", id: p.id };
  },

  "practice.delete": async (ctx, input) => {
    const p = await resolvePractice(ctx, input.entry);
    await deletePractice(ctx.db, ctx.userId, p.id);
    return { message: "Practice entry deleted.", id: p.id };
  },

  "questions.add": async (ctx, input) => {
    const q = await createSdQuestion(ctx.db, ctx.userId, {
      name: input.name,
      difficulty: input.difficulty,
      category: input.category ?? "",
      notes: input.notes ?? "",
    });
    return { message: `Added "${q.name}" to your question bank.`, id: q.id };
  },

  "questions.update": async (ctx, input) => {
    const q = await resolveQuestion(ctx, input.question);
    await updateSdQuestion(ctx.db, ctx.userId, q.id, {
      name: input.name ?? q.name,
      difficulty: input.difficulty ?? q.difficulty,
      category: input.category ?? q.category,
      notes: input.notes ?? q.notes,
    });
    return { message: "Saved.", id: q.id };
  },

  "questions.delete": async (ctx, input) => {
    const q = await resolveQuestion(ctx, input.question);
    await deleteSdQuestion(ctx.db, ctx.userId, q.id);
    return { message: `Deleted "${q.name}".`, id: q.id };
  },
} satisfies HandlerMap<Names>;
