import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { BarList } from "@/components/charts";
import { PageHeader } from "@/components/page-header";
import { StatTile } from "@/components/stat-tile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { addDays, isISODate, todayFor } from "@/core/dates";
import { weekStart } from "@/core/stats";
import { weekSummary } from "@/core/weekly";
import { getDb } from "@/db/client";
import { listAllStageEvents } from "@/db/repos/applications";
import { listAllAttempts } from "@/db/repos/attempts";
import { listInterviews } from "@/db/repos/interviews";
import { listPatterns } from "@/db/repos/patterns";
import { listPlanItems } from "@/db/repos/plans";
import { listProblems } from "@/db/repos/problems";
import { listConceptReviews } from "@/db/repos/sd-concepts";
import { listPractices } from "@/db/repos/sd-practices";
import { getReflection } from "@/db/repos/weekly-reviews";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { ReflectionForm } from "./reflection-form";

export const metadata = { title: "Weekly review" };

const fmt = (d: string) =>
  new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${d}T00:00:00Z`),
  );

export default async function WeeklyReviewPage(props: PageProps<"/weekly-review">) {
  const userId = await requireUserId();
  const params = await props.searchParams;
  const db = await getDb();
  const { settings, today } = await loadUserContext(db, userId);
  const requested = typeof params.week === "string" && isISODate(params.week) ? params.week : today;
  const monday = weekStart(requested);
  const sunday = addDays(monday, 6);
  const isCurrent = monday === weekStart(today);

  const s = weekSummary({
    weekStart: monday,
    planItems: await listPlanItems(db, userId, monday, sunday),
    attempts: await listAllAttempts(db, userId),
    patterns: await listPatterns(db, userId),
    problems: (await listProblems(db, userId)).map((p) => ({
      id: p.id,
      patternIds: p.patterns.map((x) => x.id),
    })),
    practiceDates: (await listPractices(db, userId)).map((p) => p.date),
    conceptReviewDates: (await listConceptReviews(db, userId)).map((r) => r.date),
    stageEvents: (await listAllStageEvents(db, userId)).map((e) => ({
      date: todayFor(settings.timeZone, e.at),
      fromStage: e.fromStage,
      toStage: e.toStage,
    })),
    interviewDates: (await listInterviews(db, userId)).map((i) => i.scheduledDate),
  });
  const diff = s.minutes.actual - s.minutes.planned;

  return (
    <>
      <PageHeader
        title="Weekly review"
        description={`${fmt(monday)} – ${fmt(sunday)}${isCurrent ? " (this week)" : ""}`}
        actions={
          <div className="flex gap-1">
            <Button asChild variant="outline" size="icon-sm" aria-label="Previous week">
              <Link href={`/weekly-review?week=${addDays(monday, -7)}`}>
                <ChevronLeft />
              </Link>
            </Button>
            {!isCurrent && (
              <Button asChild variant="outline" size="sm">
                <Link href="/weekly-review">This week</Link>
              </Button>
            )}
            <Button asChild variant="outline" size="icon-sm" aria-label="Next week">
              <Link href={`/weekly-review?week=${addDays(monday, 7)}`}>
                <ChevronRight />
              </Link>
            </Button>
          </div>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile
          label="Plan tasks done"
          value={`${s.tasks.done} / ${s.tasks.total}`}
          hint={`${s.tasks.skipped} skipped`}
        />
        <StatTile
          label="Time spent"
          value={`${Math.round((s.minutes.actual / 60) * 10) / 10} h`}
          hint={`planned ${Math.round((s.minutes.planned / 60) * 10) / 10} h · ${
            diff === 0 ? "on plan" : diff > 0 ? `${diff} min over` : `${-diff} min under`
          }`}
        />
        <StatTile
          label="Problems"
          value={s.problems.started}
          hint={`new · ${s.problems.attempts} attempts, ${s.problems.clean} clean`}
        />
        <StatTile
          label="System design"
          value={s.systemDesign.practices}
          hint={`practice sessions · ${s.systemDesign.conceptReviews} concept reviews`}
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Clean-solve rate this week</CardTitle>
          </CardHeader>
          <CardContent>
            {s.patterns.length === 0 ? (
              <p className="text-muted-foreground text-sm">No attempts this week.</p>
            ) : (
              <BarList
                title="Clean-solve rate by pattern this week"
                max={1}
                rows={s.patterns.map((p) => ({
                  label: p.name,
                  value: p.cleanRate,
                  display: `${Math.round(p.cleanRate * 100)}%`,
                  note: `${p.clean}/${p.attempts}`,
                }))}
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Job search</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-sm">
              {(
                [
                  ["Applications added", s.pipeline.added],
                  ["Stage changes", s.pipeline.moved],
                  ["Interviews", s.pipeline.interviews],
                  ["Offers", s.pipeline.offers],
                  ["Rejections", s.pipeline.rejections],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="text-right tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Reflection</CardTitle>
        </CardHeader>
        <CardContent>
          <ReflectionForm
            key={monday}
            week={monday}
            reflection={await getReflection(db, userId, monday)}
          />
        </CardContent>
      </Card>
    </>
  );
}
