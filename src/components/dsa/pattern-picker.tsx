"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export type PatternOption = { id: string; name: string };

/** Toggle chips for choosing several items; submits as repeated `name` fields. */
export function PatternPicker({
  patterns,
  defaultSelected = [],
  name = "patternIds",
  label = "Patterns",
  empty,
}: {
  patterns: PatternOption[];
  defaultSelected?: string[];
  name?: string;
  label?: string;
  empty?: React.ReactNode;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set(defaultSelected));

  if (patterns.length === 0) {
    if (empty) return <p className="text-muted-foreground text-xs">{empty}</p>;
    return (
      <p className="text-muted-foreground text-xs">
        No patterns yet — add some in{" "}
        <a href="/settings#patterns" className="underline">
          Settings
        </a>
        .
      </p>
    );
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {patterns.map((p) => {
        const on = selected.has(p.id);
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(p.id)}
            className={cn(
              "focus-visible:ring-ring/50 rounded-full border px-2.5 py-0.5 text-xs transition-colors outline-none focus-visible:ring-[3px]",
              on
                ? "bg-primary text-primary-foreground border-primary"
                : "hover:bg-accent text-muted-foreground",
            )}
          >
            {p.name}
          </button>
        );
      })}
      {[...selected]
        .filter((id) => patterns.some((p) => p.id === id))
        .map((id) => (
          <input key={id} type="hidden" name={name} value={id} />
        ))}
    </div>
  );
}
