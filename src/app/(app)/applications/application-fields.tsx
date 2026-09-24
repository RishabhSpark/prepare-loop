"use client";

import { useState } from "react";
import { Field } from "@/components/form/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  APPLICATION_SOURCES,
  APPLICATION_STAGES,
  COMPANY_TIERS,
  type ApplicationSource,
  type ApplicationStage,
} from "@/core/domain";
import { NEW_COMPANY } from "@/lib/application-form";
import { SOURCE_LABELS, STAGE_LABELS, TIER_LABELS } from "@/lib/pipeline-labels";

export type CompanyOption = { id: string; name: string };

export type ApplicationValues = {
  companyId: string;
  role: string;
  source: ApplicationSource;
  stage: ApplicationStage;
  appliedDate: string | null;
  nextFollowUpDate: string | null;
  jobUrl: string | null;
  notes: string;
};

export function ApplicationFields({
  companies,
  values,
  defaultStage = "wishlist",
}: {
  companies: CompanyOption[];
  values?: ApplicationValues;
  defaultStage?: ApplicationStage;
}) {
  const [companyId, setCompanyId] = useState(values?.companyId ?? companies[0]?.id ?? NEW_COMPANY);
  const isNew = companyId === NEW_COMPANY;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company" htmlFor="app-company">
          <NativeSelect
            className="w-full"
            id="app-company"
            name="companyId"
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
          >
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            {!values && <option value={NEW_COMPANY}>+ New company…</option>}
          </NativeSelect>
        </Field>
        <Field label="Role" htmlFor="app-role">
          <Input
            id="app-role"
            name="role"
            required
            defaultValue={values?.role}
            autoFocus={!values}
          />
        </Field>
      </div>
      {isNew && (
        <div className="bg-muted/40 grid gap-4 rounded-lg border p-3 sm:grid-cols-2">
          <Field label="New company name" htmlFor="app-new-company">
            <Input id="app-new-company" name="newCompanyName" required />
          </Field>
          <Field label="Tier" htmlFor="app-new-company-tier">
            <NativeSelect
              className="w-full"
              id="app-new-company-tier"
              name="newCompanyTier"
              defaultValue={2}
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
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Stage" htmlFor="app-stage">
          <NativeSelect
            className="w-full"
            id="app-stage"
            name="stage"
            defaultValue={values?.stage ?? defaultStage}
          >
            {APPLICATION_STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_LABELS[s]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Source" htmlFor="app-source">
          <NativeSelect
            className="w-full"
            id="app-source"
            name="source"
            defaultValue={values?.source ?? "job_board"}
          >
            {APPLICATION_SOURCES.map((s) => (
              <option key={s} value={s}>
                {SOURCE_LABELS[s]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field
          label="Applied on"
          htmlFor="app-applied"
          hint="Filled in automatically when it leaves the wishlist."
        >
          <Input
            id="app-applied"
            name="appliedDate"
            type="date"
            defaultValue={values?.appliedDate ?? ""}
          />
        </Field>
        <Field label="Next follow-up" htmlFor="app-follow-up">
          <Input
            id="app-follow-up"
            name="nextFollowUpDate"
            type="date"
            defaultValue={values?.nextFollowUpDate ?? ""}
          />
        </Field>
      </div>
      <Field label="Job posting link" htmlFor="app-url">
        <Input
          id="app-url"
          name="jobUrl"
          type="url"
          placeholder="https://"
          defaultValue={values?.jobUrl ?? ""}
        />
      </Field>
      <Field label="Notes" htmlFor="app-notes">
        <Textarea id="app-notes" name="notes" rows={3} defaultValue={values?.notes} />
      </Field>
    </>
  );
}
