import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { ListProgressBar } from "@/components/lists/list-progress";
import { Card, CardContent } from "@/components/ui/card";
import type { FollowedList } from "@/db/repos/lists";
import { cn } from "@/lib/utils";

/** Progress on the lists I follow, or a pointer to Lists when I follow none. */
export function FollowedListsStrip({
  lists,
  hideWhenEmpty = false,
  className,
}: {
  lists: FollowedList[];
  /** Render nothing (instead of a pointer to Lists) when no list is followed. */
  hideWhenEmpty?: boolean;
  className?: string;
}) {
  if (hideWhenEmpty && lists.length === 0) return null;
  return (
    <Card className={cn("py-4", className)}>
      <CardContent className="flex flex-col gap-3 px-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium">Your lists</p>
          <Link
            href="/lists"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs"
          >
            {lists.length === 0 ? "Browse lists" : "All lists"} <ArrowRight className="size-3" />
          </Link>
        </div>
        {lists.length === 0 ? (
          <p className="text-muted-foreground text-xs">
            Start from a proven list like NeetCode 150 or Blind 75. Follow it to add its questions
            to your backlog and track your progress.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {lists.map((l) => (
              <li key={l.id} className="flex flex-col gap-1.5">
                <Link href={`/lists/${l.id}`} className="truncate text-sm hover:underline">
                  {l.title}
                </Link>
                <ListProgressBar progress={l.progress} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
