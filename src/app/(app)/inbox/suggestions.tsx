"use client";

import { Check, Pencil, RefreshCw, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Field } from "@/components/form/field";
import { FormDialog } from "@/components/form/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { APPLICATION_STAGES, COMPANY_TIERS, type CompanyTier } from "@/core/domain";
import type { ProposedChange } from "@/core/email";
import type { ActionState } from "@/lib/forms";
import { STAGE_LABELS, TIER_LABELS } from "@/lib/pipeline-labels";
import { approveSuggestionAction, rejectSuggestionAction, syncEmailAction } from "./actions";

export type SuggestionRow = {
  id: string;
  description: string;
  proposed: ProposedChange;
  email: { sender: string; subject: string; snippet: string; receivedDate: string };
};

function useRun() {
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<ActionState>, after?: () => void) =>
    startTransition(async () => {
      const res = await fn();
      if (res?.error) toast.error(res.error);
      else {
        if (res?.message) toast.success(res.message);
        after?.();
      }
    });
  return { pending, run };
}

export function SyncButton() {
  const { pending, run } = useRun();
  return (
    <Button size="sm" disabled={pending} onClick={() => run(syncEmailAction)}>
      <RefreshCw className={pending ? "animate-spin" : undefined} />{" "}
      {pending ? "Syncing…" : "Sync email"}
    </Button>
  );
}

function EditForm({
  suggestion,
  companies,
  onDone,
}: {
  suggestion: SuggestionRow;
  companies: { id: string; name: string }[];
  onDone: () => void;
}) {
  const p = suggestion.proposed;
  const { pending, run } = useRun();
  const [companyId, setCompanyId] = useState(
    p.kind === "create_application" ? (p.companyId ?? "__new__") : "",
  );
  const [companyName, setCompanyName] = useState(
    p.kind === "create_application" ? p.companyName : "",
  );
  const [tier, setTier] = useState<CompanyTier>(2);
  const [role, setRole] = useState(p.kind === "create_application" ? p.role : "");
  const [stage, setStage] = useState(p.kind === "create_application" ? p.stage : p.toStage);
  const [date, setDate] = useState(p.date);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const edits =
      p.kind === "create_application"
        ? {
            companyId: companyId === "__new__" ? null : companyId,
            companyName,
            newCompanyTier: tier,
            role,
            stage,
            date,
          }
        : { stage };
    run(() => approveSuggestionAction(suggestion.id, edits), onDone);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {p.kind === "create_application" && (
        <>
          <Field label="Company" htmlFor="sg-company">
            <NativeSelect
              className="w-full"
              id="sg-company"
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
            >
              <option value="__new__">New company…</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {companyId === "__new__" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="New company name" htmlFor="sg-name">
                <Input
                  id="sg-name"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required
                />
              </Field>
              <Field label="Tier" htmlFor="sg-tier">
                <NativeSelect
                  className="w-full"
                  id="sg-tier"
                  value={tier}
                  onChange={(e) => setTier(Number(e.target.value) as CompanyTier)}
                >
                  {COMPANY_TIERS.map((t) => (
                    <option key={t} value={t}>
                      {TIER_LABELS[t]}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
          )}
          <Field label="Role" htmlFor="sg-role">
            <Input id="sg-role" value={role} onChange={(e) => setRole(e.target.value)} required />
          </Field>
          <Field label="Date" htmlFor="sg-date">
            <Input
              id="sg-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        </>
      )}
      <Field label="Stage" htmlFor="sg-stage">
        <NativeSelect
          className="w-full"
          id="sg-stage"
          value={stage}
          onChange={(e) => setStage(e.target.value as typeof stage)}
        >
          {APPLICATION_STAGES.map((s) => (
            <option key={s} value={s}>
              {STAGE_LABELS[s]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <div>
        <Button type="submit" disabled={pending}>
          <Check /> Approve with changes
        </Button>
      </div>
    </form>
  );
}

function Suggestion({
  s,
  companies,
}: {
  s: SuggestionRow;
  companies: { id: string; name: string }[];
}) {
  const { pending, run } = useRun();
  const [editing, setEditing] = useState(false);
  return (
    <li className="flex flex-col gap-2 py-4 md:flex-row md:items-start" aria-busy={pending}>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{s.description}</p>
        <p className="text-muted-foreground mt-1 text-xs">
          {s.email.receivedDate} · {s.email.sender}
        </p>
        <p className="mt-0.5 text-sm">{s.email.subject}</p>
        <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs">{s.email.snippet}</p>
      </div>
      <div className="flex gap-1">
        <Button
          size="sm"
          disabled={pending}
          onClick={() => run(() => approveSuggestionAction(s.id))}
        >
          <Check /> Approve
        </Button>
        <Button size="sm" variant="outline" disabled={pending} onClick={() => setEditing(true)}>
          <Pencil /> Edit
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => run(() => rejectSuggestionAction(s.id))}
        >
          <X /> Reject
        </Button>
      </div>
      <FormDialog
        open={editing}
        onClose={() => setEditing(false)}
        title="Edit before approving"
        description={s.description}
      >
        {editing && (
          <EditForm suggestion={s} companies={companies} onDone={() => setEditing(false)} />
        )}
      </FormDialog>
    </li>
  );
}

export function Suggestions({
  suggestions,
  companies,
}: {
  suggestions: SuggestionRow[];
  companies: { id: string; name: string }[];
}) {
  if (suggestions.length === 0) {
    return (
      <p className="text-muted-foreground py-6 text-center text-sm">
        No suggestions waiting for review.
      </p>
    );
  }
  return (
    <ul className="divide-y">
      {suggestions.map((s) => (
        <Suggestion key={s.id} s={s} companies={companies} />
      ))}
    </ul>
  );
}
