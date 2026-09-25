import "server-only";
import type { SearchHit } from "@/api/contract/insight";
import { listApplications } from "@/db/repos/applications";
import { listCompanies } from "@/db/repos/companies";
import { listContacts } from "@/db/repos/contacts";
import { listInterviews } from "@/db/repos/interviews";
import { browseLists } from "@/db/repos/lists";
import { listPatterns } from "@/db/repos/patterns";
import { getOrCreatePlan, getPlan } from "@/db/repos/plans";
import { listProblems } from "@/db/repos/problems";
import { listConcepts } from "@/db/repos/sd-concepts";
import { listStories } from "@/db/repos/stories";
import { dashboardStats, weekReview } from "@/lib/insights";
import { plannerExtras } from "@/lib/planner-extras";
import type { HandlerMap } from "./types";

type Names = "stats" | "weekly.show" | "plan.show" | "settings.show" | "search";

const MAX_HITS_PER_TYPE = 10;

export const insightReadHandlers = {
  stats: async (ctx) => dashboardStats(ctx.db, ctx.userId, await ctx.settings(), await ctx.today()),

  "weekly.show": async (ctx, input) =>
    weekReview(
      ctx.db,
      ctx.userId,
      await ctx.settings(),
      input.week ? await ctx.date(input.week, "week") : await ctx.today(),
    ),

  "plan.show": async (ctx, input) => {
    const today = await ctx.today();
    const date = input.date ? await ctx.date(input.date) : today;
    if (date === today) {
      return getOrCreatePlan(
        ctx.db,
        ctx.userId,
        await ctx.settings(),
        today,
        await plannerExtras(ctx.db, ctx.userId),
      );
    }
    return getPlan(ctx.db, ctx.userId, date);
  },

  "settings.show": (ctx) => ctx.settings(),

  search: async (ctx, input) => {
    const q = input.text.toLowerCase();
    const has = (...fields: (string | null | undefined)[]) =>
      fields.some((f) => f?.toLowerCase().includes(q));
    const { db, userId } = ctx;
    const hits: SearchHit[] = [];
    const add = (items: SearchHit[]) => hits.push(...items.slice(0, MAX_HITS_PER_TYPE));
    add(
      (await listProblems(db, userId, { search: input.text })).map((p) => ({
        type: "problem",
        id: p.id,
        title: p.title,
        detail: `${p.difficulty} · ${p.status}`,
      })),
    );
    add(
      (await listPatterns(db, userId))
        .filter((p) => has(p.name))
        .map((p) => ({
          type: "pattern",
          id: p.id,
          title: p.name,
          detail: `${p.problemCount} problems`,
        })),
    );
    add(
      (await listConcepts(db, userId))
        .filter((c) => has(c.name, c.category))
        .map((c) => ({
          type: "concept",
          id: c.id,
          title: c.name,
          detail: `${c.category} · confidence ${c.confidence}`,
        })),
    );
    add(
      (await listCompanies(db, userId))
        .filter((c) => has(c.name))
        .map((c) => ({ type: "company", id: c.id, title: c.name, detail: `tier ${c.tier}` })),
    );
    add(
      (await listApplications(db, userId))
        .filter((a) => has(a.companyName, a.role))
        .map((a) => ({
          type: "application",
          id: a.id,
          title: `${a.companyName} — ${a.role}`,
          detail: a.stage,
        })),
    );
    add(
      (await listInterviews(db, userId))
        .filter((i) => has(i.companyName, i.role, i.roundType))
        .map((i) => ({
          type: "interview",
          id: i.id,
          title: `${i.companyName} ${i.roundType}`,
          detail: `${i.scheduledDate} · ${i.outcome}`,
        })),
    );
    add(
      (await listContacts(db, userId))
        .filter((c) => has(c.name, c.companyName, c.role))
        .map((c) => ({ type: "contact", id: c.id, title: c.name, detail: c.companyName ?? "" })),
    );
    add(
      (await listStories(db, userId, { search: input.text })).map((s) => ({
        type: "story",
        id: s.id,
        title: s.title,
        detail: s.tags.join(", "),
      })),
    );
    add(
      (await browseLists(db, userId, input.text)).map((l) => ({
        type: "list",
        id: l.id,
        title: l.title,
        detail: `${l.itemCount} questions`,
      })),
    );
    return hits;
  },
} satisfies HandlerMap<Names>;
