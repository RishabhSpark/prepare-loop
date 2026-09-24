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
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { createOfferAction, deleteOfferAction, updateOfferAction } from "./actions";

export type OfferColumn = {
  id: string;
  applicationId: string;
  companyName: string;
  role: string;
  currency: string;
  base: number;
  bonus: number;
  equityTotal: number;
  equityVestingYears: number;
  signOn: number;
  otherNotes: string;
  deadlineDate: string | null;
  equityPerYear: number;
  annual: number;
  firstYear: number;
  deadlineLabel: string | null;
};

type AppOption = { id: string; label: string };

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${value.toLocaleString("en")} ${currency}`;
  }
}

function OfferFields({ offer, applications }: { offer?: OfferColumn; applications: AppOption[] }) {
  const n = (name: keyof OfferColumn, label: string, hint?: string) => (
    <Field label={label} htmlFor={`offer-${name}`} hint={hint}>
      <Input
        id={`offer-${name}`}
        name={name}
        type="number"
        min={0}
        step={1}
        required={name === "base"}
        defaultValue={offer ? String(offer[name]) : ""}
      />
    </Field>
  );
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Field label="Application" htmlFor="offer-app">
          <NativeSelect
            className="w-full"
            id="offer-app"
            name="applicationId"
            defaultValue={offer?.applicationId ?? applications[0]?.id}
          >
            {applications.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Currency" htmlFor="offer-currency">
          <Input
            id="offer-currency"
            name="currency"
            required
            maxLength={3}
            placeholder="USD"
            defaultValue={offer?.currency}
          />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {n("base", "Base salary (yearly)")}
        {n("bonus", "Bonus (yearly target)")}
        {n("equityTotal", "Equity grant (total value)")}
        {n("equityVestingYears", "Vesting period (years)")}
        {n("signOn", "Sign-on bonus")}
        <Field label="Decision deadline" htmlFor="offer-deadline">
          <Input
            id="offer-deadline"
            name="deadlineDate"
            type="date"
            defaultValue={offer?.deadlineDate ?? ""}
          />
        </Field>
      </div>
      <Field
        label="Other notes"
        htmlFor="offer-notes"
        hint="Benefits, remote policy, level, refreshers…"
      >
        <Textarea id="offer-notes" name="otherNotes" rows={3} defaultValue={offer?.otherNotes} />
      </Field>
    </>
  );
}

export function Offers({
  offers,
  applications,
  best,
  mixedCurrencies,
}: {
  offers: OfferColumn[];
  applications: AppOption[];
  best: { annual: string | null; firstYear: string | null };
  mixedCurrencies: boolean;
}) {
  const [editing, setEditing] = useState<OfferColumn | "new" | null>(null);
  const close = () => setEditing(null);

  const rows: { label: string; value: (o: OfferColumn) => React.ReactNode; strong?: boolean }[] = [
    { label: "Base", value: (o) => money(o.base, o.currency) },
    { label: "Bonus", value: (o) => money(o.bonus, o.currency) },
    {
      label: "Equity per year",
      value: (o) =>
        o.equityTotal > 0
          ? `${money(o.equityPerYear, o.currency)} (${money(o.equityTotal, o.currency)} / ${o.equityVestingYears}y)`
          : "—",
    },
    { label: "Sign-on", value: (o) => money(o.signOn, o.currency) },
    {
      label: "Annual total",
      strong: true,
      value: (o) => (
        <span className="inline-flex items-center gap-2">
          {money(o.annual, o.currency)}
          {best.annual === o.id && <Badge>Highest</Badge>}
        </span>
      ),
    },
    {
      label: "First-year total",
      strong: true,
      value: (o) => (
        <span className="inline-flex items-center gap-2">
          {money(o.firstYear, o.currency)}
          {best.firstYear === o.id && <Badge>Highest</Badge>}
        </span>
      ),
    },
    { label: "Deadline", value: (o) => o.deadlineLabel ?? "—" },
    {
      label: "Notes",
      value: (o) => <span className="whitespace-pre-wrap">{o.otherNotes || "—"}</span>,
    },
  ];

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs">
          {mixedCurrencies &&
            "Offers are in different currencies, so they aren't ranked against each other. "}
          Equity is spread evenly over its vesting period.
        </p>
        <Button onClick={() => setEditing("new")} disabled={applications.length === 0}>
          <Plus /> Add offer
        </Button>
      </div>
      {offers.length === 0 ? (
        <p className="text-muted-foreground py-8 text-center text-sm">
          {applications.length === 0
            ? "Offers belong to an application. Add an application first."
            : "No offers yet. When one arrives, add it here to compare side by side."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="bg-muted/40 w-40 p-3 text-left font-medium" />
                {offers.map((o) => (
                  <th key={o.id} className="min-w-52 p-3 text-left align-top font-medium">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div>{o.companyName}</div>
                        <div className="text-muted-foreground text-xs font-normal">{o.role}</div>
                      </div>
                      <div className="flex">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Edit ${o.companyName} offer`}
                          onClick={() => setEditing(o)}
                        >
                          <Pencil />
                        </Button>
                        <DeleteButton
                          label={`Delete ${o.companyName} offer`}
                          confirmText={`Delete the ${o.companyName} offer?`}
                          action={() => deleteOfferAction(o.id)}
                        />
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-b last:border-0">
                  <th
                    scope="row"
                    className="bg-muted/40 text-muted-foreground p-3 text-left font-normal"
                  >
                    {r.label}
                  </th>
                  {offers.map((o) => (
                    <td
                      key={o.id}
                      className={cn("p-3 align-top tabular-nums", r.strong && "font-semibold")}
                    >
                      {r.value(o)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <FormDialog
        open={editing !== null}
        onClose={close}
        title={editing === "new" ? "Add offer" : "Edit offer"}
        wide
      >
        {editing && (
          <ActionForm
            key={editing === "new" ? "new" : editing.id}
            action={
              editing === "new" ? createOfferAction : updateOfferAction.bind(null, editing.id)
            }
            onSuccess={close}
            submitLabel={editing === "new" ? "Add offer" : "Save"}
          >
            <OfferFields
              offer={editing === "new" ? undefined : editing}
              applications={applications}
            />
          </ActionForm>
        )}
      </FormDialog>
    </>
  );
}
