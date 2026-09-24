import "server-only";
import { nextFollowUp } from "@/core/pipeline";
import {
  createApplication,
  deleteApplication,
  moveApplication,
  setFollowUp,
  updateApplication,
} from "@/db/repos/applications";
import { createCompany, deleteCompany, updateCompany } from "@/db/repos/companies";
import { createContact, deleteContact, markContacted, updateContact } from "@/db/repos/contacts";
import { approveSuggestion, rejectSuggestion } from "@/db/repos/email";
import { deleteGmailConnection, loadGmailTokens } from "@/db/repos/gmail";
import {
  addChecklistItem,
  createInterview,
  deleteChecklistItem,
  deleteInterview,
  getInterview,
  setChecklistItemDone,
  updateInterview,
} from "@/db/repos/interviews";
import { createMock, deleteMock, updateMock } from "@/db/repos/mocks";
import { createOffer, deleteOffer, updateOffer } from "@/db/repos/offers";
import { completeMatchingTasks } from "@/db/repos/plans";
import { createStory, deleteStory, setInterviewStories, updateStory } from "@/db/repos/stories";
import { syncEmail } from "@/server/email-sync";
import { gmailClientFor } from "@/server/gmail-session";
import { GoogleAuthError, revokeToken } from "@/server/google";
import { HttpError } from "@/server/http";
import { extractJobEmail, llmConfig } from "@/server/llm";
import type { OpContext } from "../context";
import { ApiError } from "../errors";
import {
  resolveApplication,
  resolveCompany,
  resolveContact,
  resolveInterview,
  resolveMock,
  resolveOffer,
  resolvePattern,
  resolveStory,
} from "../resolvers";
import type { HandlerMap } from "./types";

type Names =
  | "companies.add"
  | "companies.update"
  | "companies.delete"
  | "applications.add"
  | "applications.update"
  | "applications.move"
  | "applications.follow-up"
  | "applications.delete"
  | "contacts.add"
  | "contacts.update"
  | "contacts.contacted"
  | "contacts.delete"
  | "interviews.add"
  | "interviews.update"
  | "interviews.delete"
  | "checklist.add"
  | "checklist.done"
  | "checklist.remove"
  | "interviews.stories"
  | "stories.add"
  | "stories.update"
  | "stories.delete"
  | "mocks.add"
  | "mocks.update"
  | "mocks.delete"
  | "offers.add"
  | "offers.update"
  | "offers.delete"
  | "inbox.sync"
  | "inbox.approve"
  | "inbox.reject"
  | "inbox.disconnect";

const optionalDate = async (ctx: OpContext, value: string | undefined, fallback: string | null) =>
  value === undefined ? fallback : value.trim() === "" ? null : await ctx.date(value);

async function patternIds(ctx: OpContext, refs: string[]) {
  const ids: string[] = [];
  for (const ref of refs) ids.push((await resolvePattern(ctx, ref)).id);
  return ids;
}

