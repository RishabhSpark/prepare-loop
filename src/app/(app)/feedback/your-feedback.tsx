import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Feedback } from "@/db/repos/feedback";
import { FEEDBACK_STATUS_LABELS } from "@/lib/feedback-labels";

/** The signed-in person's own submissions of one kind, with status and our reply. */
export function YourFeedback({ items, empty }: { items: Feedback[]; empty: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your submissions</CardTitle>
        <CardDescription>What you&apos;ve sent, and where it stands.</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-muted-foreground text-sm">{empty}</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {items.map((f) => (
              <li key={f.id} className="flex flex-col gap-1 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{f.title}</span>
                  <Badge variant={f.status === "done" ? "default" : "secondary"}>
                    {FEEDBACK_STATUS_LABELS[f.status]}
                  </Badge>
                  <span className="text-muted-foreground text-xs">
                    {f.createdAt.toISOString().slice(0, 10)}
                  </span>
                </div>
                <p className="text-muted-foreground whitespace-pre-wrap">{f.body}</p>
                {f.adminNote && (
                  <p className="bg-muted rounded-lg p-2">
                    <span className="font-medium">Our reply: </span>
                    {f.adminNote}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
