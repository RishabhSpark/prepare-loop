import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { InterviewList } from "@/components/interview-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isMonth, monthGrid, monthOf, shiftMonth } from "@/core/calendar";
import { upcomingInterviews } from "@/core/pipeline";
import { getDb } from "@/db/client";
import { listApplications } from "@/db/repos/applications";
import { listInterviews } from "@/db/repos/interviews";
import { listPatterns } from "@/db/repos/patterns";
import { ROUND_LABELS } from "@/lib/pipeline-labels";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { cn } from "@/lib/utils";
import { AddInterview } from "./add-interview";

export const metadata = { title: "Interviews" };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default async function InterviewsPage(props: PageProps<"/interviews">) {
  const userId = await requireUserId();
  const params = await props.searchParams;
  const db = await getDb();
  const { today } = await loadUserContext(db, userId);
  const month =
    typeof params.month === "string" && isMonth(params.month) ? params.month : monthOf(today);
  const all = await listInterviews(db, userId);
  const upcoming = upcomingInterviews(all, today);
  const past = all.filter((i) => i.scheduledDate < today).reverse();
  const byDate = new Map<string, typeof all>();
  for (const i of all) byDate.set(i.scheduledDate, [...(byDate.get(i.scheduledDate) ?? []), i]);
  const monthLabel = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));

  return (
    <>
      <PageHeader
        title="Interviews"
        description="Upcoming rounds, prep checklists and outcomes."
        actions={
          <AddInterview
            today={today}
            applications={(await listApplications(db, userId)).map((a) => ({
              id: a.id,
              label: `${a.companyName} — ${a.role}`,
            }))}
            patterns={(await listPatterns(db, userId)).map(({ id, name }) => ({ id, name }))}
          />
        }
      />
      <div className="grid gap-6 xl:grid-cols-[2fr_3fr]">
        <Card>
          <CardHeader>
            <CardTitle>Upcoming</CardTitle>
          </CardHeader>
          <CardContent>
            <InterviewList interviews={upcoming} empty="No upcoming interviews." />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>{monthLabel}</CardTitle>
            <div className="flex gap-1">
              <Button asChild variant="ghost" size="icon-sm" aria-label="Previous month">
                <Link href={`/interviews?month=${shiftMonth(month, -1)}`} scroll={false}>
                  <ChevronLeft />
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href="/interviews" scroll={false}>
                  Today
                </Link>
              </Button>
              <Button asChild variant="ghost" size="icon-sm" aria-label="Next month">
                <Link href={`/interviews?month=${shiftMonth(month, 1)}`} scroll={false}>
                  <ChevronRight />
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border bg-border text-xs">
              {WEEKDAYS.map((d) => (
                <div key={d} className="bg-muted px-1 py-1 text-center font-medium">
                  {d}
                </div>
              ))}
              {monthGrid(month)
                .flat()
                .map((date) => (
                  <div
                    key={date}
                    className={cn(
                      "bg-background min-h-20 p-1",
                      !date.startsWith(month) && "text-muted-foreground bg-muted/30",
                    )}
                  >
                    <div
                      className={cn(
                        "mb-1 inline-flex size-5 items-center justify-center rounded-full tabular-nums",
                        date === today && "bg-primary text-primary-foreground",
                      )}
                    >
                      {Number(date.slice(8))}
                    </div>
                    {(byDate.get(date) ?? []).map((i) => (
                      <Link
                        key={i.id}
                        href={`/interviews/${i.id}`}
                        className="bg-primary/10 hover:bg-primary/20 mb-0.5 block truncate rounded px-1"
                        title={`${i.companyName} · ${ROUND_LABELS[i.roundType]}`}
                      >
                        {i.scheduledTime ? `${i.scheduledTime} ` : ""}
                        {i.companyName}
                      </Link>
                    ))}
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      </div>
      {past.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Past</CardTitle>
          </CardHeader>
          <CardContent>
            <InterviewList interviews={past} empty="" />
          </CardContent>
        </Card>
      )}
    </>
  );
}
