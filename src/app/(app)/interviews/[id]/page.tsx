import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { diffDays } from "@/core/dates";
import { getDb } from "@/db/client";
import { listApplications } from "@/db/repos/applications";
import { getInterview } from "@/db/repos/interviews";
import { listPatterns } from "@/db/repos/patterns";
import { listStories, storyIdsByInterview } from "@/db/repos/stories";
import { ROUND_LABELS } from "@/lib/pipeline-labels";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { Checklist } from "./checklist";
import { EditInterview } from "./edit-interview";
import { InterviewStories } from "./interview-stories";

export const metadata = { title: "Interview" };

export default async function InterviewPage(props: PageProps<"/interviews/[id]">) {
  const userId = await requireUserId();
  const { id } = await props.params;
  const db = await getDb();
  const { today } = await loadUserContext(db, userId);
  const interview = await getInterview(db, userId, id);
  if (!interview) notFound();
  const days = diffDays(today, interview.scheduledDate);
  const when =
    days === 0
      ? "Today"
      : days === 1
        ? "Tomorrow"
        : days > 0
          ? `In ${days} days`
          : `${-days} days ago`;

  return (
    <>
      <Link
        href="/interviews"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" /> Interviews
      </Link>
      <PageHeader
        title={`${interview.companyName} · ${ROUND_LABELS[interview.roundType]}`}
        description={`${interview.role} · ${interview.scheduledDate}${
          interview.scheduledTime ? ` ${interview.scheduledTime}` : ""
        }`}
        actions={
          <>
            <Badge variant={days >= 0 && days <= 3 ? "default" : "secondary"}>{when}</Badge>
            <Link
              href={`/applications/${interview.applicationId}`}
              className="text-muted-foreground text-sm underline"
            >
              Application
            </Link>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
        <Card>
          <CardHeader>
            <CardTitle>Prep checklist</CardTitle>
          </CardHeader>
          <CardContent>
            <Checklist
              interviewId={interview.id}
              items={interview.checklist.map(({ id, text, done }) => ({ id, text, done }))}
            />
            <div className="mt-6 border-t pt-4">
              <h3 className="mb-1 text-sm font-medium">Stories to review</h3>
              <p className="text-muted-foreground mb-3 text-xs">
                Shown in your daily plan when you prep for this interview.
              </p>
              <InterviewStories
                interviewId={interview.id}
                stories={(await listStories(db, userId)).map((s) => ({ id: s.id, name: s.title }))}
                selected={(await storyIdsByInterview(db, userId)).get(interview.id) ?? []}
              />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <EditInterview
              id={interview.id}
              today={today}
              applications={(await listApplications(db, userId)).map((a) => ({
                id: a.id,
                label: `${a.companyName} — ${a.role}`,
              }))}
              patterns={(await listPatterns(db, userId)).map(({ id, name }) => ({ id, name }))}
              values={{
                applicationId: interview.applicationId,
                roundType: interview.roundType,
                scheduledDate: interview.scheduledDate,
                scheduledTime: interview.scheduledTime,
                durationMinutes: interview.durationMinutes,
                outcome: interview.outcome,
                feedbackNotes: interview.feedbackNotes,
                patternIds: interview.patterns.map((p) => p.id),
              }}
            />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
