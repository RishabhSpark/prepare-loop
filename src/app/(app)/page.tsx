import { FollowedListsStrip } from "@/components/lists/followed-lists";
import { PageHeader } from "@/components/page-header";
import { StatTile } from "@/components/stat-tile";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { pace } from "@/core/pace";
import { daysUntilTarget } from "@/core/settings";
import { currentStreak } from "@/core/stats";
import { getDb } from "@/db/client";
import { followedLists } from "@/db/repos/lists";
import { activeDates, getOrCreatePlan } from "@/db/repos/plans";
import { countDue, listProblems } from "@/db/repos/problems";
import { plannerExtras } from "@/lib/planner-extras";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { cn } from "@/lib/utils";
import { PlanList } from "./plan-list";

export const metadata = { title: "Today" };

function formatDay(date: string) {
  return new Intl.DateTimeFormat("en", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

const perDay = (n: number) => (Number.isFinite(n) ? (Math.round(n * 10) / 10).toString() : "∞");

export default async function TodayPage() {
  const userId = await requireUserId();
  const db = await getDb();
  const { settings, today } = await loadUserContext(db, userId);
  const plan = await getOrCreatePlan(db, userId, settings, today, await plannerExtras(db, userId));
  const dueCount = await countDue(db, userId, today);
  const streak = currentStreak(await activeDates(db, userId), today);
  const daysLeft = daysUntilTarget(settings, today);
  const backlog = (await listProblems(db, userId, { status: "backlog" })).length;
  const following = await followedLists(db, userId);
  const p = pace({
    backlog,
    targetDate: settings.targetDate,
    today,
    minutesByWeekday: settings.minutesByWeekday,
    dailyNewProblemGoal: settings.dailyNewProblemGoal,
  });

  const done = plan.items.filter((i) => i.status === "done");
  const planned = plan.items
    .filter((i) => i.status !== "skipped")
    .reduce((sum, i) => sum + i.estMinutes, 0);

  return (
    <>
      <PageHeader title="Today" description={formatDay(today)} />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile
          label="Streak"
          value={`${streak} day${streak === 1 ? "" : "s"}`}
          hint="Days with a completed task"
        />
        <StatTile label="Due revisions" value={dueCount} />
        <StatTile
          label="Target date"
          value={daysLeft === null ? "—" : daysLeft < 0 ? "Passed" : `${daysLeft} days`}
          hint={settings.targetDate ?? "Set one in Settings"}
        />
        <StatTile
          label="Planned today"
          value={`${planned} / ${plan.budgetMinutes} min`}
          hint={`${done.length} of ${plan.items.length} tasks done`}
        />
      </div>

      {p && p.status !== "clear" && (
        <div
          role="status"
          className={cn(
            "mb-6 rounded-xl border px-4 py-3 text-sm",
            p.status === "behind"
              ? "border-amber-500/50 bg-amber-500/10"
              : "border-emerald-500/40 bg-emerald-500/10",
          )}
        >
          <strong>{p.status === "behind" ? "Behind pace." : "On pace."}</strong> {p.backlog} backlog
          problem{p.backlog === 1 ? "" : "s"}, {p.studyDaysLeft} study day
          {p.studyDaysLeft === 1 ? "" : "s"} left → about {perDay(p.requiredPerDay)} a day needed
          (your goal is {p.goalPerDay}).{" "}
          {p.projectedFinish
            ? `At your goal you'd clear the backlog on ${p.projectedFinish}.`
            : "At your current goal the backlog won't be cleared."}
        </div>
      )}

      <FollowedListsStrip lists={following} hideWhenEmpty className="mb-6" />

      <Card>
        <CardHeader>
          <CardTitle>Plan</CardTitle>
        </CardHeader>
        <CardContent>
          <PlanList
            budgetMinutes={plan.budgetMinutes}
            tasks={plan.items.map((i) => ({
              id: i.id,
              kind: i.kind,
              refId: i.refId,
              title: i.title,
              detail: i.detail,
              suggestions: i.suggestions,
              estMinutes: i.estMinutes,
              isOverflow: i.isOverflow,
              carriedOver: i.carriedOver,
              status: i.status,
              actualMinutes: i.actualMinutes,
            }))}
          />
        </CardContent>
      </Card>
    </>
  );
}
