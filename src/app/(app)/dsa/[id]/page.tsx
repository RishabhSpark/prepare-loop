import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DifficultyBadge, StatusBadge } from "@/components/dsa/badges";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { diffDays } from "@/core/dates";
import { getDb } from "@/db/client";
import { listAttempts } from "@/db/repos/attempts";
import { myLists } from "@/db/repos/lists";
import { listPatterns } from "@/db/repos/patterns";
import { getProblem, type ProblemWithPatterns } from "@/db/repos/problems";
import type { UserSettings } from "@/core/settings";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { AddToList } from "./add-to-list";
import { AttemptHistory } from "./attempt-history";
import { LogAttempt } from "./log-attempt";
import { ProblemForm } from "./problem-form";
import { UnmasterButton } from "./unmaster-button";

export const metadata = { title: "Problem" };

function relative(date: string, today: string) {
  const d = diffDays(today, date);
  if (d === 0) return "today";
  if (d === 1) return "tomorrow";
  if (d > 0) return `in ${d} days`;
  return `${-d} day${d === -1 ? "" : "s"} overdue`;
}

function ScheduleSummary({
  problem,
  settings,
  today,
}: {
  problem: ProblemWithPatterns;
  settings: UserSettings;
  today: string;
}) {
  const ladder = settings.revisionLadder;
  const step = Math.min(problem.intervalStep, ladder.length - 1);
  const rows: [string, string][] = [
    [
      problem.status === "mastered" ? "Maintenance check" : "Next review",
      problem.nextReviewDate
        ? `${problem.nextReviewDate} (${relative(problem.nextReviewDate, today)})`
        : problem.status === "backlog"
          ? "Not started"
          : "None",
    ],
    [
      "Ladder step",
      step < 0 ? "Not on the ladder yet" : `${step + 1} of ${ladder.length} (${ladder[step]} days)`,
    ],
    [
      "Clean solves in a row",
      `${problem.consecutiveClean} (mastery needs ${settings.masteryCleanStreak})`,
    ],
  ];
  if (problem.masteredAt) rows.push(["Mastered on", problem.masteredAt]);

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function ProblemPage(props: PageProps<"/dsa/[id]">) {
  const userId = await requireUserId();
  const { id } = await props.params;
  const db = await getDb();
  const { settings, today } = await loadUserContext(db, userId);
  const problem = await getProblem(db, userId, id);
  if (!problem) notFound();
  const patterns = (await listPatterns(db, userId)).map(({ id, name }) => ({ id, name }));
  const lists = (await myLists(db, userId)).map(({ id, title }) => ({ id, title }));
  const attempts = (await listAttempts(db, userId, id)).map(
    ({ id, date, result, minutes, notes }) => ({
      id,
      date,
      result,
      minutes,
      notes,
    }),
  );

  return (
    <>
      <Link
        href="/dsa"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" /> All problems
      </Link>
      <PageHeader
        title={problem.title}
        actions={
          <>
            <DifficultyBadge difficulty={problem.difficulty} />
            <StatusBadge status={problem.status} />
            <AddToList problemId={problem.id} lists={lists} />
            {problem.url && (
              <a
                href={problem.url}
                target="_blank"
                rel="noreferrer noopener"
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
              >
                Open <ExternalLink className="size-3.5" />
              </a>
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Log an attempt</CardTitle>
          </CardHeader>
          <CardContent>
            <LogAttempt problemId={problem.id} today={today} />
          </CardContent>
        </Card>
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader className="flex items-center justify-between">
              <CardTitle>Schedule</CardTitle>
              {problem.status === "mastered" && <UnmasterButton problemId={problem.id} />}
            </CardHeader>
            <CardContent>
              <ScheduleSummary problem={problem} settings={settings} today={today} />
            </CardContent>
          </Card>
          {problem.keyIdeaNotes && (
            <Card>
              <CardHeader>
                <CardTitle>Key idea</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-wrap">{problem.keyIdeaNotes}</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Attempts</CardTitle>
        </CardHeader>
        <CardContent>
          <AttemptHistory attempts={attempts} today={today} />
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <ProblemForm
            problem={{
              id: problem.id,
              title: problem.title,
              url: problem.url,
              difficulty: problem.difficulty,
              keyIdeaNotes: problem.keyIdeaNotes,
              patternIds: problem.patterns.map((p) => p.id),
            }}
            patterns={patterns}
          />
        </CardContent>
      </Card>
    </>
  );
}
