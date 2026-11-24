import { AlertTriangleIcon, CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A still of the real Today screen, used as the hero's product shot. The numbers are
 * illustrative — the app itself ships with nothing preloaded.
 */

const SIDE = [
  { label: "Today", on: true },
  { label: "DSA" },
  { label: "Revision queue", count: 7 },
  { label: "System design" },
  { label: "Applications", count: 3 },
  { label: "Interviews" },
  { label: "Stories" },
  { label: "Offers" },
];

const TILES = [
  { label: "Streak", value: "12 days", hint: "Days with a completed task" },
  { label: "Due revisions", value: "7", hint: "Oldest is 4 days late" },
  { label: "Target date", value: "54 days", hint: "2026-01-17" },
  { label: "Planned today", value: "95 / 120", hint: "2 of 6 tasks done" },
];

type Task = {
  kind: string;
  tone?: "revision" | "design";
  title: string;
  detail: string;
  minutes: string;
  done?: boolean;
};

const TASKS: Task[] = [
  {
    kind: "Revision",
    tone: "revision",
    title: "Longest Substring Without Repeating",
    detail: "Sliding window · 3rd review",
    minutes: "15m",
    done: true,
  },
  {
    kind: "Revision",
    tone: "revision",
    title: "Course Schedule II",
    detail: "Topological sort · 2nd review",
    minutes: "20m",
    done: true,
  },
  {
    kind: "Interview",
    title: "Prep: Ramp onsite, Thursday",
    detail: "Focus patterns: graphs, heaps",
    minutes: "25m",
  },
  {
    kind: "New",
    title: "From your weakest pattern: intervals",
    detail: "Suggested: Merge Intervals, Insert Interval",
    minutes: "30m",
  },
  {
    kind: "Design",
    tone: "design",
    title: "Review: rate limiting",
    detail: "Confidence 2 / 5 · last seen 11 days ago",
    minutes: "20m",
  },
  {
    kind: "Follow-up",
    title: "Email Priya at Northwind",
    detail: "Applied 9 days ago · no reply",
    minutes: "10m",
  },
];

const KIND_TONE = {
  revision: "bg-mk-ember-wash text-mk-ember",
  design: "bg-mk-good/10 text-mk-good",
  default: "bg-mk-data/10 text-mk-data",
};

export function TodayPanel({ className }: { className?: string }) {
  return (
    <figure
      className={cn(
        "border-mk-line bg-mk-card overflow-hidden rounded-2xl border shadow-2xl shadow-black/15 dark:shadow-black/60",
        className,
      )}
    >
      {/* window chrome */}
      <div className="border-mk-line bg-mk-card-2 flex h-9 items-center gap-2 border-b px-3">
        <span className="bg-mk-line-2 size-2.5 rounded-full" />
        <span className="bg-mk-line-2 size-2.5 rounded-full" />
        <span className="bg-mk-line-2 size-2.5 rounded-full" />
        <span className="text-mk-muted ml-1.5 font-mono text-[11px]">prepare-loop · /today</span>
      </div>

      <div className="grid sm:grid-cols-[152px_1fr]">
        {/* sidebar */}
        <nav
          aria-label="Product navigation, for illustration"
          className="border-mk-line bg-mk-card-2 hidden flex-col gap-px border-r p-3 sm:flex"
        >
          {SIDE.map((item) => (
            <span
              key={item.label}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px]",
                item.on ? "bg-mk-ember-wash text-mk-ember font-medium" : "text-mk-muted",
              )}
            >
              <span className="size-1.5 shrink-0 rounded-full bg-current opacity-70" />
              <span className="truncate">{item.label}</span>
              {item.count && (
                <span className="bg-mk-ember-wash text-mk-ember ml-auto rounded-full px-1.5 font-mono text-[10.5px] tabular-nums">
                  {item.count}
                </span>
              )}
            </span>
          ))}
        </nav>

        {/* main */}
        <div className="flex min-w-0 flex-col gap-3.5 p-4">
          <div className="flex items-baseline gap-2.5">
            <h3 className="text-lg font-semibold tracking-tight">Today</h3>
            <span className="text-mk-muted text-[12.5px]">Tuesday, 24 November</span>
          </div>

          <dl className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {TILES.map((tile) => (
              <div
                key={tile.label}
                className="border-mk-line bg-mk-card-2 flex flex-col gap-0.5 rounded-lg border px-2.5 py-2"
              >
                <dt className="text-mk-muted font-mono text-[9.5px] tracking-[0.1em] uppercase">
                  {tile.label}
                </dt>
                <dd className="text-[19px] leading-tight font-semibold tracking-tight tabular-nums">
                  {tile.value}
                </dd>
                <span className="text-mk-muted text-[10.5px] leading-snug">{tile.hint}</span>
              </div>
            ))}
          </dl>

          {/* the pace banner, which is the honest bit */}
          <p className="border-mk-ember/40 bg-mk-ember-wash text-mk-ink-2 flex gap-2.5 rounded-lg border px-3 py-2.5 text-[12.5px] leading-relaxed">
            <AlertTriangleIcon className="text-mk-ember mt-0.5 size-3.5 shrink-0" />
            <span>
              <strong className="text-mk-ember font-semibold">Behind pace.</strong> 86 backlog
              problems, 38 study days left → about <span className="tabular-nums">2.3</span> a day
              needed (your goal is <span className="tabular-nums">2</span>). At your goal you&apos;d
              clear the backlog on 2026-01-29.
            </span>
          </p>

          <div className="border-mk-line overflow-hidden rounded-lg border">
            <div className="border-mk-line bg-mk-card-2 flex items-center border-b px-3 py-2 text-[12.5px] font-semibold">
              Plan
              <span className="text-mk-muted ml-auto font-mono text-[10.5px] font-normal">
                120 min budget
              </span>
            </div>
            {TASKS.map((task) => (
              <div
                key={task.title}
                className="border-mk-line flex items-center gap-3 border-t px-3 py-2.5 text-[13px] first:border-t-0"
              >
                <span
                  className={cn(
                    "grid size-4 shrink-0 place-items-center rounded border-[1.5px]",
                    task.done
                      ? "bg-mk-good border-mk-good text-white"
                      : "border-mk-line-2 text-transparent",
                  )}
                  aria-hidden="true"
                >
                  <CheckIcon className="size-2.5" strokeWidth={3.5} />
                </span>
                <span
                  className={cn(
                    "shrink-0 rounded px-1.5 py-0.5 font-mono text-[9.5px] tracking-[0.07em] uppercase",
                    KIND_TONE[task.tone ?? "default"],
                  )}
                >
                  {task.kind}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block truncate",
                      task.done && "text-mk-muted decoration-mk-line-2 line-through",
                    )}
                  >
                    {task.title}
                  </span>
                  <span className="text-mk-muted block truncate text-[11px]">{task.detail}</span>
                </span>
                <span className="text-mk-muted shrink-0 font-mono text-[11px] tabular-nums">
                  {task.minutes}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}
