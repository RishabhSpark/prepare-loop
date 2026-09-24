import "server-only";
import type { OfferWithTotals } from "@/api/contract/jobs";
import { bestOffers, offerTotals } from "@/core/offers";
import type { Db } from "@/db/client";
import {
  countApplicationsByCompany,
  listApplications,
  listStageEvents,
} from "@/db/repos/applications";
import { listCompanies } from "@/db/repos/companies";
import { listContacts } from "@/db/repos/contacts";
import { countPendingSuggestions, listPendingSuggestions } from "@/db/repos/email";
import { getGmailStatus } from "@/db/repos/gmail";
import { getInterview, listInterviews } from "@/db/repos/interviews";
import { listMocks } from "@/db/repos/mocks";
import { listOffers } from "@/db/repos/offers";
import { listStories, listTags, storyIdsByInterview } from "@/db/repos/stories";
import { ApiError } from "../errors";
import { resolveApplication, resolveCompany, resolveInterview, resolveStory } from "../resolvers";
import type { HandlerMap } from "./types";

type Names =
  | "applications.list"
  | "applications.show"
  | "companies.list"
  | "companies.show"
  | "contacts.list"
  | "interviews.list"
  | "interviews.show"
  | "stories.list"
  | "stories.show"
  | "stories.tags"
  | "mocks.list"
  | "offers.list"
  | "inbox.list"
  | "inbox.status";

async function offersWithTotals(db: Db, userId: string): Promise<OfferWithTotals[]> {
  const offers = await listOffers(db, userId);
  const best = bestOffers(offers);
  return offers.map((o) => ({
    ...o,
    ...offerTotals(o),
    bestAnnual: best.annual === o.id,
    bestFirstYear: best.firstYear === o.id,
  }));
}

const byWhen = (a: { scheduledDate: string; scheduledTime: string | null }, b: typeof a) =>
  `${a.scheduledDate} ${a.scheduledTime ?? ""}`.localeCompare(
    `${b.scheduledDate} ${b.scheduledTime ?? ""}`,
  );

export const jobsReadHandlers = {
  "applications.list": async (ctx, input) => {
    const companyId = input.company ? (await resolveCompany(ctx, input.company)).id : undefined;
    return (await listApplications(ctx.db, ctx.userId)).filter(
      (a) => (!input.stage || a.stage === input.stage) && (!companyId || a.companyId === companyId),
    );
  },

  "applications.show": async (ctx, input) => {
    const application = await resolveApplication(ctx, input.application);
    const { db, userId } = ctx;
    return {
      application,
      history: await listStageEvents(db, userId, application.id),
      interviews: (await listInterviews(db, userId, { applicationId: application.id })).sort(
        byWhen,
      ),
      offer:
        (await offersWithTotals(db, userId)).find((o) => o.applicationId === application.id) ??
        null,
      contacts: await listContacts(db, userId, { companyId: application.companyId }),
    };
  },

  "companies.list": async (ctx) => {
    const counts = await countApplicationsByCompany(ctx.db, ctx.userId);
    return (await listCompanies(ctx.db, ctx.userId)).map((c) => ({
      ...c,
      applicationCount: counts.get(c.id) ?? 0,
    }));
  },

  "companies.show": async (ctx, input) => {
    const company = await resolveCompany(ctx, input.company);
    return {
      company,
      applications: (await listApplications(ctx.db, ctx.userId)).filter(
        (a) => a.companyId === company.id,
      ),
      contacts: await listContacts(ctx.db, ctx.userId, { companyId: company.id }),
    };
  },

  "contacts.list": async (ctx, input) => {
    const companyId = input.company ? (await resolveCompany(ctx, input.company)).id : undefined;
    return listContacts(ctx.db, ctx.userId, companyId ? { companyId } : {});
  },

  "interviews.list": async (ctx, input) => {
    const applicationId = input.application
      ? (await resolveApplication(ctx, input.application)).id
      : undefined;
    const today = input.upcoming ? await ctx.today() : null;
    return (await listInterviews(ctx.db, ctx.userId, applicationId ? { applicationId } : {}))
      .filter((i) => !today || (i.outcome === "pending" && i.scheduledDate >= today))
      .sort(byWhen);
  },

  "interviews.show": async (ctx, input) => {
    const { id } = await resolveInterview(ctx, input.interview);
    const detail = await getInterview(ctx.db, ctx.userId, id);
    if (!detail) throw new ApiError("not_found", "Interview not found");
    const storyIds = new Set((await storyIdsByInterview(ctx.db, ctx.userId)).get(id) ?? []);
    const stories = (await listStories(ctx.db, ctx.userId)).filter((s) => storyIds.has(s.id));
    return { ...detail, stories };
  },

  "stories.list": (ctx, input) =>
    listStories(ctx.db, ctx.userId, { tag: input.tag, search: input.search }),

  "stories.show": async (ctx, input) => {
    const story = await resolveStory(ctx, input.story);
    const byInterview = await storyIdsByInterview(ctx.db, ctx.userId);
    const interviews = (await listInterviews(ctx.db, ctx.userId))
      .filter((i) => byInterview.get(i.id)?.includes(story.id))
      .sort(byWhen);
    return { ...story, interviews };
  },

  "stories.tags": (ctx) => listTags(ctx.db, ctx.userId),

  "mocks.list": (ctx) => listMocks(ctx.db, ctx.userId),

  "offers.list": (ctx) => offersWithTotals(ctx.db, ctx.userId),

  "inbox.list": (ctx) => listPendingSuggestions(ctx.db, ctx.userId),

  "inbox.status": async (ctx) => {
    const gmail = await getGmailStatus(ctx.db, ctx.userId);
    return {
      connected: gmail !== null,
      googleEmail: gmail?.googleEmail ?? null,
      lastSyncedAt: gmail?.lastSyncedAt?.toISOString() ?? null,
      pendingSuggestions: await countPendingSuggestions(ctx.db, ctx.userId),
    };
  },
} satisfies HandlerMap<Names>;
