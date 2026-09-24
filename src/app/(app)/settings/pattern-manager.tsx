"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { FormMessage } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { PatternStudyStatus } from "@/core/domain";
import { useFormAction } from "@/hooks/use-form-action";
import type { ActionState } from "@/lib/forms";
import {
  createPatternAction,
  deletePatternAction,
  movePatternAction,
  renamePatternAction,
  setPatternStudyStatusAction,
} from "./pattern-actions";

export type PatternRow = {
  id: string;
  name: string;
  studyStatus: PatternStudyStatus;
  problemCount: number;
};

const STUDY_LABELS: Record<PatternStudyStatus, string> = {
  not_started: "Not studied yet",
  studying: "Studying",
  comfortable: "Comfortable",
};

function useMutation() {
  const [pending, startTransition] = useTransition();
  function run(fn: () => Promise<ActionState>) {
    startTransition(async () => {
      const result = await fn();
      if (result?.error) toast.error(result.error);
    });
  }
  return { pending, run };
}

function PatternItem({
  pattern,
  isFirst,
  isLast,
}: {
  pattern: PatternRow;
  isFirst: boolean;
  isLast: boolean;
}) {
  const { pending, run } = useMutation();
  const [name, setName] = useState(pattern.name);

  function commitRename() {
    const next = name.trim();
    if (next === pattern.name) return;
    run(async () => {
      const result = await renamePatternAction(pattern.id, next);
      if (result?.error) setName(pattern.name);
      return result;
    });
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      run(() => movePatternAction(pattern.id, e.key === "ArrowUp" ? -1 : 1));
    }
  }

  return (
    <li
      className="flex flex-wrap items-center gap-2 py-2"
      onKeyDown={onKeyDown}
      aria-busy={pending}
    >
      <Input
        aria-label="Pattern name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={commitRename}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commitRename();
          }
          if (e.key === "Escape") setName(pattern.name);
        }}
        className="min-w-40 flex-1"
      />
      <div className="w-40">
        <NativeSelect
          className="w-full"
          aria-label={`Study status for ${pattern.name}`}
          value={pattern.studyStatus}
          onChange={(e) =>
            run(() => setPatternStudyStatusAction(pattern.id, e.target.value as PatternStudyStatus))
          }
        >
          {Object.entries(STUDY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <span className="text-muted-foreground w-20 text-xs">
        {pattern.problemCount} problem{pattern.problemCount === 1 ? "" : "s"}
      </span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Move ${pattern.name} up`}
        disabled={isFirst || pending}
        onClick={() => run(() => movePatternAction(pattern.id, -1))}
      >
        <ArrowUp />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Move ${pattern.name} down`}
        disabled={isLast || pending}
        onClick={() => run(() => movePatternAction(pattern.id, 1))}
      >
        <ArrowDown />
      </Button>
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${pattern.name}`}>
            <Trash2 />
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{pattern.name}”?</DialogTitle>
            <DialogDescription>
              {pattern.problemCount > 0
                ? `${pattern.problemCount} problem(s) will lose this tag. The problems themselves are kept.`
                : "No problems use this pattern."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button
                variant="destructive"
                onClick={() => run(() => deletePatternAction(pattern.id))}
              >
                Delete
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  );
}

export function PatternManager({ patterns }: { patterns: PatternRow[] }) {
  const { state, pending, onSubmit, formRef } = useFormAction(createPatternAction, {
    resetOnSuccess: true,
  });

  return (
    <Card id="patterns">
      <CardHeader>
        <CardTitle>Patterns</CardTitle>
        <CardDescription>
          Your own list of DSA patterns (e.g. two pointers, sliding window). The order is used as a
          tie-breaker when the planner picks what to practise next. Reorder with the arrows or
          Alt+↑/↓.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form ref={formRef} onSubmit={onSubmit} className="flex gap-2">
          <Input
            name="name"
            placeholder="New pattern name"
            aria-label="New pattern name"
            required
          />
          <Button type="submit" disabled={pending}>
            Add
          </Button>
        </form>
        <FormMessage state={state?.error ? state : undefined} />
        {patterns.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No patterns yet. Add the ones you want to organise your problems by.
          </p>
        ) : (
          <ul className="divide-y">
            {patterns.map((p, i) => (
              <PatternItem
                key={`${p.id}:${p.name}`}
                pattern={p}
                isFirst={i === 0}
                isLast={i === patterns.length - 1}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
