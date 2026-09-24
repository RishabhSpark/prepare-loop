import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { InterviewSummary } from "@/db/repos/interviews";
import { OUTCOME_LABELS, ROUND_LABELS } from "@/lib/pipeline-labels";

export function InterviewList({
  interviews,
  showCompany = true,
  empty,
}: {
  interviews: InterviewSummary[];
  showCompany?: boolean;
  empty: string;
}) {
  if (interviews.length === 0) return <p className="text-muted-foreground text-sm">{empty}</p>;
  return (
    <ul className="divide-y">
      {interviews.map((i) => (
        <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
          <span className="w-36 shrink-0 tabular-nums">
            {i.scheduledDate}
            {i.scheduledTime && <span className="text-muted-foreground"> {i.scheduledTime}</span>}
          </span>
          <Link href={`/interviews/${i.id}`} className="font-medium hover:underline">
            {showCompany ? `${i.companyName} · ` : ""}
            {ROUND_LABELS[i.roundType]}
          </Link>
          {showCompany && <span className="text-muted-foreground">{i.role}</span>}
          {i.outcome !== "pending" && (
            <Badge variant={i.outcome === "passed" ? "default" : "outline"}>
              {OUTCOME_LABELS[i.outcome]}
            </Badge>
          )}
        </li>
      ))}
    </ul>
  );
}
