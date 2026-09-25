"use client";

import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import type { QuestionBankEntry } from "@/api/contract/sd";
import { DifficultyBadge } from "@/components/dsa/badges";
import { Field, FormMessage } from "@/components/form/field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { DIFFICULTIES, type Difficulty } from "@/core/domain";
import { useFormAction } from "@/hooks/use-form-action";
import type { ActionState } from "@/lib/forms";
import {
  createQuestionAction,
  deleteQuestionAction,
  updateQuestionAction,
} from "./question-actions";

export type BankQuestion = QuestionBankEntry & { notes?: string };

function QuestionForm({
  question,
  categories,
  action,
  onDone,
}: {
  question?: BankQuestion;
  categories: string[];
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  onDone: () => void;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message ?? "Saved.");
      onDone();
    }
  }, [state, onDone]);
  const p = question?.id ?? "new-question";
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Question" htmlFor={`${p}-name`}>
        <Input
          id={`${p}-name`}
          name="name"
          required
          defaultValue={question?.name}
          placeholder="Design a …"
          autoFocus
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Difficulty" htmlFor={`${p}-difficulty`}>
          <NativeSelect
            id={`${p}-difficulty`}
            name="difficulty"
            defaultValue={(question?.difficulty as Difficulty) ?? "medium"}
            className="w-full"
          >
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d[0]!.toUpperCase() + d.slice(1)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Category" htmlFor={`${p}-category`} hint="Leave empty for “My questions”.">
          <Input
            id={`${p}-category`}
            name="category"
            list="question-categories"
            defaultValue={question?.category === "My questions" ? "" : question?.category}
          />
          <datalist id="question-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
      </div>
      <Field label="Notes" htmlFor={`${p}-notes`}>
        <Textarea id={`${p}-notes`} name="notes" rows={3} defaultValue={question?.notes} />
      </Field>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {question ? "Save" : "Add question"}
        </Button>
        <FormMessage state={state?.error ? state : undefined} />
      </div>
    </form>
  );
}

function CustomActions({ question, categories }: { question: BankQuestion; categories: string[] }) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Edit ${question.name}`}
        onClick={() => setEditing(true)}
      >
        <Pencil />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete ${question.name}`}
        disabled={pending}
        onClick={() => {
          if (!window.confirm(`Delete "${question.name}"? Practice you logged on it stays.`))
            return;
          startTransition(async () => {
            const res = await deleteQuestionAction(question.id!);
            if (res?.error) toast.error(res.error);
            else toast.success(res?.message ?? "Deleted.");
          });
        }}
      >
        <Trash2 />
      </Button>
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit question</DialogTitle>
            <DialogDescription>Only questions you added can be changed.</DialogDescription>
          </DialogHeader>
          <QuestionForm
            question={question}
            categories={categories}
            action={updateQuestionAction.bind(null, question.id!)}
            onDone={() => setEditing(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

export function QuestionBank({ questions }: { questions: BankQuestion[] }) {
  const [adding, setAdding] = useState(false);
  const categories = [...new Set(questions.map((q) => q.category))];
  const ownCategories = [...new Set(questions.filter((q) => q.custom).map((q) => q.category))];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <Button variant="secondary" onClick={() => setAdding(true)}>
          <Plus /> Add question
        </Button>
      </div>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a question</DialogTitle>
            <DialogDescription>
              Your own questions sit alongside the built-in bank and count practice the same way.
            </DialogDescription>
          </DialogHeader>
          <QuestionForm
            categories={ownCategories}
            action={createQuestionAction}
            onDone={() => setAdding(false)}
          />
        </DialogContent>
      </Dialog>
      {categories.map((category) => (
        <section key={category}>
          <h2 className="text-muted-foreground mb-2 text-sm font-medium">{category}</h2>
          <ul className="divide-y rounded-xl border">
            {questions
              .filter((q) => q.category === category)
              .map((q) => (
                <li key={q.id ?? q.name} className="flex flex-wrap items-center gap-3 p-3">
                  <span className="min-w-0 flex-1 text-sm font-medium">
                    {q.name}
                    {q.custom && (
                      <Badge variant="outline" className="ml-2">
                        yours
                      </Badge>
                    )}
                  </span>
                  <DifficultyBadge difficulty={q.difficulty as Difficulty} />
                  <span className="text-muted-foreground w-24 text-xs">
                    {q.practised === 0 ? "not practised" : `practised ${q.practised}×`}
                  </span>
                  <Link
                    href={`/system-design?tab=practice&problem=${encodeURIComponent(q.name)}`}
                    className="text-sm underline-offset-4 hover:underline"
                  >
                    Log practice
                  </Link>
                  {q.custom && <CustomActions question={q} categories={ownCategories} />}
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
