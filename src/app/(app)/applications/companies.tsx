"use client";

import { ExternalLink, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { ActionForm } from "@/components/form/action-form";
import { DeleteButton } from "@/components/form/delete-button";
import { Field } from "@/components/form/field";
import { FormDialog } from "@/components/form/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { COMPANY_TIERS, type CompanyTier } from "@/core/domain";
import { TIER_LABELS } from "@/lib/pipeline-labels";
import { createCompanyAction, deleteCompanyAction, updateCompanyAction } from "./company-actions";

export type CompanyRow = {
  id: string;
  name: string;
  tier: CompanyTier;
  website: string | null;
  notes: string;
  applicationCount: number;
};

export function CompanyFields({ company, prefix }: { company?: CompanyRow; prefix: string }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor={`${prefix}-name`}>
          <Input
            id={`${prefix}-name`}
            name="name"
            required
            autoFocus
            defaultValue={company?.name}
          />
        </Field>
        <Field label="Tier" htmlFor={`${prefix}-tier`}>
          <NativeSelect
            className="w-full"
            id={`${prefix}-tier`}
            name="tier"
            defaultValue={company?.tier ?? 2}
          >
            {COMPANY_TIERS.map((t) => (
              <option key={t} value={t}>
                {TIER_LABELS[t]}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field label="Website" htmlFor={`${prefix}-website`}>
        <Input
          id={`${prefix}-website`}
          name="website"
          type="url"
          placeholder="https://"
          defaultValue={company?.website ?? ""}
        />
      </Field>
      <Field label="Notes" htmlFor={`${prefix}-notes`}>
        <Textarea id={`${prefix}-notes`} name="notes" rows={3} defaultValue={company?.notes} />
      </Field>
    </>
  );
}

export function TierBadge({ tier }: { tier: CompanyTier }) {
  return (
    <Badge variant={tier === 1 ? "default" : "outline"} className="font-normal">
      {TIER_LABELS[tier]}
    </Badge>
  );
}

export function Companies({ companies }: { companies: CompanyRow[] }) {
  const [editing, setEditing] = useState<CompanyRow | "new" | null>(null);
  const close = () => setEditing(null);

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => setEditing("new")}>
          <Plus /> Add company
        </Button>
      </div>
      {companies.length === 0 ? (
        <p className="text-muted-foreground py-8 text-center text-sm">
          No companies yet. Add the ones you&apos;re interested in and give each a tier.
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {companies.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 p-4 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{c.name}</span>
                  <TierBadge tier={c.tier} />
                  {c.website && (
                    <a
                      href={c.website}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-muted-foreground inline-flex items-center gap-0.5 text-xs underline"
                    >
                      {new URL(c.website).hostname}
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
                <div className="text-muted-foreground mt-1 text-xs">
                  {c.applicationCount} application{c.applicationCount === 1 ? "" : "s"}
                  {c.notes && ` · ${c.notes.split("\n")[0]}`}
                </div>
              </div>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit ${c.name}`}
                  onClick={() => setEditing(c)}
                >
                  <Pencil />
                </Button>
                <DeleteButton
                  label={`Delete ${c.name}`}
                  confirmText={`Delete ${c.name}?`}
                  action={() => deleteCompanyAction(c.id)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <FormDialog
        open={editing !== null}
        onClose={close}
        title={editing === "new" ? "Add company" : "Edit company"}
      >
        {editing && (
          <ActionForm
            key={editing === "new" ? "new" : editing.id}
            action={
              editing === "new" ? createCompanyAction : updateCompanyAction.bind(null, editing.id)
            }
            onSuccess={close}
            submitLabel={editing === "new" ? "Add company" : "Save"}
          >
            <CompanyFields company={editing === "new" ? undefined : editing} prefix="company" />
          </ActionForm>
        )}
      </FormDialog>
    </>
  );
}
