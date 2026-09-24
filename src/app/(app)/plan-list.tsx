"use client";

import { Check, RotateCcw, SkipForward } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PlanTaskKind, Suggestion } from "@/core/planner";
import { taskLink } from "@/lib/plan-links";
import { cn } from "@/lib/utils";
import { regeneratePlanAction, setTaskStatusAction } from "./plan-actions";

export type PlanRow = {
  id: string;
  kind: PlanTaskKind;
  refId: string | null;
  title: string;
  detail: string;
  suggestions: Suggestion[];
  estMinutes: number;
  isOverflow: boolean;
  carriedOver: boolean;
  status: "pending" | "done" | "skipped";
  actualMinutes: number | null;
};

function Task({ task }: { task: PlanRow }) {
  const [pending, startTransition] = useTransition();
  const [minutes, setMinutes] = useState("");
  const link = taskLink(task.kind, task.refId);
  const closed = task.status !== "pending";

  function set(status: PlanRow["status"], actual: number | null = null) {
    startTransition(async () => {
      const res = await setTaskStatusAction(task.id, status, actual);
      if (res?.error) toast.error(res.error);
    });
  }

  return (
    <li
      className={cn("flex flex-col gap-2 py-3 md:flex-row md:items-start", closed && "opacity-60")}
      aria-busy={pending}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("font-medium", task.status === "done" && "line-through")}>
            {task.title}
          </span>
          {task.isOverflow && <Badge variant="destructive">Over budget</Badge>}
          {task.carriedOver && <Badge variant="outline">Carried over</Badge>}
          {task.status === "skipped" && <Badge variant="secondary">Skipped</Badge>}
        </div>
        <div className="text-muted-foreground mt-0.5 flex flex-wrap gap-x-3 text-xs">
          <span>
            ~{task.estMinutes} min
            {task.status === "done" &&
              task.actualMinutes !== null &&
              ` · took ${task.actualMinutes} min`}
          </span>
          {task.detail && <span>{task.detail}</span>}
          <Link href={link.href} className="text-foreground underline underline-offset-2">
            {link.label} →
          </Link>
        </div>
        {task.suggestions.length > 0 && (
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {task.suggestions.map((s) => (
              <li key={s.label}>
                <Link
                  href={s.href}
                  className="bg-muted hover:bg-accent rounded px-1.5 py-0.5 text-xs"
                >
                  {s.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex items-center gap-1">
        {closed ? (
          <Button variant="ghost" size="sm" disabled={pending} onClick={() => set("pending")}>
            <RotateCcw /> Reopen
          </Button>
        ) : (
          <>
            <Input
              type="number"
              min={0}
              max={1440}
              placeholder={`${task.estMinutes}`}
              aria-label={`Minutes actually spent on ${task.title}`}
              title="Minutes actually spent (optional)"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              className="h-8 w-16"
            />
            <Button
              size="sm"
              disabled={pending}
              onClick={() => set("done", minutes.trim() === "" ? null : Number(minutes))}
            >
              <Check /> Done
            </Button>
            <Button variant="ghost" size="sm" disabled={pending} onClick={() => set("skipped")}>
              <SkipForward /> Skip
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

export function PlanList({ tasks, budgetMinutes }: { tasks: PlanRow[]; budgetMinutes: number }) {
  const [pending, startTransition] = useTransition();
  const [budget, setBudget] = useState(String(budgetMinutes / 60));

  function regenerate(withBudget: boolean) {
    const minutes = withBudget ? Math.round(Number(budget) * 60) : undefined;
    startTransition(async () => {
      const res = await regeneratePlanAction(minutes);
      if (res?.error) toast.error(res.error);
      else toast.success(res?.message ?? "Plan regenerated.");
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="budget" className="text-sm">
          Time today
        </label>
        <Input
          id="budget"
          type="number"
          min={0}
          max={24}
          step={0.25}
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          className="h-8 w-20"
        />
        <span className="text-muted-foreground text-sm">hours</span>
        <Button
          size="sm"
          variant="outline"
          disabled={pending || !(Number(budget) >= 0)}
          onClick={() => regenerate(true)}
        >
          <RotateCcw /> Regenerate
        </Button>
      </div>
      {tasks.length === 0 ? (
        <p className="text-muted-foreground py-6 text-center text-sm">
          Nothing planned. Add problems to your backlog, schedule interviews or log applications,
          and the plan fills itself.
        </p>
      ) : (
        <ul className="divide-y">
          {tasks.map((t) => (
            <Task key={t.id} task={t} />
          ))}
        </ul>
      )}
    </div>
  );
}
