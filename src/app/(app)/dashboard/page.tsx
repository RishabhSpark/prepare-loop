import { BarList, ColumnChart } from "@/components/charts";
import { FollowedListsStrip } from "@/components/lists/followed-lists";
import { PageHeader } from "@/components/page-header";
import { StatTile } from "@/components/stat-tile";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { STAGE_LABELS } from "@/core/pipeline";
import { getDb } from "@/db/client";
import { followedLists } from "@/db/repos/lists";
import { dashboardStats } from "@/lib/insights";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";

export const metadata = { title: "Dashboard" };

const shortDate = (d: string) =>
  new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${d}T00:00:00Z`),
  );

export default async function DashboardPage() {
  const userId = await requireUserId();
  const db = await getDb();
  const { settings, today } = await loadUserContext(db, userId);

  const d = await dashboardStats(db, userId, settings, today);
  const { streakDays: streak, timePerDay: time, applicationFunnel: stages } = d;
  const weekly = d.newProblemsPerWeek;
  const stats = d.patternStrength;
  const following = await followedLists(db, userId);

  return (
    <>
      <PageHeader title="Dashboard" description="How your prep and search are going." />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Streak" value={`${streak} day${streak === 1 ? "" : "s"}`} />
        <StatTile
          label="Problems started"
          value={d.problems.started}
          hint={`${d.problems.mastered} mastered · ${d.problems.backlog} in backlog`}
        />
        <StatTile
          label="System design practice"
          value={d.systemDesign.practices}
          hint={`${d.systemDesign.practicesLast30Days} in the last 30 days · ${d.systemDesign.conceptReviews} concept reviews`}
        />
        <StatTile
          label="Applications"
          value={stages[0]?.count ?? 0}
          hint={`${stages.find((s) => s.stage === "onsite")?.count ?? 0} reached onsite`}
        />
      </div>

      <FollowedListsStrip lists={following} hideWhenEmpty className="mb-6" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>New problems per week</CardTitle>
            <CardDescription>
              Problems attempted for the first time, against your weekly goal.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ColumnChart
              title="New problems per week"
              categories={weekly.map((w) => shortDate(w.weekStart))}
              series={[{ key: "started", label: "Started", className: "bg-series-1" }]}
              values={[weekly.map((w) => w.count)]}
              target={{
                label: "Goal",
                values: weekly.map((w) => w.goal),
              }}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Clean-solve rate by pattern</CardTitle>
            <CardDescription>
              Weakest first — the planner favours the top of this list.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {stats.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                Log attempts to see how each pattern is going.
              </p>
            ) : (
              <BarList
                title="Clean-solve rate by pattern"
                max={1}
                rows={stats.map((s) => ({
                  label: s.name,
                  value: s.cleanRate!,
                  display: `${Math.round(s.cleanRate! * 100)}%`,
                  note: `${s.clean}/${s.attempts}`,
                }))}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Planned vs actual time</CardTitle>
            <CardDescription>Minutes per day over the last two weeks.</CardDescription>
          </CardHeader>
          <CardContent>
            <ColumnChart
              title="Planned vs actual minutes"
              categories={time.map((t) => shortDate(t.date).split(" ")[1]!)}
              series={[
                { key: "planned", label: "Planned", className: "bg-series-1" },
                { key: "actual", label: "Actual", className: "bg-series-2" },
              ]}
              values={[time.map((t) => t.planned), time.map((t) => t.actual)]}
              unit="m"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Applications by stage</CardTitle>
            <CardDescription>How many applications reached at least each stage.</CardDescription>
          </CardHeader>
          <CardContent>
            {(stages[0]?.count ?? 0) === 0 ? (
              <p className="text-muted-foreground text-sm">No applications yet.</p>
            ) : (
              <BarList
                title="Applications by stage"
                rows={stages.map((s) => ({
                  label: STAGE_LABELS[s.stage],
                  value: s.count,
                  display: String(s.count),
                }))}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