/** "" means "no company"; anything else must be one of the user's companies. */
async function companyIdFor(ctx: OpContext, ref: string | undefined, fallback: string | null) {
  if (ref === undefined) return fallback;
  return ref.trim() === "" ? null : (await resolveCompany(ctx, ref)).id;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export const jobsWriteHandlers = {
  // Companies -----------------------------------------------------------------
  "companies.add": async (ctx, input) => {
    const c = await createCompany(ctx.db, ctx.userId, {
      name: input.name,
      tier: input.tier as 1 | 2 | 3,
      website: input.website ?? "",
      notes: input.notes ?? "",
    });
    return { message: `Added ${c.name}.`, id: c.id };
  },

  "companies.update": async (ctx, input) => {
    const c = await resolveCompany(ctx, input.company);
    await updateCompany(ctx.db, ctx.userId, c.id, {
      name: input.name ?? c.name,
      tier: (input.tier ?? c.tier) as 1 | 2 | 3,
      website: input.website ?? c.website ?? "",
      notes: input.notes ?? c.notes,
    });
    return { message: `Saved ${input.name ?? c.name}.`, id: c.id };
  },

  "companies.delete": async (ctx, input) => {
    const c = await resolveCompany(ctx, input.company);
    await deleteCompany(ctx.db, ctx.userId, c.id);
    return { message: `Deleted ${c.name}.`, id: c.id };
  },

  // Applications --------------------------------------------------------------
  "applications.add": async (ctx, input) => {
    const today = await ctx.today();
    // Only an exact name (or id) reuses a company; anything else is a new company.
    let companyId = "";
    let companyCreated = false;
    try {
      companyId = (await resolveCompany(ctx, input.company, { partial: false })).id;
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== "not_found") throw error;
      companyCreated = true;
    }
    const app = await createApplication(
      ctx.db,
      ctx.userId,
      {
        companyId,
        role: input.role,
        source: input.source ?? "other",
        stage: input.stage ?? "applied",
        appliedDate: (await optionalDate(ctx, input.applied, null)) ?? "",
        nextFollowUpDate: (await optionalDate(ctx, input.followUp, null)) ?? "",
        jobUrl: input.url ?? "",
        notes: input.notes ?? "",
      },
      today,
      companyCreated
        ? { newCompany: { name: input.company, tier: (input.companyTier ?? 2) as 1 | 2 | 3 } }
        : {},
    );
    return {
      message: `Added ${input.company.trim()} — ${app.role} (${app.stage})${companyCreated ? `; ${input.company.trim()} is a new company` : ""}.`,
      id: app.id,
      companyCreated,
    };
  },

  "applications.update": async (ctx, input) => {
    const a = await resolveApplication(ctx, input.application);
    const followUp = input.clearFollowUp
      ? null
      : await optionalDate(ctx, input.followUp, a.nextFollowUpDate);
    await updateApplication(
      ctx.db,
      ctx.userId,
      a.id,
      {
        companyId: input.company ? (await resolveCompany(ctx, input.company)).id : a.companyId,
        role: input.role ?? a.role,
        source: input.source ?? a.source,
        stage: input.stage ?? a.stage,
        appliedDate: (await optionalDate(ctx, input.applied, a.appliedDate)) ?? "",
        nextFollowUpDate: followUp ?? "",
        jobUrl: input.url ?? a.jobUrl ?? "",
        notes: input.notes ?? a.notes,
      },
      await ctx.today(),
    );
    return { message: `Saved ${a.companyName} — ${input.role ?? a.role}.`, id: a.id };
  },

  "applications.move": async (ctx, input) => {
    const a = await resolveApplication(ctx, input.application);
    await moveApplication(
      ctx.db,
      ctx.userId,
      a.id,
      input.stage,
      input.position ?? 0,
      await ctx.today(),
    );
    return {
      message: `Moved ${a.companyName} — ${a.role} to ${input.stage.replace(/_/g, " ")}.`,
      id: a.id,
    };
  },

  "applications.follow-up": async (ctx, input) => {
    const a = await resolveApplication(ctx, input.application);
    const today = await ctx.today();
    if (input.done) {
      const next = nextFollowUp(today, input.againInDays ?? null);
      await setFollowUp(ctx.db, ctx.userId, a.id, next);
      await completeMatchingTasks(ctx.db, ctx.userId, today, ["follow_up"], a.id);
      return {
        message: next ? `Follow-up done; next one on ${next}.` : "Follow-up done.",
        id: a.id,
        nextFollowUpDate: next,
      };
    }
    if (!input.on)
      throw new ApiError(
        "invalid_input",
        "Say when to follow up (--on) or that it's done (--done)",
      );
    const on = await ctx.date(input.on, "on");
    await setFollowUp(ctx.db, ctx.userId, a.id, on);
    return { message: `Follow up with ${a.companyName} on ${on}.`, id: a.id, nextFollowUpDate: on };
  },

  "applications.delete": async (ctx, input) => {
    const a = await resolveApplication(ctx, input.application);
    await deleteApplication(ctx.db, ctx.userId, a.id);
    return { message: `Deleted ${a.companyName} — ${a.role}.`, id: a.id };
  },

  // Contacts ------------------------------------------------------------------
  "contacts.add": async (ctx, input) => {
    const c = await createContact(ctx.db, ctx.userId, {
      name: input.name,
      companyId: (await companyIdFor(ctx, input.company, null)) ?? "",
      role: input.role ?? "",
      relationship: input.relationship ?? "",
      email: input.email ?? "",
      linkedinUrl: input.linkedin ?? "",
      lastContactedDate: (await optionalDate(ctx, input.lastContacted, null)) ?? "",
      notes: input.notes ?? "",
    });
    return { message: `Added ${c.name}.`, id: c.id };
  },

  "contacts.update": async (ctx, input) => {
    const c = await resolveContact(ctx, input.contact);
    await updateContact(ctx.db, ctx.userId, c.id, {
      name: input.name ?? c.name,
      companyId: (await companyIdFor(ctx, input.company, c.companyId)) ?? "",
      role: input.role ?? c.role,
      relationship: input.relationship ?? c.relationship,
      email: input.email ?? c.email ?? "",
      linkedinUrl: input.linkedin ?? c.linkedinUrl ?? "",
      lastContactedDate: (await optionalDate(ctx, input.lastContacted, c.lastContactedDate)) ?? "",
      notes: input.notes ?? c.notes,
    });
    return { message: `Saved ${input.name ?? c.name}.`, id: c.id };
  },

  "contacts.contacted": async (ctx, input) => {
    const c = await resolveContact(ctx, input.contact);
    const date = input.date ? await ctx.date(input.date) : await ctx.today();
    await markContacted(ctx.db, ctx.userId, c.id, date);
    return { message: `Noted: in touch with ${c.name} on ${date}.`, id: c.id };
  },

  "contacts.delete": async (ctx, input) => {
    const c = await resolveContact(ctx, input.contact);
    await deleteContact(ctx.db, ctx.userId, c.id);
    return { message: `Deleted ${c.name}.`, id: c.id };
  },

  // Interviews ----------------------------------------------------------------
  "interviews.add": async (ctx, input) => {
    const a = await resolveApplication(ctx, input.application);
    const i = await createInterview(ctx.db, ctx.userId, {
      applicationId: a.id,
      roundType: input.round,
      scheduledDate: await ctx.date(input.date),
      scheduledTime: input.time ?? "",
      durationMinutes: input.minutes ?? null,
      feedbackNotes: input.notes ?? "",
      patternIds: await patternIds(ctx, input.patterns ?? []),
    });
    return {
      message: `Scheduled ${a.companyName} ${input.round} on ${i.scheduledDate}.`,
      id: i.id,
    };
  },

  "interviews.update": async (ctx, input) => {
    const { id } = await resolveInterview(ctx, input.interview);
    const i = (await getInterview(ctx.db, ctx.userId, id))!;
    await updateInterview(ctx.db, ctx.userId, id, {
      applicationId: i.applicationId,
      roundType: input.round ?? i.roundType,
      scheduledDate: input.date ? await ctx.date(input.date) : i.scheduledDate,
      scheduledTime: input.time ?? i.scheduledTime ?? "",
      durationMinutes: input.minutes ?? i.durationMinutes,
      outcome: input.outcome ?? i.outcome,
      feedbackNotes: input.feedback ?? i.feedbackNotes,
      patternIds: input.patterns
        ? await patternIds(ctx, input.patterns)
        : i.patterns.map((p) => p.id),
    });
    return { message: `Saved ${i.companyName} ${input.round ?? i.roundType}.`, id };
  },

  "interviews.delete": async (ctx, input) => {
    const i = await resolveInterview(ctx, input.interview);
    await deleteInterview(ctx.db, ctx.userId, i.id);
    return { message: `Deleted the ${i.companyName} ${i.roundType} interview.`, id: i.id };
  },

  "checklist.add": async (ctx, input) => {
    const i = await resolveInterview(ctx, input.interview);
    const item = (await addChecklistItem(ctx.db, ctx.userId, i.id, input.text))!;
    return { message: `Added to the ${i.companyName} checklist.`, id: item.id };
  },

  "checklist.done": async (ctx, input) => {
    await setChecklistItemDone(ctx.db, ctx.userId, input.item, !input.undo);
    return { message: input.undo ? "Unticked." : "Ticked off.", id: input.item };
  },

  "checklist.remove": async (ctx, input) => {
    await deleteChecklistItem(ctx.db, ctx.userId, input.item);
    return { message: "Removed from the checklist.", id: input.item };
  },

  "interviews.stories": async (ctx, input) => {
    const i = await resolveInterview(ctx, input.interview);
    const ids: string[] = [];
    for (const ref of input.stories) ids.push((await resolveStory(ctx, ref)).id);
    await setInterviewStories(ctx.db, ctx.userId, i.id, ids);
    return {
      message: `${plural(ids.length, "story")} linked to ${i.companyName} ${i.roundType}.`,
      id: i.id,
    };
  },

  // Stories -------------------------------------------------------------------
  "stories.add": async (ctx, input) => {
    const s = await createStory(ctx.db, ctx.userId, {
      title: input.title,
      situation: input.situation ?? "",
      task: input.task ?? "",
      action: input.action ?? "",
      result: input.result ?? "",
      tags: input.tags ?? [],
    });
    return { message: `Added story "${s.title}".`, id: s.id };
  },

  "stories.update": async (ctx, input) => {
    const s = await resolveStory(ctx, input.story);
    await updateStory(ctx.db, ctx.userId, s.id, {
      title: input.title ?? s.title,
      situation: input.situation ?? s.situation,
      task: input.task ?? s.task,
      action: input.action ?? s.action,
      result: input.result ?? s.result,
      tags: input.tags ?? s.tags,
    });
    return { message: `Saved "${input.title ?? s.title}".`, id: s.id };
  },

  "stories.delete": async (ctx, input) => {
    const s = await resolveStory(ctx, input.story);
    await deleteStory(ctx.db, ctx.userId, s.id);
    return { message: `Deleted story "${s.title}".`, id: s.id };
  },

  // Mocks ---------------------------------------------------------------------
  "mocks.add": async (ctx, input) => {
    const today = await ctx.today();
    const m = (await createMock(
      ctx.db,
      ctx.userId,
      {
        date: input.date ? await ctx.date(input.date) : today,
        type: input.type,
        rating: input.rating,
        partner: input.partner ?? "",
        feedback: input.feedback ?? "",
      },
      today,
    ))!;
    return { message: `Logged a ${m.type} mock (${m.rating}/5).`, id: m.id };
  },

  "mocks.update": async (ctx, input) => {
    const m = await resolveMock(ctx, input.mock);
    await updateMock(
      ctx.db,
      ctx.userId,
      m.id,
      {
        date: input.date ? await ctx.date(input.date) : m.date,
        type: input.type ?? m.type,
        rating: input.rating ?? m.rating,
        partner: input.partner ?? m.partner,
        feedback: input.feedback ?? m.feedback,
      },
      await ctx.today(),
    );
    return { message: "Saved.", id: m.id };
  },

  "mocks.delete": async (ctx, input) => {
    const m = await resolveMock(ctx, input.mock);
    await deleteMock(ctx.db, ctx.userId, m.id);
    return { message: "Mock interview deleted.", id: m.id };
  },

  // Offers --------------------------------------------------------------------
  "offers.add": async (ctx, input) => {
    const a = await resolveApplication(ctx, input.application);
    const o = (await createOffer(ctx.db, ctx.userId, {
      applicationId: a.id,
      currency: input.currency,
      base: input.base,
      bonus: input.bonus ?? 0,
      equityTotal: input.equity ?? 0,
      equityVestingYears: input.vestingYears ?? 0,
      signOn: input.signOn ?? 0,
      otherNotes: input.notes ?? "",
      deadlineDate: (await optionalDate(ctx, input.deadline, null)) ?? "",
    }))!;
    return { message: `Recorded the ${a.companyName} offer.`, id: o.id };
  },

  "offers.update": async (ctx, input) => {
    const o = await resolveOffer(ctx, input.offer);
    await updateOffer(ctx.db, ctx.userId, o.id, {
      applicationId: o.applicationId,
      currency: input.currency ?? o.currency,
      base: input.base ?? o.base,
      bonus: input.bonus ?? o.bonus,
      equityTotal: input.equity ?? o.equityTotal,
      equityVestingYears: input.vestingYears ?? o.equityVestingYears,
      signOn: input.signOn ?? o.signOn,
      otherNotes: input.notes ?? o.otherNotes,
      deadlineDate: (await optionalDate(ctx, input.deadline, o.deadlineDate)) ?? "",
    });
    return { message: `Saved the ${o.companyName} offer.`, id: o.id };
  },

  "offers.delete": async (ctx, input) => {
    const o = await resolveOffer(ctx, input.offer);
    await deleteOffer(ctx.db, ctx.userId, o.id);
    return { message: `Deleted the ${o.companyName} offer.`, id: o.id };
  },

  // Email inbox ---------------------------------------------------------------
  "inbox.sync": async (ctx) => {
    const settings = await ctx.settings();
    const llm = llmConfig();
    if (!llm) {
      throw new ApiError(
        "invalid_input",
        "Email reading isn't configured (LLM_BASE_URL, LLM_API_KEY, LLM_MODEL).",
      );
    }
    const mail = await gmailClientFor(ctx.db, ctx.userId);
    if (!mail)
      throw new ApiError("invalid_input", "Connect Gmail first (in the app's Email inbox page).");
    try {
      const r = await syncEmail(ctx.db, ctx.userId, {
        mail,
        extract: (email) => extractJobEmail(fetch, llm, email),
        lookbackDays: settings.gmailLookbackDays,
        timeZone: settings.timeZone,
      });
      const checked = r.found - r.alreadyProcessed;
      const parts = [
        `${plural(checked, "new email")} checked`,
        plural(r.suggestions, "suggestion"),
        r.failed > 0 ? `${r.failed} couldn't be read` : null,
      ].filter(Boolean);
      if (r.stoppedEarly)
        throw new ApiError("upstream_error", `${parts.join(", ")}. ${r.stoppedEarly}`);
      return {
        message: `${parts.join(", ")}.`,
        checked,
        suggestions: r.suggestions,
        failed: r.failed,
      };
    } catch (error) {
      if (error instanceof GoogleAuthError) {
        throw new ApiError(
          "upstream_error",
          error.reconnect
            ? "Gmail access has expired or was revoked. Disconnect and connect Gmail again."
            : "Couldn't refresh Gmail access. Try again in a moment.",
        );
      }
      if (error instanceof HttpError) {
        throw new ApiError(
          "upstream_error",
          `Gmail is unavailable right now (${error.status}). Try again later.`,
        );
      }
      throw error;
    }
  },

  "inbox.approve": async (ctx, input) => {
    const { suggestion, date, ...edits } = input;
    await approveSuggestion(ctx.db, ctx.userId, suggestion, await ctx.today(), {
      ...edits,
      newCompanyTier: edits.newCompanyTier as 1 | 2 | 3 | undefined,
      ...(date ? { date: await ctx.date(date) } : {}),
    });
    return { message: "Applied.", id: suggestion };
  },

  "inbox.reject": async (ctx, input) => {
    await rejectSuggestion(ctx.db, ctx.userId, input.suggestion);
    return { message: "Dismissed.", id: input.suggestion };
  },

  "inbox.disconnect": async (ctx) => {
    const tokens = await loadGmailTokens(ctx.db, ctx.userId);
    await deleteGmailConnection(ctx.db, ctx.userId);
    if (tokens) await revokeToken(fetch, tokens.refreshToken).catch(() => undefined);
    return { message: "Gmail disconnected." };
  },
} satisfies HandlerMap<Names>;
