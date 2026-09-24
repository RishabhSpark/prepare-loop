import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { daysOverdue } from "@/core/scheduling";
import { getDb } from "@/db/client";
import { listDueProblems } from "@/db/repos/problems";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { QueueItem } from "./queue-item";

export const metadata = { title: "Revision queue" };

export default async function RevisionPage() {
  const userId = await requireUserId();
  const db = await getDb();
  const { today } = await loadUserContext(db, userId);
  const due = await listDueProblems(db, userId, today);

  return (
    <>
      <PageHeader
        title="Revision queue"
        description="Problems due for review today, oldest first. Log a result in one click; it's dated today."
      />
      {due.length === 0 ? (
        <Card>
          <CardContent className="text-muted-foreground py-6 text-center text-sm">
            Nothing due today. Solved problems come back here on their review dates.
          </CardContent>
        </Card>
      ) : (
        <Card className="py-2">
          <CardContent>
            <ul className="divide-y">
              {due.map((p) => {
                const overdue = daysOverdue(p, today);
                return (
                  <QueueItem
                    key={p.id}
                    item={{
                      id: p.id,
                      title: p.title,
                      url: p.url,
                      difficulty: p.difficulty,
                      patterns: p.patterns.map((x) => x.name),
                      dueLabel:
                        overdue === 0
                          ? "Due today"
                          : `${overdue} day${overdue === 1 ? "" : "s"} overdue`,
                      maintenance: p.status === "mastered",
                      lastResult: p.lastResult,
                      keyIdea: p.keyIdeaNotes,
                    }}
                  />
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
      <p className="text-muted-foreground mt-3 text-xs">
        {due.length} due. Need the timer or notes? Open the problem instead.
      </p>
    </>
  );
}
