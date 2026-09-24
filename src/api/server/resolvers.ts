import "server-only";
import { listApplications } from "@/db/repos/applications";
import { listCompanies } from "@/db/repos/companies";
import { listContacts } from "@/db/repos/contacts";
import { listInterviews } from "@/db/repos/interviews";
import { browseLists } from "@/db/repos/lists";
import { listMocks } from "@/db/repos/mocks";
import { listOffers } from "@/db/repos/offers";
import { listPatterns } from "@/db/repos/patterns";
import { listProblems } from "@/db/repos/problems";
import { listConcepts } from "@/db/repos/sd-concepts";
import { listPractices } from "@/db/repos/sd-practices";
import { listStories } from "@/db/repos/stories";
import type { OpContext } from "./context";
import { ApiError } from "./errors";
import { pickOne } from "./resolve";

/**
 * Turn what the user typed (an id, a name, or a unique part of one) into one of *their*
 * records. Every lookup starts from the caller's own rows, so another user's id simply
 * isn't found.
 */

export async function resolveProblem(ctx: OpContext, q: string) {
  return pickOne(await listProblems(ctx.db, ctx.userId), q, "problem", {
    id: (p) => p.id,
    names: (p) => [p.title],
    describe: (p) => ({ title: p.title, difficulty: p.difficulty, status: p.status }),
  });
}

export async function resolvePattern(ctx: OpContext, q: string) {
  return pickOne(await listPatterns(ctx.db, ctx.userId), q, "pattern", {
    id: (p) => p.id,
    names: (p) => [p.name],
    describe: (p) => ({ name: p.name }),
  });
}

export async function resolveConcept(ctx: OpContext, q: string) {
  return pickOne(await listConcepts(ctx.db, ctx.userId), q, "concept", {
    id: (c) => c.id,
    names: (c) => [c.name],
    describe: (c) => ({ name: c.name, category: c.category }),
  });
}

export async function resolveCompany(ctx: OpContext, q: string, { partial = true } = {}) {
  return pickOne(await listCompanies(ctx.db, ctx.userId), q, "company", {
    id: (c) => c.id,
    names: (c) => [c.name],
    describe: (c) => ({ name: c.name, tier: c.tier }),
    partial,
  });
}

export async function resolveApplication(ctx: OpContext, q: string) {
  return pickOne(await listApplications(ctx.db, ctx.userId), q, "application", {
    id: (a) => a.id,
    names: (a) => [a.companyName, `${a.companyName} ${a.role}`, a.role],
    describe: (a) => ({ company: a.companyName, role: a.role, stage: a.stage }),
  });
}

export async function resolveInterview(ctx: OpContext, q: string) {
  const all = await listInterviews(ctx.db, ctx.userId);
  const opts = {
    id: (i: (typeof all)[number]) => i.id,
    names: (i: (typeof all)[number]) => [
      i.companyName,
      `${i.companyName} ${i.role}`,
      `${i.companyName} ${i.roundType}`,
    ],
    describe: (i: (typeof all)[number]) => ({
      company: i.companyName,
      role: i.role,
      round: i.roundType,
      date: i.scheduledDate,
      outcome: i.outcome,
    }),
  };
  try {
    return pickOne(all, q, "interview", opts);
  } catch (error) {
    // "stripe" with several Stripe interviews: the one still to come, if there's exactly one.
    if (!(error instanceof ApiError) || error.code !== "ambiguous") throw error;
    const today = await ctx.today();
    const upcoming = all.filter((i) => i.outcome === "pending" && i.scheduledDate >= today);
    try {
      return pickOne(upcoming, q, "interview", opts);
    } catch {
      throw error;
    }
  }
}

export async function resolveStory(ctx: OpContext, q: string) {
  return pickOne(await listStories(ctx.db, ctx.userId), q, "story", {
    id: (s) => s.id,
    names: (s) => [s.title],
    describe: (s) => ({ title: s.title, tags: s.tags }),
  });
}

export async function resolveContact(ctx: OpContext, q: string) {
  return pickOne(await listContacts(ctx.db, ctx.userId), q, "contact", {
    id: (c) => c.id,
    names: (c) => [c.name, ...(c.companyName ? [`${c.name} ${c.companyName}`] : [])],
    describe: (c) => ({ name: c.name, company: c.companyName }),
  });
}

export async function resolveList(ctx: OpContext, q: string) {
  return pickOne(await browseLists(ctx.db, ctx.userId), q, "list", {
    id: (l) => l.id,
    names: (l) => [l.title],
    describe: (l) => ({ title: l.title, owner: l.ownerName }),
  });
}

export async function resolveOffer(ctx: OpContext, q: string) {
  return pickOne(await listOffers(ctx.db, ctx.userId), q, "offer", {
    id: (o) => o.id,
    names: (o) => [o.companyName, `${o.companyName} ${o.role}`],
    describe: (o) => ({ company: o.companyName, role: o.role }),
  });
}

export async function resolveMock(ctx: OpContext, q: string) {
  return pickOne(await listMocks(ctx.db, ctx.userId), q, "mock interview", {
    id: (m) => m.id,
    names: () => [],
    describe: (m) => ({ date: m.date, type: m.type }),
  });
}

export async function resolvePractice(ctx: OpContext, q: string) {
  return pickOne(await listPractices(ctx.db, ctx.userId), q, "practice entry", {
    id: (p) => p.id,
    names: () => [],
    describe: (p) => ({ question: p.problemName, date: p.date }),
  });
}
