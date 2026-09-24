"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Field, FormMessage } from "@/components/form/field";
import { PatternPicker, type PatternOption } from "@/components/dsa/pattern-picker";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import { DIFFICULTIES, type Difficulty } from "@/core/domain";
import { useFormAction } from "@/hooks/use-form-action";
import { DIFFICULTY_LABELS } from "@/lib/problem-form";
import { deleteProblemAction, updateProblemAction } from "../actions";

export type EditableProblem = {
  id: string;
  title: string;
  url: string | null;
  difficulty: Difficulty;
  keyIdeaNotes: string;
  patternIds: string[];
};

export function ProblemForm({
  problem,
  patterns,
}: {
  problem: EditableProblem;
  patterns: PatternOption[];
}) {
  const { state, pending, onSubmit } = useFormAction(updateProblemAction.bind(null, problem.id));
  const [deleting, startDelete] = useTransition();

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-[2fr_2fr_1fr]">
        <Field label="Title" htmlFor="title">
          <Input id="title" name="title" required defaultValue={problem.title} />
        </Field>
        <Field label="Link" htmlFor="url">
          <Input id="url" name="url" type="url" defaultValue={problem.url ?? ""} />
        </Field>
        <Field label="Difficulty" htmlFor="difficulty">
          <NativeSelect
            className="w-full"
            id="difficulty"
            name="difficulty"
            defaultValue={problem.difficulty}
          >
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {DIFFICULTY_LABELS[d]}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Patterns</span>
        <PatternPicker patterns={patterns} defaultSelected={problem.patternIds} />
      </div>
      <Field
        label="Key idea"
        htmlFor="keyIdeaNotes"
        hint="The insight you want to remember when you revisit this problem."
      >
        <Textarea
          id="keyIdeaNotes"
          name="keyIdeaNotes"
          rows={6}
          defaultValue={problem.keyIdeaNotes}
        />
      </Field>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <FormMessage state={state} />
        <Dialog>
          <DialogTrigger asChild>
            <Button type="button" variant="ghost" className="text-destructive ml-auto">
              Delete problem
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete “{problem.title}”?</DialogTitle>
              <DialogDescription>
                This also deletes its attempt history. It can&apos;t be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <Button
                variant="destructive"
                disabled={deleting}
                onClick={() =>
                  startDelete(async () => {
                    const result = await deleteProblemAction(problem.id);
                    if (result?.error) toast.error(result.error);
                  })
                }
              >
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </form>
  );
}
