"use client";

import { ArrowDown, ArrowUp, Library, Trash2 } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { FormMessage } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import { DIFFICULTIES } from "@/core/domain";
import { useFormAction } from "@/hooks/use-form-action";
import type { ActionState } from "@/lib/forms";
import { DIFFICULTY_LABELS } from "@/lib/problem-form";
import {
  addProblemsToListAction,
  addQuestionAction,
  deleteListAction,
  moveListItemAction,
  removeListItemAction,
} from "../actions";

function useRun() {
  const [pending, startTransition] = useTransition();
  function run(fn: () => Promise<ActionState>) {
    startTransition(async () => {
      const result = await fn();
      if (result?.error) toast.error(result.error);
      else if (result?.message) toast.success(result.message);
    });
  }
  return { pending, run };
}

export function DeleteListButton({ listId, title }: { listId: string; title: string }) {
  const { pending, run } = useRun();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" aria-label={`Delete ${title}`} disabled={pending}>
          <Trash2 />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete “{title}”?</DialogTitle>
          <DialogDescription>
            The list goes away for you and anyone following it. Everyone keeps the problems they
            already added to their bank.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="destructive" onClick={() => run(() => deleteListAction(listId))}>
              Delete
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Up / down / remove controls for one item of a list I own (Alt+↑/↓ also moves it). */
export function ItemControls({
  itemId,
  title,
  isFirst,
  isLast,
}: {
  itemId: string;
  title: string;
  isFirst: boolean;
  isLast: boolean;
}) {
  const { pending, run } = useRun();
  return (
    <div
      className="flex items-center justify-end gap-0.5"
      onKeyDown={(e) => {
        if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
          e.preventDefault();
          run(() => moveListItemAction(itemId, e.key === "ArrowUp" ? -1 : 1));
        }
      }}
    >
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Move ${title} up`}
        disabled={isFirst || pending}
        onClick={() => run(() => moveListItemAction(itemId, -1))}
      >
        <ArrowUp />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Move ${title} down`}
        disabled={isLast || pending}
        onClick={() => run(() => moveListItemAction(itemId, 1))}
      >
        <ArrowDown />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Remove ${title} from the list`}
        disabled={pending}
        onClick={() => run(() => removeListItemAction(itemId))}
      >
        <Trash2 />
      </Button>
    </div>
  );
}

export type BankProblem = { id: string; title: string; topic: string };

/** Pick problems from my bank to append to the list. */
function BankPicker({ listId, problems }: { listId: string; problems: BankProblem[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? problems.filter(
          (p) => p.title.toLowerCase().includes(q) || p.topic.toLowerCase().includes(q),
        )
      : problems;
  }, [problems, query]);

  function toggle(id: string, on: boolean) {
    setSelected((prev) => (on ? [...prev, id] : prev.filter((x) => x !== id)));
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setSelected([]);
          setQuery("");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" type="button">
          <Library /> From my bank
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add from my bank</DialogTitle>
          <DialogDescription>
            Pick problems you already track. They&apos;re added in the order you pick them.
          </DialogDescription>
        </DialogHeader>
        {problems.length === 0 ? (
          <p className="text-muted-foreground text-sm">Your bank is empty.</p>
        ) : (
          <>
            <Input
              type="search"
              placeholder="Search by title or topic"
              aria-label="Search my problems"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <ul className="-mx-1 max-h-72 overflow-y-auto" aria-label="My problems">
              {shown.map((p) => (
                <li key={p.id}>
                  <label className="hover:bg-accent flex cursor-pointer items-center gap-2 rounded-md px-1 py-1.5 text-sm">
                    <Checkbox
                      checked={selected.includes(p.id)}
                      onCheckedChange={(v) => toggle(p.id, v === true)}
                    />
                    <span className="min-w-0 flex-1 truncate">{p.title}</span>
                    {p.topic && <span className="text-muted-foreground text-xs">{p.topic}</span>}
                  </label>
                </li>
              ))}
              {shown.length === 0 && (
                <li className="text-muted-foreground px-1 py-2 text-sm">No matches.</li>
              )}
            </ul>
          </>
        )}
        <DialogFooter>
          <Button
            disabled={selected.length === 0 || pending}
            onClick={() =>
              startTransition(async () => {
                const result = await addProblemsToListAction(listId, selected);
                if (result?.error) toast.error(result.error);
                else {
                  if (result?.message) toast.success(result.message);
                  setOpen(false);
                  setSelected([]);
                  setQuery("");
                }
              })
            }
          >
            Add {selected.length || ""} to list
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Add a new question (or pick from my bank) at the end of a list I own. */
export function AddQuestions({ listId, bank }: { listId: string; bank: BankProblem[] }) {
  const { state, pending, onSubmit, formRef } = useFormAction(
    addQuestionAction.bind(null, listId),
    { resetOnSuccess: true },
  );
  return (
    <Card className="py-4">
      <CardContent className="flex flex-col gap-3 px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">Add questions</p>
          <BankPicker listId={listId} problems={bank} />
        </div>
        <form
          ref={formRef}
          onSubmit={onSubmit}
          className="flex flex-col gap-2 md:flex-row"
          aria-label="Add a question"
        >
          <Input
            name="title"
            placeholder="Question title"
            aria-label="Question title"
            required
            className="md:flex-[2]"
          />
          <Input
            name="url"
            type="url"
            placeholder="Link (optional)"
            aria-label="Question link"
            className="md:flex-[2]"
          />
          <Input
            name="topic"
            placeholder="Topic"
            aria-label="Question topic"
            className="md:flex-1"
          />
          <div className="md:w-32">
            <NativeSelect
              className="w-full"
              name="difficulty"
              aria-label="Question difficulty"
              defaultValue="medium"
            >
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {DIFFICULTY_LABELS[d]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <Button type="submit" disabled={pending}>
            Add
          </Button>
        </form>
        <FormMessage state={state?.ok ? undefined : state} />
      </CardContent>
    </Card>
  );
}
