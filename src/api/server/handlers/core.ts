import "server-only";
import { eq } from "drizzle-orm";
import { addDays } from "@/core/dates";
import { pace, type Pace } from "@/core/pace";
import { dueFollowUps } from "@/core/pipeline";
import { daysUntilTarget } from "@/core/settings";
import { currentStreak } from "@/core/stats";
import { listApiTokens, revokeApiToken, revokeTokenById } from "@/db/repos/api-tokens";
import { listApplications } from "@/db/repos/applications";
import { countPendingSuggestions } from "@/db/repos/email";
import { listInterviews } from "@/db/repos/interviews";
import { activeBacklogCount } from "@/db/repos/lists";
import { activeDates, getOrCreatePlan, type PlanWithItems } from "@/db/repos/plans";
import { listDueProblems } from "@/db/repos/problems";
import { getSettings } from "@/db/repos/settings";
import { users } from "@/db/schema";
import { plannerExtras } from "@/lib/planner-extras";
import type { HandlerMap } from "./types";

export type TodayBriefing = {
  date: string;
  timeZone: string;
  plan: {
    budgetMinutes: number;
    plannedMinutes: number;
    items: Pick<
      PlanWithItems["items"][number],
      "id" | "kind" | "title" | "detail" | "estMinutes" | "status" | "carriedOver" | "isOverflow"
    >[];
  };
  dueRevisions: {
    count: number;
    problems: { id: string; title: string; difficulty: string; lastResult: string | null }[];
  };
  followUpsDue: { applicationId: string; company: string; role: string; due: string }[];
  upcomingInterviews: {
    id: string;
    company: string;
    role: string;
    round: string;
    date: string;
    time: string | null;
  }[];
  pendingEmailSuggestions: number;
  streakDays: number;
  target: { date: string | null; daysLeft: number | null };
  pace: Pace | null;
};

export const coreHandlers = {
  me: async (ctx) => {
    const user = (
      await ctx.db
        .select({ id: users.id, email: users.email, name: users.name })
        .from(users)
        .where(eq(users.id, ctx.userId))
    )[0]!;
    const settings = await getSettings(ctx.db, ctx.userId);
    return {
      user,
      onboarded: settings !== null,
      timeZone: settings?.timeZone ?? null,
      today: settings ? await ctx.today() : null,
      token: { id: ctx.tokenId, access: ctx.access },
    };
  },

  today: async (ctx) => {
    const settings = await ctx.settings();
    const today = await ctx.today();
    const { db, userId } = ctx;
    const plan = await getOrCreatePlan(
      db,
      userId,
      settings,
      today,
      await plannerExtras(db, userId),
    );
    const due = await listDueProblems(db, userId, today);
    const interviewHorizon = addDays(today, 14);
    const interviews = (await listInterviews(db, userId))
      .filter(
        (i) =>
          i.outcome === "pending" &&
          i.scheduledDate >= today &&
          i.scheduledDate <= interviewHorizon,
      )
      .sort((a, b) =>
        `${a.scheduledDate} ${a.scheduledTime ?? ""}`.localeCompare(
          `${b.scheduledDate} ${b.scheduledTime ?? ""}`,
        ),
      );
    const backlog = await activeBacklogCount(db, userId);
    return {
      date: today,
      timeZone: settings.timeZone,
      plan: {
        budgetMinutes: plan.budgetMinutes,
        plannedMinutes: plan.items
          .filter((i) => i.status !== "skipped")
          .reduce((sum, i) => sum + i.estMinutes, 0),
        items: plan.items.map((i) => ({
          id: i.id,
          kind: i.kind,
          title: i.title,
          detail: i.detail,
          estMinutes: i.estMinutes,
          status: i.status,
          carriedOver: i.carriedOver,
          isOverflow: i.isOverflow,
        })),
      },
      dueRevisions: {
        count: due.length,
        problems: due.map((p) => ({
          id: p.id,
          title: p.title,
          difficulty: p.difficulty,
          lastResult: p.lastResult,
        })),
      },
      followUpsDue: dueFollowUps(await listApplications(db, userId), today).map((a) => ({
        applicationId: a.id,
        company: a.companyName,
        role: a.role,
        due: a.nextFollowUpDate!,
      })),
      upcomingInterviews: interviews.map((i) => ({
        id: i.id,
        company: i.companyName,
        role: i.role,
        round: i.roundType,
        date: i.scheduledDate,
        time: i.scheduledTime,
      })),
      pendingEmailSuggestions: await countPendingSuggestions(db, userId),
      streakDays: currentStreak(await activeDates(db, userId), today),
      target: { date: settings.targetDate, daysLeft: daysUntilTarget(settings, today) },
      pace: pace({
        backlog,
        targetDate: settings.targetDate,
        today,
        minutesByWeekday: settings.minutesByWeekday,
        dailyNewProblemGoal: settings.dailyNewProblemGoal,
      }),
    };
  },

  "auth.logout": async (ctx) => {
    await revokeTokenById(ctx.db, ctx.tokenId, ctx.now);
    return { message: "Signed out; this token is revoked.", revoked: true as const };
  },

  "tokens.list": (ctx) => listApiTokens(ctx.db, ctx.userId, ctx.now),

  "tokens.revoke": async (ctx, input) => {
    await revokeApiToken(ctx.db, ctx.userId, input.id, ctx.now);
    return { message: "Token revoked.", revoked: true as const };
  },
} satisfies HandlerMap<"me" | "today" | "auth.logout" | "tokens.list" | "tokens.revoke">;
