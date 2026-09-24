"use client";

import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { ActionForm } from "@/components/form/action-form";
import { DeleteButton } from "@/components/form/delete-button";
import { Field } from "@/components/form/field";
import { FormDialog } from "@/components/form/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createStoryAction, deleteStoryAction, updateStoryAction } from "./actions";

export type StoryRow = {
  id: string;
  title: string;
  situation: string;
  task: string;
  action: string;
  result: string;
  tags: string[];
};

const STAR = [
  ["situation", "Situation", "What was the context?"],
  ["task", "Task", "What were you responsible for?"],
  ["action", "Action", "What did you do, specifically?"],
  ["result", "Result", "What happened? Numbers if you have them."],
] as const;

function StoryFields({ story }: { story?: StoryRow }) {
  return (
    <>
      <Field label="Title" htmlFor="story-title">
        <Input id="story-title" name="title" required autoFocus defaultValue={story?.title} />
      </Field>
      {STAR.map(([name, label, hint]) => (
        <Field key={name} label={label} htmlFor={`story-${name}`}>
          <Textarea
            id={`story-${name}`}
            name={name}
            rows={3}
            placeholder={hint}
            defaultValue={story?.[name]}
          />
        </Field>
      ))}
      <Field
        label="Tags"
        htmlFor="story-tags"
        hint="Comma-separated, e.g. conflict, leadership, failure"
      >
        <Input id="story-tags" name="tags" defaultValue={story?.tags.join(", ")} />
      </Field>
    </>
  );
}

export function Stories({ stories }: { stories: StoryRow[] }) {
  const [editing, setEditing] = useState<StoryRow | "new" | null>(null);
  const close = () => setEditing(null);

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => setEditing("new")}>
          <Plus /> Add story
        </Button>
      </div>
      {stories.length === 0 ? (
        <p className="text-muted-foreground py-8 text-center text-sm">
          No stories here yet. Write down the situations you&apos;d tell in a behavioral interview.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {stories.map((s) => (
            <li key={s.id} className="rounded-xl border p-4">
              <div className="flex flex-wrap items-start gap-2">
                <h2 className="flex-1 font-medium">{s.title}</h2>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${s.title}`}
                    onClick={() => setEditing(s)}
                  >
                    <Pencil />
                  </Button>
                  <DeleteButton
                    label={`Delete ${s.title}`}
                    confirmText={`Delete "${s.title}"?`}
                    action={() => deleteStoryAction(s.id)}
                  />
                </div>
              </div>
              {s.tags.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {s.tags.map((t) => (
                    <Badge key={t} variant="outline" className="font-normal">
                      {t}
                    </Badge>
                  ))}
                </div>
              )}
              <details className="mt-2">
                <summary className="text-muted-foreground cursor-pointer text-xs">
                  Show STAR
                </summary>
                <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-[6rem_1fr]">
                  {STAR.map(([key, label]) =>
                    s[key] ? (
                      <div key={key} className="contents">
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="whitespace-pre-wrap">{s[key]}</dd>
                      </div>
                    ) : null,
                  )}
                </dl>
              </details>
            </li>
          ))}
        </ul>
      )}
      <FormDialog
        open={editing !== null}
        onClose={close}
        title={editing === "new" ? "Add story" : "Edit story"}
        wide
      >
        {editing && (
          <ActionForm
            key={editing === "new" ? "new" : editing.id}
            action={
              editing === "new" ? createStoryAction : updateStoryAction.bind(null, editing.id)
            }
            onSuccess={close}
            submitLabel={editing === "new" ? "Add story" : "Save"}
          >
            <StoryFields story={editing === "new" ? undefined : editing} />
          </ActionForm>
        )}
      </FormDialog>
    </>
  );
}
