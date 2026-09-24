import "server-only";
import { conceptReviewOrder } from "@/core/system-design";
import { listConceptReviews, listConcepts } from "@/db/repos/sd-concepts";
import { listPractices } from "@/db/repos/sd-practices";
import { listSdQuestions } from "@/db/repos/sd-questions";
import { SD_QUESTIONS } from "@/presets/sd-data";
import type { QuestionBankEntry } from "@/api/contract/sd";
import { resolveConcept } from "../resolvers";
import type { HandlerMap } from "./types";

type Names = "concepts.list" | "concepts.show" | "practice.list" | "questions.list";

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const sdReadHandlers = {
  "concepts.list": async (ctx, input) => {
    const all = (await listConcepts(ctx.db, ctx.userId)).filter(
      (c) => !input.category || same(c.category, input.category),
    );
    return input.needsReview ? conceptReviewOrder(all) : all;
  },

  "concepts.show": async (ctx, input) => {
    const concept = await resolveConcept(ctx, input.concept);
    const reviews = (await listConceptReviews(ctx.db, ctx.userId)).filter(
      (r) => r.conceptId === concept.id,
    );
    return { concept, reviews };
  },

  "practice.list": async (ctx, input) =>
    (await listPractices(ctx.db, ctx.userId)).filter(
      (p) => !input.question || same(p.problemName, input.question),
    ),

  "questions.list": async (ctx, input) => {
    const practice = await listPractices(ctx.db, ctx.userId);
    const stats = new Map<string, { count: number; last: string | null }>();
    for (const p of practice) {
      const key = p.problemName.trim().toLowerCase();
      const s = stats.get(key) ?? { count: 0, last: null };
      s.count += 1;
      if (!s.last || p.date > s.last) s.last = p.date;
      stats.set(key, s);
    }
    const bank: QuestionBankEntry[] = SD_QUESTIONS.map(([name, category, difficulty]) => {
      const s = stats.get(name.toLowerCase());
      return {
        id: null,
        name,
        category,
        difficulty,
        practised: s?.count ?? 0,
        lastPractised: s?.last ?? null,
        custom: false,
      };
    });
    for (const q of await listSdQuestions(ctx.db, ctx.userId)) {
      const s = stats.get(q.name.toLowerCase());
      bank.push({
        id: q.id,
        name: q.name,
        category: q.category || "My questions",
        difficulty: q.difficulty,
        practised: s?.count ?? 0,
        lastPractised: s?.last ?? null,
        custom: true,
      });
    }
    return bank
      .filter((q) => !input.category || same(q.category, input.category))
      .filter((q) => !input.unpractised || q.practised === 0);
  },
} satisfies HandlerMap<Names>;
