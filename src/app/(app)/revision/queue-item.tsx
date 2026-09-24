"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { DifficultyBadge } from "@/components/dsa/badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ATTEMPT_RESULTS, type AttemptResult, type Difficulty } from "@/core/domain";
import { RESULT_LABELS } from "@/lib/attempt-form";
import { quickLogAction } from "./actions";

export type QueueItemData = {
  id: string;
  title: string;
  url: string | null;
  difficulty: Difficulty;
  patterns: string[];
  dueLabel: string;
  maintenance: boolean;
  lastResult: AttemptResult | null;
  keyIdea: string;
};

const SHORT: Record<AttemptResult, string> = { failed: "Failed", hints: "Hints", clean: "Clean" };

export function QueueItem({ item }: { item: QueueItemData }) {
  const [pending, startTransition] = useTransition();
  const [minutes, setMinutes] = useState("");

  function log(result: AttemptResult) {
    const m = minutes.trim() === "" ? null : Number(minutes);
    startTransition(async () => {
      const res = await quickLogAction(item.id, result, m);
      if (res?.error) toast.error(res.error);
      else if (res?.message) toast.success(res.message);
    });
  }

  return (
    <li className="flex flex-col gap-3 py-4 md:flex-row md:items-center" aria-busy={pending}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/dsa/${item.id}`} className="font-medium hover:underline">
            {item.title}
          </Link>
          <DifficultyBadge difficulty={item.difficulty} />
          {item.maintenance && <Badge variant="secondary">Maintenance check</Badge>}
        </div>
        <div className="text-muted-foreground mt-1 flex flex-wrap gap-x-3 text-xs">
          <span>{item.dueLabel}</span>
          {item.patterns.length > 0 && <span>{item.patterns.join(", ")}</span>}
          {item.lastResult && <span>Last: {RESULT_LABELS[item.lastResult].toLowerCase()}</span>}
          {item.url && (
            <a href={item.url} target="_blank" rel="noreferrer noopener" className="underline">
              Open problem
            </a>
          )}
        </div>
        {item.keyIdea && (
          <details className="mt-1 text-sm">
            <summary className="text-muted-foreground cursor-pointer text-xs">Key idea</summary>
            <p className="mt-1 whitespace-pre-wrap">{item.keyIdea}</p>
          </details>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Input
          type="number"
          min={0}
          max={1440}
          placeholder="min"
          aria-label={`Minutes spent on ${item.title} (optional)`}
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          className="w-20"
        />
        {ATTEMPT_RESULTS.map((r) => (
          <Button
            key={r}
            variant={r === "clean" ? "default" : "outline"}
            size="sm"
            disabled={pending}
            onClick={() => log(r)}
            aria-label={`Log ${RESULT_LABELS[r].toLowerCase()} for ${item.title}`}
          >
            {SHORT[r]}
          </Button>
        ))}
      </div>
    </li>
  );
}
