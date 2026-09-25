"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef } from "react";
import type { PatternOption } from "@/components/dsa/pattern-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { DIFFICULTIES, PROBLEM_STATUSES } from "@/core/domain";
import { useHotkey } from "@/hooks/use-hotkey";
import { DIFFICULTY_LABELS, STATUS_LABELS } from "@/lib/problem-form";
import { cn } from "@/lib/utils";

export function ProblemFilters({
  patterns,
  lists,
  progress,
}: {
  patterns: PatternOption[];
  /** Lists to filter by (built-in, mine, followed). */
  lists: { id: string; title: string; systemKey: string | null }[];
  /** Solved / total problems per pattern id. */
  progress: Record<string, { total: number; completed: number }>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const searchRef = useRef<HTMLInputElement>(null);
  useHotkey("/", () => searchRef.current?.focus());

  function set(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.delete("add");
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const hasFilters = ["q", "list", "pattern", "difficulty", "status", "review"].some((k) =>
    params.get(k),
  );

  const activePattern = params.get("pattern") ?? "";
  // Older links use a built-in list's key (?list=blind75); show them as that list.
  const listParam = params.get("list") ?? "";
  const activeList = lists.find((l) => l.id === listParam || l.systemKey === listParam)?.id ?? "";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          ref={searchRef}
          type="search"
          placeholder="Search titles  (press /)"
          aria-label="Search titles"
          defaultValue={params.get("q") ?? ""}
          onChange={(e) => set("q", e.target.value)}
          className="w-full sm:w-56"
        />
        <div className="w-36">
          <NativeSelect
            className="w-full"
            aria-label="Filter by list"
            value={activeList}
            onChange={(e) => set("list", e.target.value)}
          >
            <option value="">All lists</option>
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="w-36">
          <NativeSelect
            className="w-full"
            aria-label="Filter by difficulty"
            value={params.get("difficulty") ?? ""}
            onChange={(e) => set("difficulty", e.target.value)}
          >
            <option value="">All difficulties</option>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {DIFFICULTY_LABELS[d]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="w-36">
          <NativeSelect
            className="w-full"
            aria-label="Filter by status"
            value={params.get("status") ?? ""}
            onChange={(e) => set("status", e.target.value)}
          >
            <option value="">All statuses</option>
            {PROBLEM_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="w-40">
          <NativeSelect
            className="w-full"
            aria-label="Filter by review"
            value={params.get("review") ?? ""}
            onChange={(e) => set("review", e.target.value)}
          >
            <option value="">Any review date</option>
            <option value="due">Due for review</option>
          </NativeSelect>
        </div>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.replace(pathname, { scroll: false })}
          >
            Clear
          </Button>
        )}
      </div>
      {patterns.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by pattern">
          {patterns.map((p) => {
            const on = p.id === activePattern;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => set("pattern", on ? "" : p.id)}
                className={cn(
                  "focus-visible:ring-ring/50 rounded-full border px-2.5 py-0.5 text-xs transition-colors outline-none focus-visible:ring-[3px]",
                  on
                    ? "bg-primary text-primary-foreground border-primary"
                    : "hover:bg-accent text-muted-foreground",
                )}
              >
                {p.name}
                {progress[p.id] && (
                  <>
                    <span
                      aria-hidden
                      className={cn("ml-1.5 tabular-nums", on ? "opacity-80" : "opacity-70")}
                    >
                      {progress[p.id].completed}/{progress[p.id].total}
                    </span>
                    <span className="sr-only">
                      , {progress[p.id].completed} of {progress[p.id].total} solved
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
