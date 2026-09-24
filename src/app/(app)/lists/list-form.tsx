"use client";

import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Field, FormMessage } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { ListVisibility } from "@/core/domain";
import { useFormAction } from "@/hooks/use-form-action";
import type { ActionState } from "@/lib/forms";
import { createListAction } from "./actions";

type ListDefaults = { title: string; description: string; visibility: ListVisibility };

function ListForm({
  action,
  defaults,
  submitLabel,
  onSaved,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  defaults: ListDefaults;
  submitLabel: string;
  onSaved?: () => void;
}) {
  const { state, pending, onSubmit, formRef } = useFormAction(action);
  useEffect(() => {
    if (state?.ok) onSaved?.();
  }, [state, onSaved]);
  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-4" aria-label="List">
      <Field label="Title" htmlFor="list-title">
        <Input
          id="list-title"
          name="title"
          defaultValue={defaults.title}
          required
          maxLength={120}
        />
      </Field>
      <Field label="Description" htmlFor="list-description">
        <Textarea
          id="list-description"
          name="description"
          defaultValue={defaults.description}
          maxLength={1000}
          rows={3}
        />
      </Field>
      <Field
        label="Who can see it"
        htmlFor="list-visibility"
        hint="Public lists show up in everyone's Browse, and anyone can follow or copy them. Only you can edit."
      >
        <NativeSelect
          id="list-visibility"
          name="visibility"
          className="w-full"
          defaultValue={defaults.visibility}
        >
          <option value="private">Only me</option>
          <option value="public">Everyone (published)</option>
        </NativeSelect>
      </Field>
      <FormMessage state={state?.ok ? undefined : state} />
      <Button type="submit" disabled={pending} className="self-end">
        {submitLabel}
      </Button>
    </form>
  );
}

export function NewListButton() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>
          <Plus /> New list
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New list</DialogTitle>
          <DialogDescription>
            Collect questions in the order you want to work through them. You can publish it later.
          </DialogDescription>
        </DialogHeader>
        <ListForm
          action={createListAction}
          defaults={{ title: "", description: "", visibility: "private" }}
          submitLabel="Create list"
        />
      </DialogContent>
    </Dialog>
  );
}

export function EditListButton({
  action,
  defaults,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  defaults: ListDefaults;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Edit</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit list</DialogTitle>
          <DialogDescription>Rename it, describe it, or change who can see it.</DialogDescription>
        </DialogHeader>
        <ListForm
          action={action}
          defaults={defaults}
          submitLabel="Save"
          onSaved={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
